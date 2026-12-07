import type { HbCombatValue, HbPowersConfig, HbSave, HbSkill, HomebrewStructure } from './types';

/**
 * Fiche homebrew (characters.system_data) : copie figée de la structure du modèle
 * + valeurs saisies par le joueur. Seuls calculs : modificateur de caractéristique,
 * valeur reliée à une caractéristique, bonus de maîtrise sur un élément coché.
 */

/**
 * bonus : valeur ou bonus saisi par le joueur (pour une compétence, c'est sa valeur propre).
 * rank : ancien rang de compétence, ajouté au bonus à la lecture (voir normalizeHomebrewData).
 * current / max : valeur suivie d'une sauvegarde affichée en compteur ou en cases.
 */
export interface HbRollValue { bonus: number; prof: boolean; rank?: number; current?: number; max?: number }
export interface HbGaugeValue { current: number; max: number }

export interface HomebrewValues {
  stats: Record<string, number>;
  skills: Record<string, HbRollValue>;
  saves: Record<string, HbRollValue>;
  /** Base saisie par le joueur ; le modificateur de la caractéristique reliée s'y ajoute. */
  combat: Record<string, number>;
  specials: Record<string, number | boolean>;
  gauges: Record<string, HbGaugeValue>;
  currencies: Record<string, number>;
  /** Champs d'identité ajoutés par le MJ (texte libre). */
  identity: Record<string, string>;
  /** Modificateurs saisis par le joueur (règle « libre »). */
  statMods: Record<string, number>;
  /** Sorts préparés (gestion « sorts préparés ») : un même sort peut être préparé plusieurs fois. */
  prepared?: HbPreparedSpell[];
  /** Capacités notées du personnage (bloc « powers »). */
  powers?: HbPower[];
  /** Champs libres de l'onglet Personnage (les champs prédéfinis sont dans character_biography). */
  bio?: Record<string, string>;
}

export interface HbPreparedSpell { id: string; spellId: string; cast: boolean }

/**
 * Capacité notée du joueur : valeur maximale, valeur actuelle (baisse à chaque relance),
 * dés restants dans la réserve, utilisations maîtrisées.
 */
export interface HbPower {
  id: string;
  name: string;
  kind: string;
  /** Valeur maximale. */
  rating: number;
  /** Valeur actuelle (au plus `rating`). */
  current: number;
  /** Dés restants dans la réserve (au plus `current`). */
  reserve: number;
  description: string;
  masteries: string[];
}

export interface HomebrewData {
  version: 1;
  /** Nom du système (badge des cartes de personnage, lisible même par un MJ qui n'a pas le système). */
  systemName?: string;
  structure: HomebrewStructure;
  values: HomebrewValues;
}

export type HbBreakdown = { total: number; parts: [label: string, value: number][] };

export function statMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Valeur de départ d'une caractéristique : 10 (D&D, libre) ou 0 (règle « score »). */
export function defaultStatValue(structure: HomebrewStructure): number {
  return structure.modifierRule === 'score' ? 0 : 10;
}

/** Nouvelle fiche vide à partir du modèle (caractéristiques à leur valeur de départ, jauges pleines). */
export function createHomebrewData(structure: HomebrewStructure, systemName?: string): HomebrewData {
  return {
    version: 1,
    ...(systemName && { systemName }),
    structure: structuredClone(structure),
    values: {
      stats: Object.fromEntries(structure.stats.map(s => [s.id, defaultStatValue(structure)])),
      skills: {},
      saves: {},
      combat: {},
      specials: Object.fromEntries(structure.specials.map(sp => [sp.id, sp.type === 'checkbox' ? false : 0])),
      gauges: Object.fromEntries(structure.gauges.map(g => [g.id, { current: g.defaultMax, max: g.defaultMax }])),
      currencies: {},
      identity: {},
      statMods: {},
    },
  };
}

