import { describe, expect, it } from 'vitest';
import { canAddResource, characterShowsHp, characterSystemLabel, featureFromLegacyPower, featureTypesOf, homeBlocksOf, hpConfigOf, migrateLegacyPowers, presetStructure, sheetStructure, sheetUpdateFor, systemRoleOf } from './presets';
import {
  applyStructure, boxValue, createHomebrewData, featureRoll, normalizeHomebrewData,
  rollTotal, saveIsComputed, saveTrack, setSaveTrack, setValue, statModifier,
} from './sheet';
import type { HomebrewStructure } from './types';

/** Système « 0 à 6 » : la valeur s'ajoute telle quelle, sauvegarde reliée à une compétence. */
function scoreStructure(): HomebrewStructure {
  const s = presetStructure('libre');
  return {
    ...s,
    modifierRule: 'score',
    categories: { ...s.categories!, skills: true, saves: true },
    stats: [{ id: 'for', name: 'Force', short: 'FOR', showMod: false }],
    skills: [{ id: 'endurance', name: 'Endurance physique', statId: 'for' }],
    saves: [{ id: 'res-phys', name: 'Résistance Physique', statId: 'for', skillId: 'endurance' }],
    sections: { ...s.sections, powers: true },
    powers: {
      title: 'Pouvoirs', kinds: ['Pouvoir', 'Gadget'], ratingLabel: 'Puissance', ratingMin: 1, ratingMax: 10,
      reserveDie: 'd6', relaunchLabel: 'Relance', backlashLabel: 'Contrecoup', masteryLabel: 'Utilisations maîtrisées', masteryBonus: '+1d8',
    },
  };
}

describe('règle « score » et compétences', () => {
  it('caractéristiques à 0 au départ, la valeur est le modificateur', () => {
    let data = createHomebrewData(scoreStructure());
    expect(data.values.stats.for).toBe(0);
    data = setValue(data, 'stats', 'for', 4);
    expect(statModifier(data, 'for')).toBe(4);
  });

  it('compétence : caractéristique + bonus (pas de rang)', () => {
    let data = createHomebrewData(scoreStructure());
    data = setValue(data, 'stats', 'for', 4);
    data = setValue(data, 'skills', 'endurance', { bonus: 3, prof: false });
    const skill = data.structure.skills[0];
    expect(rollTotal(data, skill, 'skills')).toEqual({ total: 7, parts: [['FOR', 4], ['Bonus', 3]] });
  });

  it('sauvegarde reliée à une compétence : caractéristique + bonus de la compétence', () => {
    let data = createHomebrewData(scoreStructure());
    data = setValue(data, 'stats', 'for', 4);
    data = setValue(data, 'skills', 'endurance', { bonus: 3, prof: false });
    const save = data.structure.saves[0];
    expect(rollTotal(data, save, 'saves')).toEqual({ total: 7, parts: [['FOR', 4], ['Endurance physique', 3]] });
  });

  it('un ancien rang saisi s’ajoute au bonus à la lecture : le total ne change pas', () => {
    const raw = setValue(createHomebrewData(scoreStructure()), 'skills', 'endurance', { bonus: 1, prof: false, rank: 3 });
    const data = normalizeHomebrewData(JSON.parse(JSON.stringify(raw)))!;
    expect(data.values.skills.endurance).toEqual({ bonus: 4, prof: false });
    expect(rollTotal(data, data.structure.skills[0], 'skills').total).toBe(4);
    // Relire une fiche déjà convertie ne rajoute rien.
    expect(normalizeHomebrewData(JSON.parse(JSON.stringify(data)))!.values.skills.endurance.bonus).toBe(4);
  });
});


describe('PV et jauges', () => {
  it('cases : toucher une case met la valeur jusqu’à elle, toucher la dernière cochée la décoche', () => {
    expect(boxValue(0, 0)).toBe(1);
    expect(boxValue(2, 4)).toBe(5);
    expect(boxValue(3, 2)).toBe(2);
    expect(boxValue(3, 0)).toBe(1);
    expect(boxValue(1, 0)).toBe(0);
  });

  it('PV affichés en barre par défaut, masquables par un système homebrew', () => {
    expect(hpConfigOf(presetStructure('dnd5e'))).toEqual({ show: true, name: 'PV', display: 'bar' });
    const noHp = { ...presetStructure('libre'), hp: { show: false, name: 'PV', display: 'bar' as const } };
    expect(characterShowsHp({ system: 'homebrew', system_data: { structure: noHp } })).toBe(false);
    expect(characterShowsHp({ system: 'homebrew', system_data: { structure: presetStructure('libre') } })).toBe(true);
    expect(characterShowsHp({ system: 'dnd5e', system_data: null })).toBe(true);
  });
});

