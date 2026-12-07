import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import {
  ALBUM_TITLE_MAX, characterPhotoFolder, FILE_NAME_MAX, newPhotoPath, PHOTO_BUCKET, PHOTO_MAX_BYTES, PHOTO_URL_SECONDS, photoExtension, preparePhoto,
} from '../utils/photos';

export interface Album { id: string; character_id: string; title: string; created_at: string }
/** Fichier d'un album : photo ou PDF (name = nom du fichier d'origine, affiché pour les PDF). */
export interface Photo { id: string; album_id: string; path: string; position: number; created_at: string; name?: string | null }

/** Supprime tous les fichiers photo d'un personnage (avant de supprimer le personnage). */
export async function removeCharacterPhotos(userId: string, characterId: string): Promise<void> {
  const folder = characterPhotoFolder(userId, characterId);
  const { data } = await supabase.storage.from(PHOTO_BUCKET).list(folder, { limit: 1000 });
  if (data && data.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(data.map(f => `${folder}/${f.name}`));
}

/** Albums et photos d'un personnage ; table absente (migration non appliquée) = aucun album, sans erreur. */
async function fetchAlbums(characterId: string): Promise<{ albums: Album[]; photos: Photo[] }> {
  const [{ data: a, error }, { data: p }] = await Promise.all([
    supabase.from('character_albums').select('id, character_id, title, created_at').eq('character_id', characterId).order('created_at', { ascending: false }),
    supabase.from('character_photos').select('*').eq('character_id', characterId).order('position').order('created_at'),
  ]);
  if (error) return { albums: [], photos: [] };
  return { albums: (a ?? []) as Album[], photos: (p ?? []) as Photo[] };
}

/**
 * Albums photos d'un personnage (privés, comme les notes) : chargement, liens d'affichage temporaires,
 * création, renommage, ajout et suppression de photos.
 */
export function useCharacterAlbums(characterId: string | undefined, userId: string | undefined, onError: (message: string) => void) {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(0);

  /** Crée les liens d'affichage manquants (un seul appel pour toutes les photos). */
  const sign = useCallback(async (paths: string[]) => {
    if (paths.length === 0) return;
    const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, PHOTO_URL_SECONDS);
    if (!data) return;
    setUrls(prev => {
      const next = { ...prev };
      for (const row of data) if (row.path && row.signedUrl) next[row.path] = row.signedUrl;
      return next;
    });
  }, []);

  // Le composant qui utilise ce hook est remonté à chaque personnage (key) : pas de remise à zéro ici.
  useEffect(() => {
    if (!characterId) return;
    let cancelled = false;
    fetchAlbums(characterId).then(result => {
      if (cancelled) return;
      setLoading(false);
      setAlbums(result.albums);
      setPhotos(result.photos);
      void sign(result.photos.map(ph => ph.path));
    });
    return () => { cancelled = true; };
  }, [characterId, sign]);

  /** Les liens expirent au bout d'une heure : on les recrée à l'ouverture d'un album. */
  const refreshUrls = useCallback((albumId?: string) => sign(photos.filter(p => !albumId || p.album_id === albumId).map(p => p.path)), [photos, sign]);

  const createAlbum = async (title: string): Promise<Album | null> => {
    if (!characterId) return null;
    const { data, error } = await supabase.from('character_albums')
      .insert([{ character_id: characterId, title: title.trim().slice(0, ALBUM_TITLE_MAX) }])
      .select('id, character_id, title, created_at').single();
    if (error || !data) { onError(`Impossible de créer l’album : ${error?.message ?? 'réponse vide'}`); return null; }
    setAlbums(prev => [data as Album, ...prev]);
    return data as Album;
  };

  const renameAlbum = async (id: string, title: string) => {
    const clean = title.trim().slice(0, ALBUM_TITLE_MAX);
    setAlbums(prev => prev.map(a => (a.id === id ? { ...a, title: clean } : a)));
    const { error } = await supabase.from('character_albums').update({ title: clean, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) onError('Impossible de renommer l’album.');
  };

  const deleteAlbum = async (id: string) => {
    const paths = photos.filter(p => p.album_id === id).map(p => p.path);
    const { error } = await supabase.from('character_albums').delete().eq('id', id);
    if (error) { onError('Impossible de supprimer l’album.'); return false; }
    if (paths.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    setAlbums(prev => prev.filter(a => a.id !== id));
    setPhotos(prev => prev.filter(p => p.album_id !== id));
    return true;
  };

  /**
   * Ajoute des photos à la fin d'un album ; sans album, dans l'album du personnage (le plus ancien,
   * créé au premier ajout). Les fichiers refusés sont signalés à la fin, avec la raison.
   */
  const addPhotos = async (albumId: string | null, files: File[]) => {
    if (!characterId || !userId || files.length === 0) return;
    if (!albumId) {
      const oldest = albums[albums.length - 1];
      albumId = oldest?.id ?? (await createAlbum('Album'))?.id ?? null;
      if (!albumId) return;
    }
    let position = Math.max(-1, ...photos.filter(p => p.album_id === albumId).map(p => p.position)) + 1;
    const rejected: string[] = [];
    const reasons = new Set<string>();
    setUploading(files.length);
    for (const file of files) {
      const prepared = await preparePhoto(file);
      const ext = prepared && photoExtension(prepared.mime);
      if (!prepared || !ext || prepared.blob.size > PHOTO_MAX_BYTES) {
        rejected.push(file.name);
        reasons.add(`type ou taille refusé (${file.type || 'type inconnu'}, ${Math.round(file.size / 1024 / 1024)} Mo)`);
        setUploading(n => n - 1);
        continue;
      }
      const path = newPhotoPath(userId, characterId, ext);
      const { error: upError } = await supabase.storage.from(PHOTO_BUCKET).upload(path, prepared.blob, { contentType: prepared.mime });
      if (upError) { rejected.push(file.name); reasons.add(`envoi : ${upError.message}`); setUploading(n => n - 1); continue; }
      const { data, error } = await supabase.from('character_photos')
        .insert([{ album_id: albumId, character_id: characterId, path, position, name: file.name.slice(0, FILE_NAME_MAX) }])
        .select('*').single();
      if (error || !data) {
        await supabase.storage.from(PHOTO_BUCKET).remove([path]);
        rejected.push(file.name);
        reasons.add(`enregistrement : ${error?.message ?? 'réponse vide'}`);
      } else {
        position += 1;
        // Affichage immédiat depuis le fichier local, sans attendre le lien du serveur.
        const local = URL.createObjectURL(prepared.blob);
        setUrls(prev => ({ ...prev, [path]: local }));
        setPhotos(prev => [...prev, data as Photo]);
      }
      setUploading(n => n - 1);
    }
    setUploading(0);
    // Resynchronise avec la base (ordre, ajouts faits ailleurs) et crée les liens du serveur.
    const fresh = await fetchAlbums(characterId);
    if (fresh.albums.length > 0) {
      setAlbums(fresh.albums);
      setPhotos(fresh.photos);
      void sign(fresh.photos.filter(p => p.album_id === albumId).map(p => p.path));
    }
    if (rejected.length > 0) {
      const n = rejected.length;
      onError(`${n} fichier${n > 1 ? 's' : ''} non ajouté${n > 1 ? 's' : ''} : ${rejected.join(', ')}.
Images seulement (JPEG, PNG, WebP, GIF, HEIC), 20 Mo au plus.
Raison : ${[...reasons].join(' ; ')}`);
    }
  };

  const deletePhoto = async (photo: Photo) => {
    const { error } = await supabase.from('character_photos').delete().eq('id', photo.id);
    if (error) { onError('Impossible de supprimer la photo.'); return false; }
    await supabase.storage.from(PHOTO_BUCKET).remove([photo.path]);
    setPhotos(prev => prev.filter(p => p.id !== photo.id));
    return true;
  };

  return { albums, photos, urls, loading, uploading, refreshUrls, createAlbum, renameAlbum, deleteAlbum, addPhotos, deletePhoto };
}
