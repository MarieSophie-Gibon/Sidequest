import type { HbFeatureField, HbFeatureFieldValue } from './types';
import { LEGACY_MASTERY_FIELD, LEGACY_RATING_FIELD, legacyPowerType } from './presets';
import type { HbPower } from './sheet';
import type { HomebrewStructure } from './types';

/** Valeurs des champs de capacité d'une capacité (colonne features.custom). */
export type FeatureCustom = Record<string, HbFeatureFieldValue>;

const clamp = (n: number, min = -Infinity, max = Infinity) => Math.min(max, Math.max(min, Math.trunc(n)));
const toNumber = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Point de départ d'un champ « valeur » : son minimum, ou 0. */
export function fieldStart(field: HbFeatureField): number {
  return clamp(Math.max(0, field.min ?? 0), field.min, field.max);
}

/** Valeur d'un champ texte (texte vide si absente). */
export function textValue(custom: FeatureCustom | null | undefined, field: HbFeatureField): string {
  const v = custom?.[field.id];
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
}

/** Valeur d'un champ nombre non suivi, bornée. */
export function numberValue(custom: FeatureCustom | null | undefined, field: HbFeatureField): number {
  const v = custom?.[field.id];
  const raw = typeof v === 'object' && v ? v.max : toNumber(v, fieldStart(field));
  return clamp(raw, field.min, field.max);
}

/** Valeur suivie (actuel / max) : le max est borné par le champ, l'actuel par 0 et le max. */
export function trackedValue(custom: FeatureCustom | null | undefined, field: HbFeatureField): { current: number; max: number } {
  const v = custom?.[field.id];
  const max = clamp(typeof v === 'object' && v ? toNumber(v.max, fieldStart(field)) : toNumber(v, fieldStart(field)), field.min, field.max);
  const current = typeof v === 'object' && v ? clamp(toNumber(v.current, max), 0, max) : max;
  return { current, max };
}

/** Change la valeur d'un champ, rangée selon son type (texte, nombre, ou valeur suivie). */
export function setFieldValue(custom: FeatureCustom | null | undefined, field: HbFeatureField, value: HbFeatureFieldValue): FeatureCustom {
  return { ...(custom ?? {}), [field.id]: value };
}

/** Nouvelle valeur actuelle d'un champ suivi (− / + sur la fiche), sans sortir de [0, max]. */
export function stepTracked(custom: FeatureCustom | null | undefined, field: HbFeatureField, delta: number): FeatureCustom {
  const { current, max } = trackedValue(custom, field);
  return setFieldValue(custom, field, { current: clamp(current + delta, 0, max), max });
}

/** Repos automatique : chaque valeur suivie revient à son maximum ; null si rien ne change. */
export function restoreTracked(custom: FeatureCustom | null | undefined, fields: HbFeatureField[]): FeatureCustom | null {
  let changed = false;
  let next: FeatureCustom = { ...(custom ?? {}) };
  for (const f of fields) {
    if (f.kind !== 'value' || !f.tracked) continue;
    const { current, max } = trackedValue(next, f);
    if (current !== max) { changed = true; next = setFieldValue(next, f, { current: max, max }); }
  }
  return changed ? next : null;
}

/** Garde seulement les champs du système, rangés selon leur type (valeurs du formulaire d'une capacité). */
export function cleanCustom(custom: FeatureCustom | null | undefined, fields: HbFeatureField[]): FeatureCustom {
  const out: FeatureCustom = {};
  for (const f of fields) {
    if (f.kind === 'text') {
      const text = textValue(custom, f).trim();
      if (text) out[f.id] = text;
    } else if (f.tracked) {
      out[f.id] = trackedValue(custom, f);
    } else {
      out[f.id] = numberValue(custom, f);
    }
  }
  return out;
}

/** Ligne de la table features issue d'une ancienne capacité notée (conversion des fiches). */
export function featureFromLegacyPower(structure: HomebrewStructure, characterId: string, power: HbPower) {
  const masteries = (power.masteries ?? []).map(m => m.trim()).filter(Boolean);
  const rating = Math.max(0, Math.trunc(power.rating ?? 0));
  return {
    character_id: characterId,
    name: power.name?.trim() || 'Sans nom',
    type: legacyPowerType(structure, power.kind ?? ''),
    category: 'passive' as const,
    current: 0,
    max: 0,
    recharge: 'PERMANENT' as const,
    description: power.description ?? '',
    resource_id: null,
    resource_cost: 0,
    custom: {
      [LEGACY_RATING_FIELD]: { current: Math.min(rating, Math.max(0, Math.trunc(power.current ?? rating))), max: rating },
      ...(masteries.length > 0 && { [LEGACY_MASTERY_FIELD]: masteries.join(', ') }),
    } as FeatureCustom,
  };
}