describe('sauvegarde suivie (compteur / cases)', () => {
  /** Sauvegarde non reliée : maximum fixé par le MJ, modifiable par le joueur. */
  const free = () => {
    const s = scoreStructure();
    return createHomebrewData({ ...s, saves: [{ id: 'chance', name: 'Chance', statId: null, display: 'boxes', defaultMax: 4 }] });
  };
  /** Sauvegarde reliée à FOR + rang d'Endurance physique : maximum = total du jet. */
  const linked = () => {
    const s = scoreStructure();
    return createHomebrewData({ ...s, saves: [{ ...s.saves[0], display: 'boxes' }] });
  };

  it('non reliée : pleine au départ, au maximum du MJ', () => {
    const data = free();
    expect(saveIsComputed(data.structure, data.structure.saves[0])).toBe(false);
    expect(saveTrack(data, data.structure.saves[0])).toEqual({ current: 4, max: 4 });
  });

  it('non reliée : valeur bornée, le maximum du joueur ramène la valeur dessous', () => {
    let data = free();
    const sv = data.structure.saves[0];
    data = setSaveTrack(data, sv, { current: 9 });
    expect(saveTrack(data, sv)).toEqual({ current: 4, max: 4 });
    data = setSaveTrack(data, sv, { max: 2 });
    expect(saveTrack(data, sv)).toEqual({ current: 2, max: 2 });
    data = setSaveTrack(data, sv, { current: -1 });
    expect(saveTrack(data, sv).current).toBe(0);
  });

  it('reliée : maximum = caractéristique + bonus de la compétence, et il suit leurs changements', () => {
    let data = linked();
    const sv = data.structure.saves[0];
    expect(saveIsComputed(data.structure, sv)).toBe(true);
    data = setValue(data, 'stats', 'for', 4);
    data = setValue(data, 'skills', 'endurance', { bonus: 3, prof: false });
    expect(saveTrack(data, sv)).toEqual({ current: 7, max: 7 });
    data = setSaveTrack(data, sv, { current: 5 });
    data = setValue(data, 'stats', 'for', 2);
    expect(saveTrack(data, sv)).toEqual({ current: 5, max: 5 });
  });

  it('reliée : le joueur ne peut pas changer le maximum', () => {
    let data = linked();
    const sv = data.structure.saves[0];
    data = setValue(data, 'stats', 'for', 3);
    data = setSaveTrack(data, sv, { max: 10 });
    expect(saveTrack(data, sv).max).toBe(3);
  });
});

describe('modèle modifié après la création de la fiche', () => {
  it('la fiche reçoit la nouvelle structure et garde les valeurs du joueur', () => {
    let data = createHomebrewData(scoreStructure());
    data = setValue(data, 'stats', 'for', 5);
    data = setValue(data, 'gauges', 'old', { current: 1, max: 4 });
    const next = {
      ...scoreStructure(),
      hp: { show: false, name: 'PV', display: 'bar' as const },
      gauges: [{ id: 'old', name: 'Ancienne', defaultMax: 4 }, { id: 'ep', name: 'État physique', defaultMax: 5, display: 'boxes' as const }],
    };
    const updated = applyStructure(JSON.parse(JSON.stringify(data)), next)!;
    expect(updated.structure.hp?.show).toBe(false);
    expect(updated.values.stats.for).toBe(5);
    expect(updated.values.gauges.old).toEqual({ current: 1, max: 4 });
    expect(updated.values.gauges.ep).toEqual({ current: 5, max: 5 });
  });

  it('données illisibles : rien n’est écrit', () => {
    expect(applyStructure(null, scoreStructure())).toBeNull();
  });
});

