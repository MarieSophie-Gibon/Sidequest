import type { CSSProperties } from 'react';

/**
 * Cadrage d'un portrait : point de l'image à garder au centre du cadre (x, y en % de l'image)
 * et zoom (1 = image entière ajustée au cadre).
 */
export interface AvatarFrame { x: number; y: number; zoom: number }

export const AVATAR_ZOOM_MIN = 1;
export const AVATAR_ZOOM_MAX = 4;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round = (v: number, step: number) => Math.round(v / step) * step;

/** Cadrage valide : valeurs bornées et arrondies (le reste, ex. une valeur corrompue en base, revient au défaut). */
export function normalizeAvatarFrame(raw: unknown, fallbackY = 50): AvatarFrame {
  const f = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof AvatarFrame, unknown>>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    x: round(clamp(num(f.x, 50), 0, 100), 0.1),
    y: round(clamp(num(f.y, fallbackY), 0, 100), 0.1),
    zoom: round(clamp(num(f.zoom, 1), AVATAR_ZOOM_MIN, AVATAR_ZOOM_MAX), 0.01),
  };
}

/** Le cadrage est-il celui par défaut ? (sert à enregistrer null plutôt qu'un objet inutile) */
export function isDefaultAvatarFrame(frame: AvatarFrame): boolean {
  return frame.x === 50 && frame.y === 50 && frame.zoom === 1;
}

/**
 * Style d'une image `object-cover` cadrée : la position choisit la partie visible, le zoom agrandit
 * autour du même point (le conteneur doit couper le débordement).
 * Sans cadrage, `fallbackY` garde l'alignement historique de l'écran (ex. 0 = haut de l'image).
 */
export function avatarImageStyle(frame: AvatarFrame | null | undefined, fallbackY = 50): CSSProperties {
  const f = frame ? normalizeAvatarFrame(frame) : normalizeAvatarFrame(null, fallbackY);
  const origin = `${f.x}% ${f.y}%`;
  return f.zoom === 1
    ? { objectPosition: origin }
    : { objectPosition: origin, transform: `scale(${f.zoom})`, transformOrigin: origin };
}

/**
 * Déplacement par glisser : faire glisser l'image vers la droite montre sa partie gauche (x diminue).
 * dx, dy en pixels ; width, height = taille du cadre.
 */
export function panAvatarFrame(frame: AvatarFrame, dx: number, dy: number, width: number, height: number): AvatarFrame {
  return normalizeAvatarFrame({
    ...frame,
    x: frame.x - (dx / Math.max(1, width)) * 100 / frame.zoom,
    y: frame.y - (dy / Math.max(1, height)) * 100 / frame.zoom,
  });
}
