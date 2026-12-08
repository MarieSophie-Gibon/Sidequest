import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import type { GameSystemRecord, HelpPdf, HomebrewBase, HomebrewStructure, SystemEditor } from '../systems/homebrew/types';
import { presetStructure, sheetStructure } from '../systems/homebrew/presets';
import { applyStructure } from '../systems/homebrew/sheet';
import type { ImportedSystem } from '../systems/homebrew/exchange';
import type { AvatarFrame } from '../utils/avatarFrame';
import { checkHelpPdf, HELP_PDF_BUCKET, HELP_PDF_MAX_COUNT, HELP_PDF_URL_SECONDS, helpPdfDisplayName, helpPdfsOf, isOwnHelpPdf, newHelpPdfPath } from '../systems/homebrew/helpPdf';

/** Lien de lecture temporaire du PDF d'aide-mémoire (null si inaccessible). */
export async function helpPdfUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(HELP_PDF_BUCKET).createSignedUrl(path, HELP_PDF_URL_SECONDS);
  return error || !data ? null : data.signedUrl;
}

/** Systèmes homebrew de l'utilisateur : les siens, ceux dont il est co-MJ et les copies reçues (table game_systems). */
export function useGameSystems(userId: string | undefined, showAlert: (title: string, text: string) => void) {
  const [systems, setSystems] = useState<GameSystemRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** Copies reçues dont l'original a changé depuis (id de la copie → version de l'original). */
  const [updates, setUpdates] = useState<Record<string, number>>({});

  const loadSystems = useCallback(async (): Promise<GameSystemRecord[]> => {
    if (!userId) return [];
    // La base ne renvoie que ses systèmes, ses copies reçues et ceux dont il est co-MJ.
    const { data, error } = await supabase
      .from('game_systems')
      .select('*')
      .order('updated_at', { ascending: false });
    // Table absente (migration non appliquée) : liste vide, sans alerte.
    return error ? [] : (data || []) as GameSystemRecord[];
  }, [userId]);

  /** Mises à jour disponibles pour les copies reçues (vide si la base n'est pas encore à jour). */
  const loadUpdates = useCallback(async (): Promise<Record<string, number>> => {
    if (!userId) return {};
    const { data, error } = await supabase.rpc('system_updates');
    if (error || !Array.isArray(data)) return {};
    return Object.fromEntries((data as { system_id: string; original_revision: number }[]).map(u => [u.system_id, u.original_revision]));
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadSystems(), loadUpdates()]).then(([list, pending]) => {
      if (cancelled) return;
      setSystems(list);
      setUpdates(pending);
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, [loadSystems, loadUpdates]);

  const fetchSystems = async () => {
    const [list, pending] = await Promise.all([loadSystems(), loadUpdates()]);
    setSystems(list);
    setUpdates(pending);
  };

  async function createSystem(name: string, base: HomebrewBase): Promise<GameSystemRecord | null> {
    const { data, error } = await supabase
      .from('game_systems')
      .insert([{ name: name.trim(), base, structure: presetStructure(base) }])
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Erreur', error?.message || 'Impossible de créer le système.');
      return null;
    }
    setSystems(prev => [data as GameSystemRecord, ...prev]);
    return data as GameSystemRecord;
  }

  /** Crée un système à partir d'un fichier importé (déjà vérifié par parseSystemFile). */
  async function importSystem(file: ImportedSystem): Promise<GameSystemRecord | null> {
    const { data, error } = await supabase
      .from('game_systems')
      .insert([{ name: file.name, description: file.description, base: file.base, structure: file.structure }])
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Erreur', error?.message || 'Impossible d’importer le système.');
      return null;
    }
    setSystems(prev => [data as GameSystemRecord, ...prev]);
    return data as GameSystemRecord;
  }

  /** Nouveau code de partage : l'ancien ne fonctionne plus (les copies déjà reçues restent). */
  async function regenerateShareCode(id: string): Promise<GameSystemRecord | null> {
    const { data: code, error } = await supabase.rpc('regenerate_system_share_code', { p_id: id });
    if (error || !code) {
      showAlert('Erreur', error?.message || 'Impossible de régénérer le code.');
      return null;
    }
    const current = systems.find(s => s.id === id);
    const updated = current ? { ...current, share_code: code as string } : null;
    setSystems(prev => prev.map(s => (s.id === id ? { ...s, share_code: code as string } : s)));
    return updated;
  }

  /**
   * Copie dans son propre dossier les PDF du système qui sont encore dans le dossier de quelqu'un d'autre
   * (système reçu, mis à jour ou transféré), pour qu'il garde son aide-mémoire même si l'autre personne
   * retire les siens. En cas d'échec, la référence d'origine reste (lisible tant qu'elle existe).
   * Renvoie true si la liste a changé.
   */
  async function localizeHelpPdfs(system: GameSystemRecord | null | undefined): Promise<boolean> {
    const pdfs = helpPdfsOf(system);
    if (!system || !userId || pdfs.every(pdf => isOwnHelpPdf(pdf.path, userId))) return false;
    const copied = await Promise.all(pdfs.map(async (pdf): Promise<HelpPdf> => {
      if (isOwnHelpPdf(pdf.path, userId)) return pdf;
      const dest = newHelpPdfPath(userId);
      const { error } = await supabase.storage.from(HELP_PDF_BUCKET).copy(pdf.path, dest);
      return error ? pdf : { ...pdf, path: dest };
    }));
    if (!copied.some((pdf, i) => pdf.path !== pdfs[i].path)) return false;
    const { error } = await supabase.from('game_systems').update({ help_pdfs: copied }).eq('id', system.id);
    return !error;
  }

  /** Système reçu (copie créée) ou transféré (original repris) par code : finalise et le renvoie. */
  async function receiveSystem(id: string): Promise<GameSystemRecord | null> {
    let list = await loadSystems();
    if (await localizeHelpPdfs(list.find(s => s.id === id))) list = await loadSystems();
    setSystems(list);
    setUpdates(await loadUpdates());
    return list.find(s => s.id === id) ?? null;
  }

  /**
   * Remplace la copie par la dernière version de son original, puis met à jour les fiches qui l'utilisent
   * (valeurs des joueurs gardées). Les PDF de l'ancienne version qui ne servent plus sont supprimés.
   */
  async function pullUpdate(id: string): Promise<GameSystemRecord | null> {
    const before = helpPdfsOf(systems.find(s => s.id === id)).map(p => p.path);
    const { error } = await supabase.rpc('pull_system_update', { p_system_id: id });
    if (error) {
      showAlert('Mise à jour', error.message || 'Impossible de mettre à jour le système.');
      return null;
    }
    let list = await loadSystems();
    if (await localizeHelpPdfs(list.find(s => s.id === id))) list = await loadSystems();
    const still = new Set(list.flatMap(s => helpPdfsOf(s).map(p => p.path)));
    const orphans = before.filter(path => !still.has(path) && isOwnHelpPdf(path, userId));
    if (orphans.length) await supabase.storage.from(HELP_PDF_BUCKET).remove(orphans);
    setSystems(list);
    setUpdates(prev => { const next = { ...prev }; delete next[id]; return next; });
    const updated = list.find(s => s.id === id) ?? null;
    if (updated) await syncCharacters(id, updated.structure, updated.name);
    return updated;
  }

  /**
   * Original reçu par code d'édition (co-MJ) ou de transfert (propriétaire). Si on en avait une copie,
   * la base l'a fusionnée : ses fiches sont passées sur l'original. On supprime alors les PDF de la copie
   * qui ne servent plus, et on met ces fiches à la version de l'original. merged = une copie a été fusionnée.
   * Les PDF de l'original ne sont pas recopiés : il est partagé.
   */
  async function receiveOriginal(id: string): Promise<{ system: GameSystemRecord; merged: boolean } | null> {
    const oldCopies = systems.filter(s => s.copied_from === id);
    const list = await loadSystems();
    setSystems(list);
    setUpdates(await loadUpdates());
    const system = list.find(s => s.id === id);
    if (!system) return null;
    if (oldCopies.length) {
      const list = await loadSystems();
      const still = new Set(list.flatMap(s => helpPdfsOf(s).map(p => p.path)));
      const orphans = oldCopies.flatMap(c => helpPdfsOf(c).map(p => p.path)).filter(path => !still.has(path) && isOwnHelpPdf(path, userId));
      if (orphans.length) await supabase.storage.from(HELP_PDF_BUCKET).remove(orphans);
      await syncCharacters(id, system.structure, system.name);
    }
    return { system, merged: oldCopies.length > 0 };
  }

  /**
   * Code à usage unique (7 jours) : « editor » = la personne qui le saisit devient co-MJ (modifie l'original),
   * « transfer » = elle devient propriétaire du système (l'ancien devient co-MJ).
   */
  async function createAccessCode(id: string, kind: 'editor' | 'transfer'): Promise<string | null> {
    const { data, error } = await supabase.from('system_transfers').insert([{ system_id: id, kind }]).select('code').single();
    if (error || !data) {
      showAlert(kind === 'editor' ? 'Co-MJ' : 'Transfert', error?.message || 'Impossible de créer le code.');
      return null;
    }
    return data.code as string;
  }

  /** Co-MJ du système (visible par son créateur). */
  async function fetchEditors(id: string): Promise<SystemEditor[]> {
    const { data, error } = await supabase
      .from('game_system_editors')
      .select('user_id, user_name, created_at')
      .eq('system_id', id)
      .order('created_at');
    return error ? [] : (data || []) as SystemEditor[];
  }

  /** Retire un co-MJ (créateur) ; ses fiches gardent leur forme actuelle mais ne suivent plus le système. */
  async function removeEditor(id: string, editorId: string): Promise<boolean> {
    const { error } = await supabase.from('game_system_editors').delete().eq('system_id', id).eq('user_id', editorId);
    if (error) {
      showAlert('Co-MJ', error.message || 'Impossible de retirer ce co-MJ.');
      return false;
    }
    return true;
  }

  /** Co-MJ : ne plus modifier ce système (il disparaît de sa liste). */
  async function leaveSystem(id: string): Promise<boolean> {
    if (!userId) return false;
    const { error } = await supabase.from('game_system_editors').delete().eq('system_id', id).eq('user_id', userId);
    if (error) {
      showAlert('Erreur', error.message || 'Impossible de quitter ce système.');
      return false;
    }
    setSystems(prev => prev.filter(s => s.id !== id));
    return true;
  }

  /** Enregistre la liste des PDF du système ; renvoie le système à jour (null si refusé). */
  async function updateHelpPdfs(id: string, pdfs: HelpPdf[]): Promise<GameSystemRecord | null> {
    const { data, error } = await supabase
      .from('game_systems')
      .update({ help_pdfs: pdfs })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Aide-mémoire', error?.message || 'Impossible de mettre à jour les PDF.');
      return null;
    }
    setSystems(prev => prev.map(s => (s.id === id ? data as GameSystemRecord : s)));
    return data as GameSystemRecord;
  }

  /** Ajoute des PDF à l'aide-mémoire du système (à la suite des existants). */
  async function addHelpPdfs(id: string, files: File[]): Promise<boolean> {
    const system = systems.find(s => s.id === id);
    if (files.length === 0) {
      showAlert('Aide-mémoire', 'Aucun fichier reçu : choisis à nouveau le PDF.');
      return false;
    }
    if (!system || !userId) {
      showAlert('Aide-mémoire', 'Système introuvable : recharge la page puis réessaie.');
      return false;
    }
    const current = helpPdfsOf(system);
    if (current.length + files.length > HELP_PDF_MAX_COUNT) {
      showAlert('Aide-mémoire', `${HELP_PDF_MAX_COUNT} PDF au plus par système.`);
      return false;
    }
    const invalid = files
      .map(f => { const problem = checkHelpPdf(f); return problem ? `${f.name} : ${problem}` : null; })
      .find(Boolean);
    if (invalid) {
      showAlert('Aide-mémoire', invalid);
      return false;
    }
    const added: HelpPdf[] = [];
    try {
      for (const file of files) {
        const path = newHelpPdfPath(userId);
        const { error } = await supabase.storage.from(HELP_PDF_BUCKET).upload(path, file, { contentType: 'application/pdf' });
        if (error) {
          if (added.length) await supabase.storage.from(HELP_PDF_BUCKET).remove(added.map(p => p.path));
          showAlert('Aide-mémoire', error.message || `Impossible d’envoyer « ${file.name} ».`);
          return false;
        }
        added.push({ path, name: helpPdfDisplayName(file.name) });
      }
      const saved = await updateHelpPdfs(id, [...current, ...added]);
      if (!saved) await supabase.storage.from(HELP_PDF_BUCKET).remove(added.map(p => p.path));
      return !!saved;
    } catch (err) {
      // Erreur inattendue (réseau coupé…) : on le dit, plutôt que de laisser l'envoi en suspens.
      if (added.length) void supabase.storage.from(HELP_PDF_BUCKET).remove(added.map(p => p.path));
      showAlert('Aide-mémoire', `L’envoi a échoué : ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  /** Retire un PDF de l'aide-mémoire ; le fichier est supprimé s'il est dans son dossier. */
  async function removeHelpPdf(id: string, path: string): Promise<boolean> {
    const system = systems.find(s => s.id === id);
    if (!system) return false;
    const saved = await updateHelpPdfs(id, helpPdfsOf(system).filter(p => p.path !== path));
    if (saved && isOwnHelpPdf(path, userId)) await supabase.storage.from(HELP_PDF_BUCKET).remove([path]);
    return !!saved;
  }

  /** Illustration du système (data URL déjà préparée) et son cadrage ; null = la retirer. */
  async function setIllustration(id: string, illustration: { url: string | null; frame: AvatarFrame | null }): Promise<boolean> {
    const { data, error } = await supabase
      .from('game_systems')
      .update({ illustration_url: illustration.url, illustration_frame: illustration.frame })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Illustration', error?.message || 'L’illustration n’a pas pu être enregistrée.');
      return false;
    }
    setSystems(prev => prev.map(s => (s.id === id ? data as GameSystemRecord : s)));
    return true;
  }

  async function saveSystem(id: string, fields: { name: string; description: string | null; structure: HomebrewStructure }) {
    const { data, error } = await supabase
      .from('game_systems')
      .update({ name: fields.name.trim(), description: fields.description?.trim() || null, structure: fields.structure })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Erreur', error?.message || 'Impossible d’enregistrer le système.');
      return false;
    }
    setSystems(prev => prev.map(s => (s.id === id ? data as GameSystemRecord : s)));
    await syncCharacters(id, fields.structure, fields.name.trim());
    return true;
  }

  /**
   * Reporte la structure du modèle sur les fiches de l'utilisateur rattachées à ce modèle
   * (valeurs du joueur conservées). Les joueurs ont leur propre copie (mise à jour de leur côté), et les fiches
   * des autres MJ du système se mettent à jour à leur ouverture.
   */
  async function syncCharacters(systemId: string, structure: HomebrewStructure, systemName: string) {
    if (!userId) return;
    const { data: chars, error } = await supabase
      .from('characters')
      .select('id, system_data')
      .eq('game_system_id', systemId)
      .eq('user_id', userId);
    if (error || !chars?.length) return;
    const sheet = sheetStructure(structure);
    const results = await Promise.all(chars.map(c => {
      const next = applyStructure(c.system_data, sheet, systemName);
      return next ? supabase.from('characters').update({ system_data: next }).eq('id', c.id) : null;
    }));
    if (results.some(r => r?.error)) {
      showAlert('Erreur', 'Le modèle est enregistré, mais certaines fiches n’ont pas pu être mises à jour.');
    }
  }

  async function deleteSystem(id: string) {
    const pdfs = helpPdfsOf(systems.find(s => s.id === id)).map(p => p.path).filter(path => isOwnHelpPdf(path, userId));
    const { error } = await supabase.from('game_systems').delete().eq('id', id);
    if (error) {
      showAlert('Erreur', error.message || 'Impossible de supprimer le système.');
      return false;
    }
    if (pdfs.length) await supabase.storage.from(HELP_PDF_BUCKET).remove(pdfs);
    setSystems(prev => prev.filter(s => s.id !== id));
    return true;
  }

  return {
    systems, loaded, updates, fetchSystems, pullUpdate, createAccessCode, receiveOriginal, createSystem, importSystem, regenerateShareCode, receiveSystem,
    saveSystem, deleteSystem, leaveSystem, fetchEditors, removeEditor, addHelpPdfs, removeHelpPdf, setIllustration,
  };
}
