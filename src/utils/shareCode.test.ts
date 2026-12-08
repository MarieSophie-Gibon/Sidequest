import { describe, expect, it } from 'vitest';
import { formatShareCode, normalizeShareCode } from './shareCode';

describe('codes de partage', () => {
  it('normalise la saisie', () => {
    expect(normalizeShareCode(' k7qm-3xpa ')).toBe('K7QM3XPA');
    expect(normalizeShareCode('K7QM 3XPA EXTRA')).toBe('K7QM3XPA');
  });

  it('formate en deux groupes de quatre', () => {
    expect(formatShareCode('k7qm3xpa')).toBe('K7QM-3XPA');
    expect(formatShareCode('K7Q')).toBe('K7Q');
    expect(formatShareCode('K7QM3')).toBe('K7QM-3');
  });
});
