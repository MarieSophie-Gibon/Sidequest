import { useRef, useState } from 'react';
import type { CSSProperties, TouchEvent as ReactTouchEvent } from 'react';

/** Distance de glissement vers la gauche qui déclenche l'ouverture. */
const OPEN_DISTANCE_PX = 70;
/** Glissement maximal affiché (la carte suit le doigt jusque-là). */
const MAX_DRAG_PX = 110;
/** Avant de décider (horizontal ou défilement vertical), on attend ce déplacement. */
const DECIDE_PX = 8;

/**
 * Glisser un élément d'une liste de droite à gauche pour l'ouvrir (mobile). La carte suit le doigt ;
 * relâchée assez loin, `onOpen(key)` est appelé, sinon elle revient en place. Un mouvement plutôt vertical
 * laisse la liste défiler normalement.
 * `bind(key)` donne les gestionnaires tactiles ; `style(key)` le décalage à appliquer à la carte ;
 * `consumeClick()` renvoie true si le clic qui suit vient d'un glissement (à ignorer).
 */
export function useSwipeOpen<K>(onOpen: (key: K) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const horizontal = useRef<boolean | null>(null);
  const swiped = useRef(false);
  const [drag, setDrag] = useState<{ key: K; dx: number } | null>(null);

  const end = (key: K) => {
    const dx = drag && drag.key === key ? drag.dx : 0;
    start.current = null;
    horizontal.current = null;
    setDrag(null);
    if (dx <= -OPEN_DISTANCE_PX) {
      swiped.current = true;
      onOpen(key);
    }
  };

  const bind = (key: K) => ({
    onTouchStart: (e: ReactTouchEvent) => {
      swiped.current = false;
      horizontal.current = null;
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchMove: (e: ReactTouchEvent) => {
      if (!start.current) return;
      const dx = e.touches[0].clientX - start.current.x;
      const dy = e.touches[0].clientY - start.current.y;
      if (horizontal.current === null) {
        if (Math.abs(dx) < DECIDE_PX && Math.abs(dy) < DECIDE_PX) return;
        horizontal.current = Math.abs(dx) > Math.abs(dy);
      }
      if (!horizontal.current) return;
      // Vers la gauche seulement ; un léger retour vers la droite est permis mais pas affiché.
      setDrag({ key, dx: Math.max(-MAX_DRAG_PX, Math.min(0, dx)) });
      if (dx < -DECIDE_PX) swiped.current = true;
    },
    onTouchEnd: () => end(key),
    onTouchCancel: () => { start.current = null; horizontal.current = null; setDrag(null); },
  });

  const style = (key: K): CSSProperties => {
    const dx = drag && drag.key === key ? drag.dx : 0;
    return {
      transform: dx ? `translateX(${dx}px)` : undefined,
      transition: drag && drag.key === key ? 'none' : 'transform 180ms ease-out',
      // Le navigateur garde le défilement vertical ; le glissement horizontal est pour nous.
      touchAction: 'pan-y',
    };
  };

  const consumeClick = () => {
    if (!swiped.current) return false;
    swiped.current = false;
    return true;
  };

  return { bind, style, consumeClick, dragging: drag !== null };
}
