import { describe, expect, it } from 'vitest';
import { checkHelpPdf, helpPdfDisplayName, helpPdfsOf, HELP_PDF_MAX_BYTES, isOwnHelpPdf, newHelpPdfPath } from './helpPdf';

describe('PDF d’aide-mémoire', () => {
  it('accepte un PDF, refuse un autre format, un fichier vide ou trop gros', () => {
    expect(checkHelpPdf({ name: 'regles.pdf', type: 'application/pdf', size: 1000 })).toBeNull();
    expect(checkHelpPdf({ name: 'REGLES.PDF', type: '', size: 1000 })).toBeNull();
    expect(checkHelpPdf({ name: 'image.png', type: 'image/png', size: 1000 })).toContain('PDF');
    expect(checkHelpPdf({ name: 'vide.pdf', type: 'application/pdf', size: 0 })).toContain('vide');
    expect(checkHelpPdf({ name: 'gros.pdf', type: 'application/pdf', size: HELP_PDF_MAX_BYTES + 1 })).toContain('Mo');
  });

  it('fichier rangé dans le dossier de l’utilisateur, et reconnu comme le sien', () => {
    const path = newHelpPdfPath('user-1');
    expect(path).toMatch(/^user-1\/[0-9a-f-]+\.pdf$/);
    expect(isOwnHelpPdf(path, 'user-1')).toBe(true);
    expect(isOwnHelpPdf(path, 'user-2')).toBe(false);
    expect(isOwnHelpPdf(null, 'user-1')).toBe(false);
  });

  it('nom affiché : nom du fichier, borné', () => {
    expect(helpPdfDisplayName('  Règles.pdf ')).toBe('Règles.pdf');
    expect(helpPdfDisplayName('')).toBe('aide-memoire.pdf');
    expect(helpPdfDisplayName('a'.repeat(300))).toHaveLength(200);
  });

  it('lit la liste des PDF du système', () => {
    expect(helpPdfsOf(null)).toEqual([]);
    expect(helpPdfsOf({ help_pdfs: null })).toEqual([]);
    expect(helpPdfsOf({})).toEqual([]);
    const pdf = { path: 'u/a.pdf', name: 'Règles.pdf' };
    expect(helpPdfsOf({ help_pdfs: [pdf] })).toEqual([pdf]);
  });
});
