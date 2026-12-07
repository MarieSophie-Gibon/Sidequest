import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Maximize, Minimize, Trash2, X } from 'lucide-react';
import { wrapIndex } from '../../utils/photos';

/** Élément affiché : lien (null = en cours de création), PDF ou image, nom du fichier. */
export interface ViewerItem { url: string | null; pdf: boolean; name: string | null }

interface Props {
  title: string;
  /** Éléments de l'album, dans l'ordre. */
  items: ViewerItem[];
  startIndex: number;
  onClose: () => void;
  onDelete?: (index: number) => Promise<boolean>;
}

/**
 * Visionneuse plein écran : images, ou PDF dans un lecteur intégré ; flèches, glissement du doigt,
 * touches ← → et Échap, bouton pour passer l'écran entier (API Fullscreen du navigateur).
 */
export function PhotoViewer({ title, items, startIndex, onClose, onDelete }: Props) {
  const [index, setIndex] = useState(startIndex);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const count = items.length;
  const current = Math.min(index, Math.max(0, count - 1));
  const go = (delta: number) => { setConfirmDelete(false); setIndex(i => wrapIndex(i + delta, count)); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape' && !document.fullscreenElement) onClose();
    };
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
    };
  });

  // Quitter la visionneuse sort aussi de l'écran entier.
  useEffect(() => () => { if (document.fullscreenElement) void document.exitFullscreen(); }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.();
  };

  const btn = 'w-10 h-10 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 active:scale-90 transition-all';
  const item = items[current];
  const src = item?.url ?? null;

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} : élément ${current + 1} sur ${count}`}
      className="fixed inset-0 z-100 bg-black flex flex-col select-none"
    >
      <div className="flex items-center gap-2 px-3 py-2 text-white shrink-0" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
        <span className="flex-1 min-w-0 truncate text-sm font-semibold">{item?.pdf && item.name ? `${title} · ${item.name}` : title}</span>
        <span className="text-xs font-mono text-white/70">{current + 1} / {count}</span>
        {item?.pdf && src && (
          <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le PDF dans un onglet" className={btn}><ExternalLink size={16} /></a>
        )}
        {onDelete && (confirmDelete ? (
          <span className="flex items-center gap-3 text-xs font-semibold px-1">
            <button type="button" onClick={() => setConfirmDelete(false)} className="text-white/70">Annuler</button>
            <button
              type="button"
              className="text-rose-400"
              onClick={async () => {
                const ok = await onDelete(current);
                setConfirmDelete(false);
                if (ok && count <= 1) onClose();
                else if (ok && current >= count - 1) setIndex(current - 1);
              }}
            >Supprimer</button>
          </span>
        ) : (
          <button type="button" aria-label="Supprimer cet élément" onClick={() => setConfirmDelete(true)} className={btn}><Trash2 size={16} /></button>
        ))}
        {typeof document.documentElement.requestFullscreen === 'function' && (
          <button type="button" aria-label={isFullscreen ? 'Quitter l’écran entier' : 'Écran entier'} onClick={toggleFullscreen} className={btn}>
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        )}
        <button type="button" aria-label="Fermer" onClick={onClose} className={btn}><X size={18} /></button>
      </div>

      <div
        className="relative flex-1 min-h-0 flex items-center justify-center touch-pan-y"
        onPointerDown={e => { swipe.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={e => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - start.y)) go(dx < 0 ? 1 : -1);
        }}
      >
        {!src
          ? <span className="text-white/60 text-sm">Chargement…</span>
          : item?.pdf
            // PDF : lecteur intégré du navigateur (les flèches restent accessibles sur les côtés).
            ? (
              <div className={`w-full h-full ${count > 1 ? 'px-14' : 'px-2'} pb-2`}>
                <iframe key={src} src={src} title={item.name || 'PDF'} className="w-full h-full bg-white rounded-lg" />
              </div>
            )
            : <img src={src} alt={`Photo ${current + 1}`} draggable={false} className="max-w-full max-h-full object-contain" />}
        {count > 1 && (
          <>
            <button type="button" aria-label="Élément précédent" onClick={() => go(-1)} className={`${btn} absolute left-2 top-1/2 -translate-y-1/2`}><ChevronLeft size={22} /></button>
            <button type="button" aria-label="Élément suivant" onClick={() => go(1)} className={`${btn} absolute right-2 top-1/2 -translate-y-1/2`}><ChevronRight size={22} /></button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
