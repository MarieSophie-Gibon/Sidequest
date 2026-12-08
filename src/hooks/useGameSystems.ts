import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import type { GameSystemRecord, HelpPdf, HomebrewBase, HomebrewStructure } from '../systems/homebrew/types';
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

/** Systèmes homebrew du MJ connecté (table game_systems). */
export function useGameSystems(userId: string | undefined, showAlert: (title: string, text: string) => void) {
  const [systems, setSystems] = useState<GameSystemRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadSystems = useCallback(async (): Promise<GameSystemRecord[]> => {
    if (!userId) return [];
    const { data, error } = await supabase
      .from('game_systems')
      .select('*')
      .eq('owner_id', userId)
      .order('updated_at', { ascending: false });
    // Table absente (migration non appliquée) : liste vide, sans alerte.
    return error ? [] : (data || []) as GameSystemRecord[];
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    loadSystems().then(list => {
      if (cancelled) return;
      setSystems(list);
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, [loadSystems]);

  const fetchSystems = async () => setSystems(await loadSystems());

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

  /** Système reçu par code (copie déjà créée en base) : finalise la copie et la renvoie. */
  async function receiveSystem(id: string): Promise<GameSystemRecord | null> {
    let list = await loadSystems();
    const copy = list.find(s => s.id === id) ?? null;
    // Copie reçue avec les PDF de l'original : on les copie dans son propre dossier, pour que la copie
    // garde son aide-mémoire même si l'auteur remplace ou retire les siens. En cas d'échec, la copie
    // garde la référence à l'original (lisible tant qu'il existe).
    const pdfs = helpPdfsOf(copy);
    if (copy && userId && pdfs.some(pdf => !isOwnHelpPdf(pdf.path, userId))) {
      const copied = await Promise.all(pdfs.map(async (pdf): Promise<HelpPdf> => {
        if (isOwnHelpPdf(pdf.path, userId)) return pdf;
        const dest = newHelpPdfPath(userId);
        const { error: copyError } = await supabase.storage.from(HELP_PDF_BUCKET).copy(pdf.path, dest);
        return copyError ? pdf : { ...pdf, path: dest };
      }));
      if (copied.some((pdf, i) => pdf.path !== pdfs[i].path)) {
        await supabase.from('game_systems').update({ help_pdfs: copied }).eq('id', copy.id);
        list = await loadSystems();
      }
    }
    setSystems(list);
    return list.find(s => s.id === id) ?? null;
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
    if (!system || !userId || files.length === 0) return false;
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
   * (valeurs du joueur conservées). Les autres joueurs ont leur propre copie du système : pas touchés.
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
    systems, loaded, fetchSystems, createSystem, importSystem, regenerateShareCode, receiveSystem,
    saveSystem, deleteSystem, addHelpPdfs, removeHelpPdf, setIllustration,
  };
}
