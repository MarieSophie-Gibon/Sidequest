import { describe, expect, it } from 'vitest';
import { matchesSearch, normalizeSearch } from './search';

describe('recherche', () => {
  it('ignore accents, majuscules et espaces superflus', () => {
    expect(normalizeSearch('  Évasion   Arcanique ')).toBe('evasion arcanique');
  });

  it('trouve une partie du nom', () => {
    expect(matchesSearch('perce', 'Perception')).toBe(true);
    expect(matchesSearch('ARCANE', 'Arcanes')).toBe(true);
    expect(matchesSearch('dext', 'Acrobaties', 'Dextérité')).toBe(true);
    expect(matchesSearch('furtif', 'Perception')).toBe(false);
  });

  it('recherche vide : tout correspond', () => {
    expect(matchesSearch('', 'Perception')).toBe(true);
    expect(matchesSearch('   ', 'Perception')).toBe(true);
  });
});
