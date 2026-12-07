import { describe, expect, it } from 'vitest';
import { avatarImageStyle, isDefaultAvatarFrame, normalizeAvatarFrame, panAvatarFrame } from './avatarFrame';

describe('cadrage du portrait', () => {
  it('borne les valeurs et remplace les valeurs invalides', () => {
    expect(normalizeAvatarFrame({ x: -20, y: 150, zoom: 9 })).toEqual({ x: 0, y: 100, zoom: 4 });
    expect(normalizeAvatarFrame({ x: 'a', zoom: 0.2 })).toEqual({ x: 50, y: 50, zoom: 1 });
    expect(normalizeAvatarFrame(null)).toEqual({ x: 50, y: 50, zoom: 1 });
  });

  it('reconnaît le cadrage par défaut', () => {
    expect(isDefaultAvatarFrame(normalizeAvatarFrame(null))).toBe(true);
    expect(isDefaultAvatarFrame({ x: 50, y: 50, zoom: 1.2 })).toBe(false);
  });

  it('sans cadrage, garde l’alignement de l’écran ; avec zoom, agrandit autour du point visé', () => {
    expect(avatarImageStyle(null, 0)).toEqual({ objectPosition: '50% 0%' });
    expect(avatarImageStyle({ x: 30, y: 20, zoom: 2 })).toEqual({ objectPosition: '30% 20%', transform: 'scale(2)', transformOrigin: '30% 20%' });
  });

  it('glisser vers la droite montre la gauche de l’image, plus finement quand on zoome', () => {
    expect(panAvatarFrame({ x: 50, y: 50, zoom: 1 }, 10, 0, 100, 100)).toEqual({ x: 40, y: 50, zoom: 1 });
    expect(panAvatarFrame({ x: 50, y: 50, zoom: 2 }, 0, -10, 100, 100)).toEqual({ x: 50, y: 55, zoom: 2 });
    expect(panAvatarFrame({ x: 5, y: 50, zoom: 1 }, 50, 0, 100, 100).x).toBe(0);
  });
});
