import { describe, expect, it } from 'vitest';
import { characterPhotoFolder, fileMime, fitSize, isPdfPath, newPhotoPath, photoExtension, wrapIndex } from './photos';

describe('photos des albums', () => {
  it('accepte JPEG, PNG, WebP, GIF (et PDF), pas le reste', () => {
    expect(photoExtension('image/jpeg')).toBe('jpg');
    expect(photoExtension('image/webp')).toBe('webp');
    expect(photoExtension('image/svg+xml')).toBeNull();
    
  });

  it('range chaque photo dans le dossier du joueur puis du personnage', () => {
    const path = newPhotoPath('u1', 'c1', 'jpg');
    expect(path.startsWith(`${characterPhotoFolder('u1', 'c1')}/`)).toBe(true);
    expect(path).toMatch(/^u1\/c1\/[0-9a-f-]{36}\.jpg$/);
  });

  it('le diaporama boucle dans les deux sens', () => {
    expect(wrapIndex(3, 3)).toBe(0);
    expect(wrapIndex(-1, 3)).toBe(2);
    expect(wrapIndex(1, 0)).toBe(0);
  });

  it('réduit le plus grand côté en gardant les proportions', () => {
    expect(fitSize(4800, 2400)).toEqual({ width: 2400, height: 1200 });
    expect(fitSize(1000, 3000, 1500)).toEqual({ width: 500, height: 1500 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('PDF dans les albums', () => {
  it('accepte les PDF, même sans type donné par le navigateur', () => {
    expect(photoExtension('application/pdf')).toBe('pdf');
    expect(fileMime({ type: '', name: 'Carte.PDF' })).toBe('application/pdf');
    expect(fileMime({ type: '', name: 'notes.txt' })).toBe('');
    expect(isPdfPath('u/c/x.pdf')).toBe(true);
    expect(isPdfPath('u/c/x.webp')).toBe(false);
  });
});
