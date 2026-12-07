import { useState } from 'react';
import { ArrowLeft, Check, CirclePlus, FileText, ImagePlus, Images, Pencil, Trash2 } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { useCharacterAlbums } from '../../hooks/useCharacterAlbums';
import { ALBUM_ACCEPT, ALBUM_TITLE_MAX, isPdfPath } from '../../utils/photos';
import { PhotoViewer } from './PhotoViewer';

interface Props {
  characterId: string;
  userId: string;
  onError: (message: string) => void;
}

/** Albums photos du personnage (onglet Notes) : liste, contenu d'un album et visionneuse plein écran. */
export function AlbumsSection({ characterId, userId, onError }: Props) {
  const t = useThemeClasses();
  const { albums, photos, urls, loading, uploading, refreshUrls, createAlbum, renameAlbum, deleteAlbum, addPhotos, deletePhoto } =
    useCharacterAlbums(characterId, userId, onError);
  const [openId, setOpenId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [viewIndex, setViewIndex] = useState<number | null>(null);

  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`;
  const heading = `text-xs font-semibold ${t.textPrimary} uppercase tracking-wider flex items-center gap-1.5`;
  const iconBtn = `w-6 h-6 flex items-center justify-center rounded-xl ${t.cardBg} border ${t.cardBorder} ${t.accent} shadow-md hover:brightness-110 active:scale-90 transition-all`;
  const input = `${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2.5 py-1.5 text-xs w-full min-w-0 focus:outline-none`;

  const album = albums.find(a => a.id === openId);
  const albumPhotos = album ? photos.filter(p => p.album_id === album.id) : [];

  const open = (id: string) => { setOpenId(id); setEditTitle(null); setConfirmDelete(false); void refreshUrls(id); };
  const submitNew = async () => {
    if (newTitle === null) return;
    const created = await createAlbum(newTitle.trim() || 'Nouvel album');
    setNewTitle(null);
    if (created) open(created.id);
  };

  const uploadButton = (albumId: string) => (
    <label className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed ${t.cardBorder} text-[11px] font-semibold ${t.textSecondary} cursor-pointer hover:brightness-110 ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
      <ImagePlus size={13} /> {uploading ? `Envoi… (${uploading} restant${uploading > 1 ? 's' : ''})` : 'Ajouter des photos ou PDF'}
      <input
        type="file"
        accept={ALBUM_ACCEPT}
        multiple
        className="hidden"
        onChange={e => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void addPhotos(albumId, files);
        }}
      />
    </label>
  );

  // ── Contenu d'un album ──
  if (album) {
    return (
      <div className={card}>
        <div className="flex items-center gap-2 mb-3">
          <button type="button" aria-label="Retour aux albums" onClick={() => setOpenId(null)} className={`${t.textMuted} active:scale-90`}><ArrowLeft size={16} /></button>
          {editTitle !== null ? (
            <form className="flex-1 flex items-center gap-1.5" onSubmit={e => { e.preventDefault(); void renameAlbum(album.id, editTitle || album.title); setEditTitle(null); }}>
              <input autoFocus value={editTitle} maxLength={ALBUM_TITLE_MAX} onChange={e => setEditTitle(e.target.value)} className={input} aria-label="Titre de l’album" />
              <button type="submit" aria-label="Valider le titre" className={iconBtn}><Check size={13} /></button>
            </form>
          ) : (
            <>
              <h4 className={`${heading} flex-1 min-w-0`}><span className="truncate">{album.title || 'Sans titre'}</span></h4>
              <button type="button" aria-label="Renommer l’album" onClick={() => setEditTitle(album.title)} className={iconBtn}><Pencil size={12} /></button>
              <button type="button" aria-label="Supprimer l’album" onClick={() => setConfirmDelete(true)} className="w-6 h-6 flex items-center justify-center rounded-lg bg-rose-900/30 border border-rose-800/50 text-rose-400 active:scale-90"><Trash2 size={12} /></button>
            </>
          )}
        </div>

        {confirmDelete && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-100">
            <span>Supprimer l’album et ses {albumPhotos.length} élément{albumPhotos.length > 1 ? 's' : ''} ?</span>
            <span className="flex gap-3 font-semibold shrink-0">
              <button type="button" onClick={() => setConfirmDelete(false)}>Annuler</button>
              <button type="button" className="text-rose-300" onClick={async () => { if (await deleteAlbum(album.id)) setOpenId(null); setConfirmDelete(false); }}>Supprimer</button>
            </span>
          </div>
        )}

        {albumPhotos.length === 0 ? (
          <p className={`text-[10px] ${t.textMuted} italic text-center py-2`}>Album vide.</p>
        ) : (
          <div className="grid grid-cols-3 tablet:grid-cols-4 gap-1.5 mb-2">
            {albumPhotos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Voir l’élément ${i + 1} en plein écran`}
                onClick={() => setViewIndex(i)}
                className={`relative aspect-square rounded-lg overflow-hidden ${t.inputBg} border ${t.cardBorder} active:scale-95 transition-all`}
              >
                {isPdfPath(p.path) ? (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-1.5 bg-rose-500/10">
                    <FileText size={22} className="text-rose-300" />
                    <span className={`w-full text-center text-[9px] font-semibold ${t.textSecondary} line-clamp-2 break-all`}>{p.name || 'PDF'}</span>
                  </span>
                ) : urls[p.path] && <img src={urls[p.path]} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
              </button>
            ))}
          </div>
        )}
        {uploadButton(album.id)}

        {viewIndex !== null && albumPhotos.length > 0 && (
          <PhotoViewer
            title={album.title || 'Album'}
            items={albumPhotos.map(p => ({ url: urls[p.path] ?? null, pdf: isPdfPath(p.path), name: p.name ?? null }))}
            startIndex={viewIndex}
            onClose={() => setViewIndex(null)}
            onDelete={index => deletePhoto(albumPhotos[index])}
          />
        )}
      </div>
    );
  }

  // ── Liste des albums ──
  return (
    <div className={card}>
      <div className="flex justify-between items-center mb-3">
        <h4 className={heading}><Images size={14} /> Albums</h4>
        <button type="button" aria-label="Nouvel album" onClick={() => setNewTitle('')} className={iconBtn}><CirclePlus size={16} /></button>
      </div>

      {newTitle !== null && (
        <form className="flex items-center gap-1.5 mb-2" onSubmit={e => { e.preventDefault(); void submitNew(); }}>
          <input autoFocus value={newTitle} maxLength={ALBUM_TITLE_MAX} placeholder="Titre de l’album" onChange={e => setNewTitle(e.target.value)} className={input} />
          <button type="submit" aria-label="Créer l’album" className={iconBtn}><Check size={13} /></button>
          <button type="button" onClick={() => setNewTitle(null)} className={`text-[11px] font-semibold ${t.textMuted} px-1`}>Annuler</button>
        </form>
      )}

      {albums.length === 0 ? (
        <p className={`text-[10px] ${t.textMuted} italic text-center py-2`}>
          {loading ? 'Chargement…' : 'Aucun album : garde ici cartes, portraits de PNJ, croquis…'}
        </p>
      ) : (
        <div className="grid grid-cols-2 tablet:grid-cols-3 gap-2">
          {albums.map(a => {
            const list = photos.filter(p => p.album_id === a.id);
            // Couverture : la première image (les PDF n'ont pas d'aperçu).
            const firstImage = list.find(p => !isPdfPath(p.path));
            const cover = firstImage && urls[firstImage.path];
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => open(a.id)}
                className={`relative aspect-[4/3] rounded-xl overflow-hidden ${t.inputBg} border ${t.cardBorder} text-left active:scale-[0.98] transition-all`}
              >
                {cover
                  ? <img src={cover} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                  : <span className={`absolute inset-0 flex items-center justify-center ${t.textMuted}`}><Images size={24} /></span>}
                <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-2 pt-4 pb-1.5">
                  <span className="block text-[11px] font-bold text-white truncate">{a.title || 'Sans titre'}</span>
                  <span className="block text-[9px] text-white/75">{list.length} élément{list.length > 1 ? 's' : ''}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