/**
 * Applique une nouvelle structure (modèle modifié) à une fiche existante. Les valeurs du joueur sont
 * gardées, même celles d'éléments retirés (elles reviennent si l'élément est remis) ; une jauge ajoutée
 * démarre pleine. `structure` doit déjà être la structure de fiche (sheetStructure du modèle).
 */
export function applyStructure(raw: unknown, structure: HomebrewStructure, systemName?: string): HomebrewData | null {
  const data = normalizeHomebrewData(raw);
  if (!data) return null;
  const gauges = { ...data.values.gauges };
  for (const g of structure.gauges) gauges[g.id] ??= { current: g.defaultMax, max: g.defaultMax };
  return {
    ...data,
    ...(systemName && { systemName }),
    structure: structuredClone(structure),
    values: { ...data.values, gauges },
  };
}

/** Relit system_data et complète les valeurs manquantes (fiche ancienne ou partielle). */
export function normalizeHomebrewData(raw: unknown): HomebrewData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<HomebrewData>;
  if (!r.structure) return null;
  const v = (r.values ?? {}) as Partial<HomebrewValues>;
  return {
    version: 1,
    ...(typeof r.systemName === 'string' && r.systemName && { systemName: r.systemName }),
    structure: r.structure,
    values: {
      stats: { ...(v.stats ?? {}) },
      skills: foldSkillRanks(v.skills ?? {}),
      saves: { ...(v.saves ?? {}) },
      combat: { ...(v.combat ?? {}) },
      specials: { ...(v.specials ?? {}) },
      gauges: { ...(v.gauges ?? {}) },
      currencies: { ...(v.currencies ?? {}) },
      identity: { ...(v.identity ?? {}) },
      statMods: { ...(v.statMods ?? {}) },
      ...(v.prepared && { prepared: [...v.prepared] }),
      ...(v.powers && { powers: [...v.powers] }),
      ...(v.bio && { bio: { ...v.bio } }),
    },
  };
}

/**
 * Modificateur d'une caractéristique selon la règle du modèle :
 * D&D par défaut, saisi par le joueur (libre) ou la valeur elle-même (score).
 */
export function statModifier(data: HomebrewData, statId: string): number {
  if (data.structure.modifierRule === 'libre') return data.values.statMods[statId] ?? 0;
  if (data.structure.modifierRule === 'score') return statValue(data, statId);
  return statMod(statValue(data, statId));
}

export function statValue(data: HomebrewData, statId: string): number {
  return data.values.stats[statId] ?? defaultStatValue(data.structure);
}

function statPart(data: HomebrewData, statId: string | null): [string, number] | null {
  if (!statId) return null;
  const stat = data.structure.stats.find(s => s.id === statId);
  if (!stat) return null;
  return [stat.short || stat.name, statModifier(data, statId)];
}

/** Valeur du « Bonus de maîtrise » du système (0 s'il n'existe pas). */
export function proficiencyBonus(data: HomebrewData): number {
  const special = data.structure.specials.find(sp => sp.kind === 'proficiency');
  const value = special ? data.values.specials[special.id] : 0;
  return typeof value === 'number' ? value : 0;
}

/**
 * Les rangs de compétence (ancien réglage « compétences notées ») ont été retirés :
 * un rang déjà saisi s'ajoute au bonus, pour que le total de la fiche ne change pas.
 */
function foldSkillRanks(skills: Record<string, HbRollValue>): Record<string, HbRollValue> {
  const out: Record<string, HbRollValue> = {};
  for (const [id, value] of Object.entries(skills)) {
    if (value.rank === undefined) { out[id] = { ...value }; continue; }
    const { rank, ...rest } = value;
    out[id] = { ...rest, bonus: (rest.bonus ?? 0) + (rank || 0) };
  }
  return out;
}

/** Valeur propre d'une compétence (le bonus saisi par le joueur). */
export function skillBonus(data: HomebrewData, skillId: string): number {
  return data.values.skills[skillId]?.bonus ?? 0;
}

