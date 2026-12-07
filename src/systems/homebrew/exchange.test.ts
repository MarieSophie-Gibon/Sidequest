import { describe, expect, it } from 'vitest';
import { exportSystem, parseSystemFile, systemFileName } from './exchange';
import { presetStructure } from './presets';

const system = { name: 'Mon JDR', description: 'Un test', base: 'dnd5e' as const, structure: presetStructure('dnd5e') };

describe('import / export de système', () => {
  it('un fichier exporté se réimporte à l’identique', () => {
    const parsed = parseSystemFile(JSON.stringify(exportSystem(system)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.system.name).toBe('Mon JDR');
    expect(parsed.system.base).toBe('dnd5e');
    expect(parsed.system.structure).toEqual(system.structure);
  });

  it('nom de fichier sans accents ni espaces', () => {
    expect(systemFileName('Mon [super] JDR — Règles')).toBe('mon-super-jdr-regles.sidequest.json');
  });

  it('refuse un JSON invalide, un autre format ou une version inconnue', () => {
    expect(parseSystemFile('{pas du json').ok).toBe(false);
    expect(parseSystemFile(JSON.stringify({ ...exportSystem(system), format: 'autre' })).ok).toBe(false);
    expect(parseSystemFile(JSON.stringify({ ...exportSystem(system), version: 2 })).ok).toBe(false);
  });

  it('refuse un nom manquant, une liste manquante ou des ids en double', () => {
    expect(parseSystemFile(JSON.stringify({ ...exportSystem(system), name: '  ' })).ok).toBe(false);
    const noSkills: Record<string, unknown> = { ...system.structure };
    delete noSkills.skills;
    expect(parseSystemFile(JSON.stringify({ ...exportSystem(system), structure: noSkills })).ok).toBe(false);
    const dup = { ...system.structure, stats: [system.structure.stats[0], system.structure.stats[0]] };
    const res = parseSystemFile(JSON.stringify({ ...exportSystem(system), structure: dup }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('deux fois');
  });

  it('retire les liens vers des caractéristiques ou compétences inconnues, base inconnue → libre', () => {
    const structure = {
      ...system.structure,
      skills: [{ id: 'a', name: 'A', statId: 'inconnue' }],
      saves: [{ id: 's', name: 'S', statId: 'dex', skillId: 'inconnue' }],
    };
    const res = parseSystemFile(JSON.stringify({ ...exportSystem(system), base: 'gurps', structure }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.system.base).toBe('libre');
    expect(res.system.structure.skills[0].statId).toBeNull();
    expect(res.system.structure.saves[0]).toMatchObject({ statId: 'dex', skillId: null });
  });

  it('garde la description des valeurs spéciales et les articles d’aide-mémoire', () => {
    const structure = {
      ...system.structure,
      specials: [{ id: 'chance', kind: 'custom', name: 'Chance', type: 'number', description: 'Relance un dé' }, { id: 'x', kind: 'custom', name: 'X', type: 'number', description: '  ' }],
      helpArticles: [{ id: 'combat', name: 'Combat', body: 'Initiative : 1d20.' }, { id: 'repos', name: 'Repos' }],
    };
    const res = parseSystemFile(JSON.stringify({ ...exportSystem(system), structure }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.system.structure.specials[0].description).toBe('Relance un dé');
    expect(res.system.structure.specials[1]).not.toHaveProperty('description');
    expect(res.system.structure.helpArticles).toEqual([
      { id: 'combat', name: 'Combat', body: 'Initiative : 1d20.' },
      { id: 'repos', name: 'Repos', body: '' },
    ]);
    const dup = { ...system.structure, helpArticles: [{ id: 'a', name: 'A', body: '' }, { id: 'a', name: 'B', body: '' }] };
    expect(parseSystemFile(JSON.stringify({ ...exportSystem(system), structure: dup })).ok).toBe(false);
  });
});

describe('import : champs de l’onglet Personnage', () => {
  it('colonne inconnue ou en double → champ libre', () => {
    const structure = {
      ...system.structure,
      biographyFields: [
        { id: 'h', name: 'Histoire', column: 'backstory' },
        { id: 'h2', name: 'Encore', column: 'backstory' },
        { id: 'x', name: 'Bizarre', column: 'inconnue' },
      ],
    };
    const res = parseSystemFile(JSON.stringify({ ...exportSystem(system), structure }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.system.structure.biographyFields).toEqual([
      { id: 'h', name: 'Histoire', column: 'backstory' },
      { id: 'h2', name: 'Encore' },
      { id: 'x', name: 'Bizarre' },
    ]);
  });
});
