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
});
