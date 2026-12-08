/** D&D 5e (2014 et 2024) : jet de sauvegarde de Constitution pour maintenir la concentration après des dégâts. */

/** DD minimal, quels que soient les dégâts. */
export const CONCENTRATION_MIN_DC = 10;
/** Plafond du DD, introduit par les règles 2024 (pas de plafond en 2014). */
export const CONCENTRATION_MAX_DC = 30;

/** DD sans plafond (règles 2014) : 10 ou la moitié des dégâts arrondie à l'inférieur, le plus élevé des deux. */
export function concentrationDcUncapped(damage: number): number {
  const dmg = Number.isFinite(damage) ? Math.max(0, Math.floor(damage)) : 0;
  return Math.max(CONCENTRATION_MIN_DC, Math.floor(dmg / 2));
}

/** DD du jet de concentration (règles 2024) : comme en 2014, plafonné à 30. */
export function concentrationDc(damage: number): number {
  return Math.min(CONCENTRATION_MAX_DC, concentrationDcUncapped(damage));
}

/**
 * Résultat minimal du d20 pour réussir, avec le bonus de sauvegarde donné.
 * En 5e, un 1 ou un 20 naturel n'a pas d'effet automatique sur un jet de sauvegarde :
 * le résultat peut donc sortir de 1–20 (≤ 1 : toujours réussi, > 20 : impossible).
 */
export function concentrationMinRoll(dc: number, saveBonus: number): number {
  return dc - saveBonus;
}

/** Chance de réussite (0 à 1) sur un d20 ; avec avantage, on garde le meilleur de deux d20. */
export function concentrationSuccessChance(dc: number, saveBonus: number, advantage = false): number {
  const need = concentrationMinRoll(dc, saveBonus);
  const p = Math.min(20, Math.max(0, 21 - need)) / 20;
  return advantage ? 1 - (1 - p) ** 2 : p;
}

/** Réglages de concentration d'une fiche D&D 5e, rangés dans characters.system_data. */
export interface DndConcentration {
  /** Bonus ajouté au JS de Constitution pour la concentration (objet magique, capacité…). */
  bonus: number;
  /** Avantage aux JS de concentration (ex. don Mage de guerre). */
  advantage: boolean;
}

/** Relit les réglages de concentration d'un system_data D&D (absents = aucun bonus). */
export function concentrationOf(systemData: unknown): DndConcentration {
  const c = (systemData as { concentration?: Partial<DndConcentration> } | null)?.concentration;
  const bonus = Number(c?.bonus);
  return { bonus: Number.isFinite(bonus) ? Math.trunc(bonus) : 0, advantage: c?.advantage === true };
}

/** Renvoie un system_data D&D avec ces réglages, sans toucher au reste. */
export function withConcentration(systemData: unknown, concentration: DndConcentration): Record<string, unknown> {
  const base = systemData && typeof systemData === 'object' && !Array.isArray(systemData) ? systemData as Record<string, unknown> : {};
  return { ...base, concentration };
}