/**
 * Total d'une compétence ou d'une sauvegarde : mod. de caractéristique + maîtrise cochée + bonus ;
 * une sauvegarde reliée à une compétence ajoute aussi le bonus de cette compétence.
 */
export function rollTotal(data: HomebrewData, item: HbSkill | HbSave, kind: 'skills' | 'saves'): HbBreakdown {
  const value = data.values[kind][item.id] ?? { bonus: 0, prof: false };
  const parts: [string, number][] = [];
  const stat = statPart(data, item.statId);
  if (stat) parts.push(stat);
  if (kind === 'saves') {
    const skill = data.structure.skills.find(sk => sk.id === (item as HbSave).skillId);
    if (skill) parts.push([skill.name, skillBonus(data, skill.id)]);
  }
  if (data.structure.proficiency && value.prof) parts.push(['Maîtrise', proficiencyBonus(data)]);
  if (value.bonus) parts.push([kind === 'skills' ? 'Bonus' : 'Divers', value.bonus]);
  return { total: parts.reduce((s, [, n]) => s + n, 0), parts };
}

/** Maximum de départ d'une sauvegarde suivie, si le MJ n'en donne pas. */
export const DEFAULT_SAVE_MAX = 3;

/**
 * Sauvegarde reliée à une caractéristique ou à une compétence : son maximum est le total
 * calculé du jet. Sinon, maximum fixé par le MJ (defaultMax) puis modifiable par le joueur.
 */
export function saveIsComputed(structure: HomebrewStructure, save: HbSave): boolean {
  const statLinked = !!save.statId && structure.stats.some(st => st.id === save.statId);
  const skillLinked = !!save.skillId && structure.skills.some(sk => sk.id === save.skillId);
  return statLinked || skillLinked;
}

/** Valeur suivie d'une sauvegarde (compteur / cases) : pleine au départ ; maximum calculé ou choisi. */
export function saveTrack(data: HomebrewData, save: HbSave): { current: number; max: number } {
  const v = data.values.saves[save.id];
  const max = saveIsComputed(data.structure, save)
    ? Math.max(0, rollTotal(data, save, 'saves').total)
    : Math.max(0, v?.max ?? save.defaultMax ?? DEFAULT_SAVE_MAX);
  return { max, current: Math.max(0, Math.min(max, v?.current ?? max)) };
}

/** Met à jour la valeur suivie d'une sauvegarde (le maximum ne se change que s'il n'est pas calculé). */
export function setSaveTrack(data: HomebrewData, save: HbSave, next: { current?: number; max?: number }): HomebrewData {
  const prev = data.values.saves[save.id] ?? { bonus: 0, prof: false };
  const track = saveTrack(data, save);
  const computed = saveIsComputed(data.structure, save);
  const max = computed ? track.max : Math.max(0, next.max ?? track.max);
  const current = Math.max(0, Math.min(max, next.current ?? track.current));
  return setValue(data, 'saves', save.id, computed ? { ...prev, current } : { ...prev, current, max });
}

/** Valeur de défense ou de combat : base saisie + mod. de la caractéristique reliée. */
export function combatTotal(data: HomebrewData, item: HbCombatValue): HbBreakdown {
  const base = data.values.combat[item.id] ?? 0;
  const parts: [string, number][] = [['Base', base]];
  const stat = statPart(data, item.statId);
  if (stat) parts.push(stat);
  return { total: parts.reduce((s, [, n]) => s + n, 0), parts };
}

/** Met à jour une valeur sans muter l'objet d'origine. */
/** Texte d'un champ libre de l'onglet Personnage. */
export function setBioText(data: HomebrewData, fieldId: string, text: string): HomebrewData {
  return { ...data, values: { ...data.values, bio: { ...(data.values.bio ?? {}), [fieldId]: text } } };
}

