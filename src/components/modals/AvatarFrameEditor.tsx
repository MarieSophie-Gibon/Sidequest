import { useEffect, useRef, useState } from 'react';
import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import {
  AVATAR_ZOOM_MAX, AVATAR_ZOOM_MIN, avatarImageStyle, normalizeAvatarFrame, panAvatarFrame, type AvatarFrame,
} from '../../utils/avatarFrame';

interface Props {
  src: string;
  frame: AvatarFrame | null | undefined;
  onSave: (frame: AvatarFrame) => void;
  onCancel: () => void;
}

/**
 * Réglage du cadrage d'un portrait : glisser l'image pour la déplacer, molette ou curseur pour zoomer.
 * Aperçus au format de l'en-tête de la fiche et de la liste des héros.
 */
export function AvatarFrameEditor({ src, frame, onSave, onCancel }: Props) {
  const t = useThemeClasses();
  const [draft, setDraft] = useState<AvatarFrame>(() => normalizeAvatarFrame(frame));
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  const setZoom = (zoom: number) => setDraft(d => normalizeAvatarFrame({ ...d, zoom }));

  // Molette : écouteur natif non passif, pour zoomer sans faire défiler la fenêtre.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setDraft(d => normalizeAvatarFrame({ ...d, zoom: d.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) }));
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, []);

  const style = avatarImageStyle(draft);
  const stepBtn = `p-1.5 rounded-lg border ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary} active:scale-90 disabled:opacity-30`;

  return (
    <div className={`${t.inputBg} border ${t.cardBorder} rounded-2xl p-3 space-y-3`}>
      <p className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
        <Move size={11} /> Fais glisser l’image pour la déplacer ; zoome avec le curseur ou la molette.
      </p>

      <div className="flex items-end justify-center gap-3">
        {/* Cadre principal, au format du portrait de la fiche. */}
        <div
          ref={boxRef}
          role="img"
          aria-label="Cadrage du portrait"
          className={`relative w-36 h-44 rounded-xl overflow-hidden border ${t.cardBorder} cursor-grab active:cursor-grabbing touch-none select-none`}
          onPointerDown={e => {
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            const start = drag.current;
            if (!start || start.id !== e.pointerId) return;
            const { width, height } = e.currentTarget.getBoundingClientRect();
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            drag.current = { ...start, x: e.clientX, y: e.clientY };
            setDraft(d => panAvatarFrame(d, dx, dy, width, height));
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
        >
          <img src={src} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={style} />
          {/* Repères des tiers pour aider au centrage. */}
          <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }, (_, i) => <span key={i} className="border border-white/10" />)}
          </div>
        </div>
        {/* Aperçu en petit (liste des héros, fiches partagées). */}
        <div className="flex flex-col items-center gap-1">
          <div className={`relative w-12 h-12 rounded-xl overflow-hidden border ${t.cardBorder}`}>
            <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" style={style} />
          </div>
          <span className={`text-[9px] ${t.textMuted}`}>Aperçu</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" aria-label="Dézoomer" onClick={() => setZoom(draft.zoom - 0.1)} disabled={draft.zoom <= AVATAR_ZOOM_MIN} className={stepBtn}><ZoomOut size={13} /></button>
        <input
          type="range"
          min={AVATAR_ZOOM_MIN}
          max={AVATAR_ZOOM_MAX}
          step={0.01}
          value={draft.zoom}
          onChange={e => setZoom(Number(e.target.value))}
          aria-label="Zoom"
          className="flex-1 accent-current"
        />
        <button type="button" aria-label="Zoomer" onClick={() => setZoom(draft.zoom + 0.1)} disabled={draft.zoom >= AVATAR_ZOOM_MAX} className={stepBtn}><ZoomIn size={13} /></button>
        <span className={`w-10 text-right text-[10px] font-mono ${t.textMuted}`}>×{draft.zoom.toFixed(1)}</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDraft(normalizeAvatarFrame(null))}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}
        >
          <RotateCcw size={11} /> Réinitialiser
        </button>
        <span className="flex-1" />
        <button type="button" onClick={onCancel} className={`px-2.5 py-1.5 text-[11px] font-semibold ${t.textMuted}`}>Annuler</button>
        <button type="button" onClick={() => onSave(draft)} className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold ${t.accentBg} ${t.accentBorder} ${t.accent}`}>
          Valider
        </button>
      </div>
    </div>
  );
}
