import { describe, expect, it } from 'vitest';
import { cleanCustom, featureFromLegacyPower, numberValue, restoreTracked, stepTracked, textValue, trackedValue } from './featureFields';
import { featureFieldsOf, featureTypesOf, LEGACY_MASTERY_FIELD, LEGACY_RATING_FIELD, migrateLegacyPowers, presetStructure, sheetStructure } from './presets';
import type { HbFeatureField, HomebrewStructure } from './types';

const puissance: HbFeatureField = { id: 'p', name: 'Puissance', kind: 'value', min: 1, max: 10, tracked: true };
const rang: HbFeatureField = { id: 'r', name: 'Rang', kind: 'value', min: 0, max: 5 };
const bonus: HbFeatureField = { id: 'b', name: 'Bonus', kind: 'text' };

/** Ancien système avec bloc de capacités notées (comme avant la fusion). */
function legacy(): HomebrewStructure {
  const s = presetStructure('libre');
  return {
    ...s,
    featureTypes: [{ id: 'classe', name: 'Capacités de classe' }],
    sections: { ...s.sections, features: false, powers: true },
    powers: {
      title: 'Pouvoirs', kinds: ['Pouvoir', 'Gadget'], ratingLabel: 'Puissance', ratingMin: 1, ratingMax: 10,
      reserveDie: 'd6', relaunchLabel: 'Relance', backlashLabel: 'Contrecoup', masteryLabel: 'Utilisations maîtrisées', masteryBonus: '+1d8',
    },
  };
}

describe('champs de capacité', () => {
  it('nombre et valeur suivie bornés par le champ, texte tel quel', () => {
    expect(numberValue({ r: 9 }, rang)).toBe(5);
    expect(numberValue({}, rang)).toBe(0);
    expect(trackedValue({ p: { current: 12, max: 14 } }, puissance)).toEqual({ current: 10, max: 10 });
    expect(trackedValue({}, puissance)).toEqual({ current: 1, max: 1 });
    expect(textValue({ b: '+1d8' }, bonus)).toBe('+1d8');
  });

  it('− / + sur une valeur suivie sans sortir de [0, max], repos = retour au max', () => {
    let custom = { p: { current: 6, max: 6 } };
    custom = stepTracked(custom, puissance, -2) as typeof custom;
    expect(custom.p).toEqual({ current: 4, max: 6 });
    expect(stepTracked(custom, puissance, -10).p).toEqual({ current: 0, max: 6 });
    expect(restoreTracked(custom, [puissance, bonus])!.p).toEqual({ current: 6, max: 6 });
    expect(restoreTracked({ p: { current: 6, max: 6 } }, [puissance])).toBeNull();
  });

  it('formulaire : seulement les champs du système, textes vides retirés', () => {
    expect(cleanCustom({ p: 7, r: 2, b: '  ', autre: 'x' }, [puissance, rang, bonus])).toEqual({ p: { current: 7, max: 7 }, r: 2 });
  });
});

describe('fusion de l’ancien bloc de capacités notées', () => {
  it('ses types deviennent des types de capacité, sa valeur et ses maîtrises des champs', () => {
    const s = migrateLegacyPowers(legacy());
    expect(s.sections.features).toBe(true);
    expect(s.sections.powers).toBeUndefined();
    expect(s.powers).toBeUndefined();
    expect(featureTypesOf(s).map(ty => ty.name)).toEqual(['Capacités de classe', 'Pouvoir', 'Gadget']);
    expect(featureFieldsOf(s)).toEqual([
      { id: LEGACY_RATING_FIELD, name: 'Puissance', kind: 'value', min: 1, max: 10, tracked: true },
      { id: LEGACY_MASTERY_FIELD, name: 'Utilisations maîtrisées', kind: 'text' },
    ]);
  });

  it('même résultat à chaque appel et sur la fiche (pas de resynchronisation sans fin)', () => {
    const once = migrateLegacyPowers(legacy());
    expect(migrateLegacyPowers(once)).toEqual(once);
    expect(sheetStructure(legacy()).featureFields).toEqual(once.featureFields);
  });

  it('un système sans ce bloc ne change pas', () => {
    const s = presetStructure('dnd5e');
    expect(migrateLegacyPowers(s)).toBe(s);
  });

  it('une capacité notée devient une capacité avec sa valeur suivie et ses maîtrises', () => {
    const row = featureFromLegacyPower(sheetStructure(legacy()), 'c1', {
      id: 'x', name: 'Télékinésie', kind: 'Gadget', rating: 6, current: 4, reserve: 2, description: 'Déplace les objets', masteries: ['Lancer', ' '],
    });
    expect(row).toMatchObject({
      character_id: 'c1', name: 'Télékinésie', category: 'passive', description: 'Déplace les objets',
      custom: { [LEGACY_RATING_FIELD]: { current: 4, max: 6 }, [LEGACY_MASTERY_FIELD]: 'Lancer' },
    });
    expect(featureTypesOf(sheetStructure(legacy())).find(ty => ty.id === row.type)?.name).toBe('Gadget');
  });
});