describe('calcul d’une capacité définie par le MJ', () => {
  const withPower = () => {
    const s = scoreStructure();
    return createHomebrewData({ ...s, combat: [{ id: 'pui', name: 'Puissance', statId: null }] });
  };

  it('2 × valeur de combat + bonus en dés', () => {
    const data = setValue(withPower(), 'combat', 'pui', 6);
    expect(featureRoll(data, { id: 'm', name: 'Utilisation maîtrisée', terms: [{ ref: 'pui', factor: 2 }], bonus: '+1d8' }))
      .toEqual({ formula: '2 × Puissance + 1d8', result: '12 + 1d8' });
  });

  it('caractéristique (valeur ajoutée aux jets) et bonus négatif', () => {
    const data = setValue(withPower(), 'stats', 'for', 3);
    expect(featureRoll(data, { id: 'x', name: 'X', terms: [{ ref: 'for', factor: 1 }], bonus: '-1' }))
      .toEqual({ formula: 'FOR − 1', result: '3 − 1' });
  });

  it('compétence : son total (caractéristique + bonus) s’ajoute', () => {
    const data = setValue(setValue(withPower(), 'stats', 'for', 3), 'skills', 'endurance', { bonus: 2, prof: false });
    expect(featureRoll(data, { id: 'x', name: 'X', terms: [{ ref: 'endurance', factor: 1 }], bonus: '+1d8' }))
      .toEqual({ formula: 'Endurance physique + 1d8', result: '5 + 1d8' });
  });

  it('rien à calculer, ou terme vers une valeur supprimée : ignoré', () => {
    const data = withPower();
    expect(featureRoll(data, { id: 'x', name: 'X' })).toBeNull();
    expect(featureRoll(data, { id: 'x', name: 'X', terms: [{ ref: 'disparu', factor: 2 }], bonus: '1d8' }))
      .toEqual({ formula: '1d8', result: '1d8' });
  });
});

describe('anciens réglages des capacités', () => {
  /** Système avec l'ancien bloc de capacités notées et d'anciennes options de capacité. */
  const legacy = (): HomebrewStructure => ({
    ...presetStructure('libre'),
    featureTypes: [{ id: 'classe', name: 'Capacités de classe' }],
    sections: { ...presetStructure('libre').sections, features: false, powers: true },
    powers: {
      title: 'Pouvoirs', kinds: ['Pouvoir', 'Gadget'], ratingLabel: 'Niveau', ratingMin: 1, ratingMax: 10,
      reserveDie: 'd6', relaunchLabel: '', backlashLabel: '', masteryLabel: 'Maîtrises', masteryBonus: '+1d8',
    },
    featureFields: [{ id: 'x', name: 'Niveau', kind: 'value' }],
  } as HomebrewStructure);

  it('le bloc devient des types de capacité, les options disparaissent', () => {
    const s = migrateLegacyPowers(legacy());
    expect(s.sections.features).toBe(true);
    expect(s.powers).toBeUndefined();
    expect('featureFields' in s).toBe(false);
    expect(featureTypesOf(s).map(ty => ty.name)).toEqual(['Capacités de classe', 'Pouvoir', 'Gadget']);
  });

  it('même résultat à chaque appel et sur la fiche', () => {
    const once = migrateLegacyPowers(legacy());
    expect(migrateLegacyPowers(once)).toBe(once);
    expect(sheetStructure(legacy())).toEqual(sheetStructure(once));
  });

  it('une capacité notée devient une capacité, ses maîtrises dans la description', () => {
    const row = featureFromLegacyPower(legacy(), 'c1', {
      id: 'p', name: 'Télékinésie', kind: 'Gadget', rating: 6, current: 4, reserve: 2, description: 'Déplace les objets', masteries: ['Lancer'],
    });
    expect(row).toMatchObject({ character_id: 'c1', name: 'Télékinésie', description: 'Déplace les objets\n\nMaîtrises : Lancer' });
    expect(featureTypesOf(migrateLegacyPowers(legacy())).find(ty => ty.id === row.type)?.name).toBe('Gadget');
  });
});

describe('ajout de ressources par le joueur', () => {
  it('libre sans ressource du MJ ; bloqué une fois les ressources du MJ présentes sur la fiche', () => {
    const s = presetStructure('libre');
    expect(canAddResource(s, 3)).toBe(true);
    const planned = { ...s, resources: [{ id: 'ki', name: 'Ki', defaultMax: 3 }] };
    expect(canAddResource(planned, 0)).toBe(true);
    expect(canAddResource(planned, 1)).toBe(false);
  });
});

