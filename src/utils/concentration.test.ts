import { describe, expect, it } from 'vitest';
import { concentrationDc, concentrationDcUncapped, concentrationMinRoll, concentrationOf, concentrationSuccessChance, withConcentration } from './concentration';

describe('jet de concentration D&D', () => {
  it('DD de 10 tant que la moitié des dégâts ne le dépasse pas', () => {
    expect(concentrationDc(0)).toBe(10);
    expect(concentrationDc(7)).toBe(10);
    expect(concentrationDc(21)).toBe(10);
  });

  it('DD égal à la moitié des dégâts, arrondie à l’inférieur', () => {
    expect(concentrationDc(22)).toBe(11);
    expect(concentrationDc(23)).toBe(11);
    expect(concentrationDc(45)).toBe(22);
  });

  it('plafond de 30 en 2024, aucun en 2014', () => {
    expect(concentrationDc(60)).toBe(30);
    expect(concentrationDc(61)).toBe(30);
    expect(concentrationDc(80)).toBe(30);
    expect(concentrationDcUncapped(80)).toBe(40);
  });

  it('ignore les valeurs invalides ou négatives', () => {
    expect(concentrationDc(-5)).toBe(10);
    expect(concentrationDc(Number.NaN)).toBe(10);
  });

  it('résultat minimal au d20 et chance de réussite', () => {
    expect(concentrationMinRoll(10, 3)).toBe(7);
    expect(concentrationSuccessChance(10, 3)).toBe(0.7);
    expect(concentrationSuccessChance(10, 12)).toBe(1);
    expect(concentrationSuccessChance(30, 2)).toBe(0);
  });

  it('avantage : meilleur de deux d20', () => {
    expect(concentrationSuccessChance(10, 0, true)).toBeCloseTo(1 - 0.45 ** 2);
    expect(concentrationSuccessChance(10, 12, true)).toBe(1);
    expect(concentrationSuccessChance(30, 2, true)).toBe(0);
  });

  it('réglages de la fiche : lecture tolérante et écriture sans perte', () => {
    expect(concentrationOf(null)).toEqual({ bonus: 0, advantage: false });
    expect(concentrationOf({})).toEqual({ bonus: 0, advantage: false });
    expect(concentrationOf({ concentration: { bonus: '2', advantage: true } })).toEqual({ bonus: 2, advantage: true });
    expect(withConcentration({ autre: 1 }, { bonus: 1, advantage: false })).toEqual({ autre: 1, concentration: { bonus: 1, advantage: false } });
    expect(withConcentration(null, { bonus: 0, advantage: true })).toEqual({ concentration: { bonus: 0, advantage: true } });
  });
});
