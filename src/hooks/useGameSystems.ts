import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { PUBLIC_URL } from '../config';
import type { GameSystemRecord, HomebrewBase, HomebrewStructure } from '../systems/homebrew/types';
import { presetStructure, sheetStructure } from '../systems/homebrew/presets';
import { applyStructure } from '../systems/homebrew/sheet';
import type { ImportedSystem } from '../systems/homebrew/exchange';
import { checkHelpPdf, HELP_PDF_BUCKET, HELP_PDF_URL_SECONDS, helpPdfDisplayName, isOwnHelpPdf, newHelpPdfPath } from '../systems/homebrew/helpPdf';

/** Lien de lecture temporaire du PDF d'aide-mémoire (null si inaccessible). */
export async function helpPdfUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(HELP_PDF_BUCKET).createSignedUrl(path, HELP_PDF_URL_SECONDS);
  return error || !data ? null : data.signedUrl;
}

/** Lien à envoyer pour partager un système : la personne qui l'ouvre en reçoit une copie. */
export function systemShareLink(system: GameSystemRecord): string {
  return `${PUBLIC_URL}/?system=${system.share_token}`;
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

  /** Nouveau lien de partage : l'ancien ne fonctionne plus (les copies déjà reçues restent). */
  async function regenerateShareLink(id: string): Promise<GameSystemRecord | null> {
    const { data, error } = await supabase
      .from('game_systems')
      .update({ share_token: crypto.randomUUID() })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Erreur', error?.message || 'Impossible de régénérer le lien.');
      return null;
    }
    setSystems(prev => prev.map(s => (s.id === id ? data as GameSystemRecord : s)));
    return data as GameSystemRecord;
  }

  /** Lien de système ouvert : copie le système dans le compte connecté, renvoie la copie. */
  async function acceptSystemShare(token: string): Promise<GameSystemRecord | null> {
    const { data: id, error } = await supabase.rpc('import_shared_system', { p_token: token });
    if (error || !id) {
      showAlert('Partage de système', error?.message || 'Ce lien de système est invalide ou a été révoqué.');
      return null;
    }
    let list = await loadSystems();
    const copy = list.find(s => s.id === id) ?? null;
    // Copie reçue avec le PDF de l'original : on le copie dans son propre dossier, pour que la copie
    // garde son aide-mémoire même si l'auteur remplace ou retire le sien. En cas d'échec, la copie
    // garde la référence à l'original (lisible tant qu'il existe).
    if (copy?.help_pdf_path && userId && !isOwnHelpPdf(copy.help_pdf_path, userId)) {
      const dest = newHelpPdfPath(userId);
      const { error: copyError } = await supabase.storage.from(HELP_PDF_BUCKET).copy(copy.help_pdf_path, dest);
      if (!copyError) {
        await supabase.from('game_systems').update({ help_pdf_path: dest }).eq('id', copy.id);
        list = await loadSystems();
      }
    }
    setSystems(list);
    return list.find(s => s.id === id) ?? null;
  }

  /** Joint (ou remplace) le PDF d'aide-mémoire du système ; l'ancien fichier est supprimé s'il est à soi. */
  async function setHelpPdf(id: string, file: File): Promise<boolean> {
    const system = systems.find(s => s.id === id);
    if (!system || !userId) return false;
    const invalid = checkHelpPdf(file);
    if (invalid) {
      showAlert('Aide-mémoire', invalid);
      return false;
    }
    const path = newHelpPdfPath(userId);
    const { error: upError } = await supabase.storage.from(HELP_PDF_BUCKET).upload(path, file, { contentType: 'application/pdf' });
    if (upError) {
      showAlert('Aide-mémoire', upError.message || 'Impossible d’envoyer le PDF.');
      return false;
    }
    const { data, error } = await supabase
      .from('game_systems')
      .update({ help_pdf_path: path, help_pdf_name: helpPdfDisplayName(file.name) })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) {
      await supabase.storage.from(HELP_PDF_BUCKET).remove([path]);
      showAlert('Aide-mémoire', error?.message || 'Impossible de joindre le PDF.');
      return false;
    }
    if (isOwnHelpPdf(system.help_pdf_path, userId)) await supabase.storage.from(HELP_PDF_BUCKET).remove([system.help_pdf_path!]);
    setSystems(prev => prev.map(s => (s.id === id ? data as GameSystemRecord : s)));
    return true;
  }

  /** Retire le PDF d'aide-mémoire du système. */
  async function removeHelpPdf(id: string): Promise<boolean> {
    const system = systems.find(s => s.id === id);
    if (!system) return false;
    const { data, error } = await supabase
      .from('game_systems')
      .update({ help_pdf_path: null, help_pdf_name: null })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) {
      showAlert('Aide-mémoire', error?.message || 'Impossible de retirer le PDF.');
      return false;
    }
    if (isOwnHelpPdf(system.help_pdf_path, userId)) await supabase.storage.from(HELP_PDF_BUCKET).remove([system.help_pdf_path!]);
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
    const pdf = systems.find(s => s.id === id)?.help_pdf_path;
    const { error } = await supabase.from('game_systems').delete().eq('id', id);
    if (error) {
      showAlert('Erreur', error.message || 'Impossible de supprimer le système.');
      return false;
    }
    if (isOwnHelpPdf(pdf, userId)) await supabase.storage.from(HELP_PDF_BUCKET).remove([pdf!]);
    setSystems(prev => prev.filter(s => s.id !== id));
    return true;
  }

  return {
    systems, loaded, fetchSystems, createSystem, importSystem, regenerateShareLink, acceptSystemShare,
    saveSystem, deleteSystem, setHelpPdf, removeHelpPdf,
  };
}
