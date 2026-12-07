import { describe, expect, it } from 'vitest';
import { conditionInfo, customConditionKey, HOMEBREW_CONDITIONS, isCustomCondition } from './conditions';

describe('états', () => {
  it('homebrew : seulement Avantage et Désavantage', () => {
    expect(HOMEBREW_CONDITIONS.map(c => c.label)).toEqual(['Avantage', 'Désavantage']);
  });

  it('état libre : texte nettoyé, vide refusé', () => {
    expect(customConditionKey('  Brûlé   au 2e degré ')).toBe('custom:Brûlé au 2e degré');
    expect(customConditionKey('   ')).toBeNull();
    expect(customConditionKey('x'.repeat(60))!.length).toBe('custom:'.length + 40);
  });

  it('libellé d’un état prédéfini, libre ou inconnu', () => {
    expect(conditionInfo('aveugle')?.label).toBe('Aveuglé');
    expect(conditionInfo('custom:Brûlé')).toMatchObject({ label: 'Brûlé', icon: '📝' });
    expect(isCustomCondition('custom:Brûlé')).toBe(true);
    expect(conditionInfo('inconnu')).toBeNull();
  });
});
