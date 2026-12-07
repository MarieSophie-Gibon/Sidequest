import { useState } from 'react';
import { FileText, ImagePlus, Images } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { useCharacterAlbums } from '../../hooks/useCharacterAlbums';
import { ALBUM_ACCEPT, isPdfPath } from '../../utils/photos';
import { PhotoViewer } from './PhotoViewer';

interface Props {
  characterId: string;
  userId: string;
  onError: (message: string) => void;
}

/**
 * Album du personnage (onglet Notes) : toutes ses photos dans une seule grille (images seulement ; les PDF
 * ajoutés avant restent affichés), ajout direct
 * et visionneuse plein écran. Les anciens albums multiples sont affichés ensemble.
 */
export function AlbumsSection({ characterId, userId, onError }: Props) {
  const t = useThemeClasses();
  const { albums, photos, urls, loading, uploading, refreshUrls, addPhotos, deletePhoto } =
    useCharacterAlbums(characterId, userId, onError);
  const [viewIndex, setViewIndex] = useState<number | null>(null);

  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`;
  const heading = `text-xs font-semibold ${t.textPrimary} uppercase tracking-wider flex items-center gap-1.5`;

  // Albums du plus ancien au plus récent, puis photos dans l'ordre de chaque album.
  const albumOrder = new Map([...albums].reverse().map((a, i) => [a.id, i]));
  const list = [...photos].sort((a, b) => (albumOrder.get(a.album_id) ?? 0) - (albumOrder.get(b.album_id) ?? 0) || a.position - b.position);

  return (
    <div className={card}>
      <h4 className={`${heading} mb-3`}><Images size={14} /> Album{list.length > 0 && ` (${list.length})`}</h4>

      {list.length === 0 ? (
        <p className={`text-[10px] ${t.textMuted} italic text-center py-2`}>
          {loading ? 'Chargement…' : 'Aucune photo : garde ici cartes, portraits de PNJ, croquis…'}
        </p>
      ) : (
        <div className="grid grid-cols-3 tablet:grid-cols-4 gap-1.5 mb-2">
          {list.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-label={`Voir l’élément ${i + 1} en plein écran`}
              onClick={() => { void refreshUrls(); setViewIndex(i); }}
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

      <label className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed ${t.cardBorder} text-[11px] font-semibold ${t.textSecondary} cursor-pointer hover:brightness-110 ${uploading || loading ? 'opacity-50 pointer-events-none' : ''}`}>
        <ImagePlus size={13} /> {uploading ? `Envoi… (${uploading} restant${uploading > 1 ? 's' : ''})` : 'Ajouter des photos'}
        <input
          type="file"
          accept={ALBUM_ACCEPT}
          multiple
          className="hidden"
          onChange={e => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            void addPhotos(null, files);
          }}
        />
      </label>

      {viewIndex !== null && list.length > 0 && (
        <PhotoViewer
          title="Album"
          items={list.map(p => ({ url: urls[p.path] ?? null, pdf: isPdfPath(p.path), name: p.name ?? null }))}
          startIndex={Math.min(viewIndex, list.length - 1)}
          onClose={() => setViewIndex(null)}
          onDelete={index => deletePhoto(list[index])}
        />
      )}
    </div>
  );
}