export function setValue<K extends Exclude<keyof HomebrewValues, 'prepared' | 'powers' | 'bio'>>(
  data: HomebrewData, kind: K, id: string, value: HomebrewValues[K][string],
): HomebrewData {
  return { ...data, values: { ...data.values, [kind]: { ...data.values[kind], [id]: value } } };
}

/**
 * Jauge en cases : toucher la case n° `index` (0 = première) met la valeur à index + 1 ;
 * toucher la dernière case cochée la décoche.
 */
export function boxValue(current: number, index: number): number {
  return index === current - 1 ? index : index + 1;
}

export function signed(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

// ── Capacités notées (bloc « powers ») ────────────────────────────────────────────────────────────────

/** Réglages par défaut du bloc de capacités notées : neutres, tout est renommable par le MJ. */
export const DEFAULT_POWERS_CONFIG: HbPowersConfig = {
  title: 'Capacités spéciales',
  kinds: [],
  ratingLabel: 'Niveau',
  ratingMin: 1,
  ratingMax: 10,
  reserveDie: 'd6',
  relaunchLabel: '',
  backlashLabel: '',
  masteryLabel: '',
  masteryBonus: '',
};

export function powersConfigOf(structure: HomebrewStructure): HbPowersConfig {
  return { ...DEFAULT_POWERS_CONFIG, ...(structure.powers ?? {}) };
}

export function powersOf(data: HomebrewData): HbPower[] {
  return data.values.powers ?? [];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

/** Remplace la liste des capacités notées (valeurs et réserve ramenées dans leurs bornes). */
export function setPowers(data: HomebrewData, powers: HbPower[]): HomebrewData {
  const cfg = powersConfigOf(data.structure);
  const fixed = powers.map(p => {
    const rating = clamp(p.rating, cfg.ratingMin, cfg.ratingMax);
    // Valeur actuelle absente (ancienne donnée) : égale au maximum.
    const current = clamp(p.current ?? rating, 0, rating);
    return { ...p, rating, current, reserve: clamp(p.reserve, 0, current) };
  });
  return { ...data, values: { ...data.values, powers: fixed } };
}

/** Nouvelle capacité notée : valeur minimale, réserve pleine. */
export function newPower(data: HomebrewData, id: string): HbPower {
  const cfg = powersConfigOf(data.structure);
  const r = cfg.ratingMin;
  return { id, name: '', kind: cfg.kinds[0] ?? '', rating: r, current: r, reserve: r, description: '', masteries: [] };
}

function updatePower(data: HomebrewData, powerId: string, change: (p: HbPower) => HbPower): HomebrewData {
  return setPowers(data, powersOf(data).map(p => (p.id === powerId ? change(p) : p)));
}

/** Retire `dice` dés de la réserve (négatif = en rend), sans sortir de [0, valeur actuelle]. */
export function spendReserve(data: HomebrewData, powerId: string, dice: number): HomebrewData {
  return updatePower(data, powerId, p => ({ ...p, reserve: p.reserve - dice }));
}

/** Relance : valeur actuelle −1 (jamais sous 0) et réserve reconstituée à cette nouvelle valeur. */
export function relaunchPower(data: HomebrewData, powerId: string): HomebrewData {
  return updatePower(data, powerId, p => {
    const current = Math.max(0, p.current - 1);
    return { ...p, current, reserve: current };
  });
}

/** Dés gagnés par le MJ pour cette capacité : écart entre valeur maximale et actuelle. */
export function backlashDice(power: HbPower): number {
  return Math.max(0, power.rating - power.current);
}

/** Récupération complète d'une capacité (ou de toutes) : valeur actuelle au maximum, réserve pleine. */
export function recoverPowers(data: HomebrewData, powerId?: string): HomebrewData {
  return setPowers(data, powersOf(data).map(p => (!powerId || p.id === powerId ? { ...p, current: p.rating, reserve: p.rating } : p)));
}