describe('blocs de l’accueil', () => {
  it('par défaut : tout sauf Défense et combat (en haut de l’onglet Capacités)', () => {
    expect(homeBlocksOf(presetStructure('dnd5e'))).toEqual({ combat: false, specials: true, saves: true, currencies: false, help: true });
  });

  it('la bourse est dans l’inventaire ; sans onglet Inventaire, elle reste sur l’accueil', () => {
    const s = presetStructure('dnd5e');
    expect(homeBlocksOf({ ...s, homeBlocks: { currencies: true } }).currencies).toBe(true);
    expect(homeBlocksOf({ ...s, sections: { ...s.sections, inventory: false } }).currencies).toBe(true);
  });

  it('le MJ choisit ; sans onglet Capacités, Défense et combat reste sur l’accueil', () => {
    const s = { ...presetStructure('dnd5e'), homeBlocks: { combat: true, saves: false } };
    expect(homeBlocksOf(s)).toMatchObject({ combat: true, saves: false, specials: true });
    const noTab = { ...s, homeBlocks: { combat: false }, sections: { ...s.sections, features: false, resources: false } };
    expect(homeBlocksOf(noTab).combat).toBe(true);
  });
});

describe('rôle sur un système', () => {
  it('créateur, co-MJ ou copie en lecture seule', () => {
    expect(systemRoleOf({ owner_id: 'moi', copied_from: null }, 'moi')).toBe('owner');
    expect(systemRoleOf({ owner_id: 'moi', copied_from: 'orig' }, 'moi')).toBe('reader');
    expect(systemRoleOf({ owner_id: 'autre', copied_from: null }, 'moi')).toBe('editor');
  });
});

describe('badge du système', () => {
  it('D&D / Pathfinder : libellé du système', () => {
    expect(characterSystemLabel({ system: 'dnd5e' })).toBe('D&D 5e');
    expect(characterSystemLabel({ system: 'pf1e' })).toBe('Pathfinder 1e');
  });

  it('homebrew : nom enregistré sur la fiche, sinon nom du modèle, sinon « Homebrew »', () => {
    const data = createHomebrewData(scoreStructure(), 'Mon JDR');
    expect(characterSystemLabel({ system: 'homebrew', system_data: data })).toBe('Mon JDR');
    const old = createHomebrewData(scoreStructure());
    const systems = [{ id: 'sys1', name: 'Nom du modèle' }];
    expect(characterSystemLabel({ system: 'homebrew', system_data: old, game_system_id: 'sys1' }, systems)).toBe('Nom du modèle');
    expect(characterSystemLabel({ system: 'homebrew', system_data: old, game_system_id: 'autre' }, systems)).toBe('Homebrew');
  });

  it('le nom suit le modèle quand il est réenregistré', () => {
    const data = createHomebrewData(scoreStructure(), 'Ancien nom');
    expect(applyStructure(data, scoreStructure(), 'Nouveau nom')?.systemName).toBe('Nouveau nom');
    expect(normalizeHomebrewData(JSON.parse(JSON.stringify(data)))?.systemName).toBe('Ancien nom');
  });
});

describe('fiche ouverte : mise à jour depuis son modèle', () => {
  const model = () => {
    const s = scoreStructure();
    return { name: 'Mon JDR', structure: { ...s, saves: [{ ...s.saves[0], display: 'boxes' as const, defaultMax: 3 }] } };
  };

  it('fiche restée sur un ancien réglage (compteur) : reprend les cases du modèle, valeurs gardées', () => {
    const m = model();
    const old = { ...m.structure, saves: [{ ...m.structure.saves[0], display: 'counter' as const }] };
    let sheet = createHomebrewData(sheetStructure(old), 'Mon JDR');
    sheet = setValue(sheet, 'stats', 'for', 4);
    const updated = sheetUpdateFor(sheet, m)!;
    expect(updated.structure.saves[0].display).toBe('boxes');
    expect(updated.values.stats.for).toBe(4);
  });

  it('fiche à jour : rien à écrire, même si la base a réordonné les clés', () => {
    const m = model();
    const sheet = createHomebrewData(sheetStructure(m.structure), 'Mon JDR');
    expect(sheetUpdateFor(sheet, m)).toBeNull();
    const reorder = (v: unknown): unknown => (v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reorder(x)]))
      : Array.isArray(v) ? v.map(reorder) : v);
    expect(sheetUpdateFor(reorder(sheet), m)).toBeNull();
  });

  it('modèle renommé : la fiche prend le nouveau nom', () => {
    const m = model();
    const sheet = createHomebrewData(sheetStructure(m.structure), 'Ancien');
    expect(sheetUpdateFor(sheet, m)?.systemName).toBe('Mon JDR');
  });
});
