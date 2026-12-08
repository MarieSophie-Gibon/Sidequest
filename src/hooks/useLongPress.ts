import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

/** Durée d'appui avant de déclencher l'action. */
export const LONG_PRESS_MS = 550;
/** Déplacement toléré pendant l'appui (au-delà, c'est un défilement : on annule). */
const MOVE_TOLERANCE_PX = 10;

/**
 * Appui long sur un élément d'une liste (doigt, stylet ou souris) ; clic droit aussi, sur ordinateur.
 * `bind(key)` donne les props à poser sur l'élément ; `consumeClick()`, appelé au début du onClick,
 * renvoie true si ce clic suit un appui long (le clic normal doit alors être ignoré).
 */
export function useLongPress<K>(onLongPress: (key: K) => void) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const callback = useRef(onLongPress);
  useEffect(() => { callback.current = onLongPress; });
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const cancel = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  };

  const fire = (key: K) => {
    cancel();
    fired.current = true;
    navigator.vibrate?.(30);
    callback.current(key);
  };

  const bind = (key: K) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => fire(key), LONG_PRESS_MS);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (!start.current) return;
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_TOLERANCE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    // Clic droit (ordinateur) ou menu contextuel du navigateur sur mobile : même action.
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      if (!fired.current) fire(key);
    },
  });

  const consumeClick = () => {
    if (!fired.current) return false;
    fired.current = false;
    return true;
  };

  return { bind, consumeClick };
}
