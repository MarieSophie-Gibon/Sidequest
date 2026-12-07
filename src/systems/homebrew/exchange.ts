import type { GameSystemRecord, HomebrewBase, HomebrewStructure } from './types';
import { BIO_COLUMNS, HOME_BLOCK_KEYS, migrateLegacyPowers } from './presets';

/**
 * Import / export d'un système homebrew en fichier JSON (format décrit dans docs/format-systeme-json.md).
 * Le fichier ne contient que la structure de la fiche : ni personnages, ni jeton de partage.
 */

export const SYSTEM_FILE_FORMAT = 'sidequest-game-system';
export const SYSTEM_FILE_VERSION = 1;

export interface SystemFile {
  format: typeof SYSTEM_FILE_FORMAT;
  version: typeof SYSTEM_FILE_VERSION;
  name: string;
  description: string | null;
  base: HomebrewBase;
  structure: HomebrewStructure;
}

export type ImportedSystem = Pick<SystemFile, 'name' | 'description' | 'base' | 'structure'>;
export type ParseResult = { ok: true; system: ImportedSystem } | { ok: false; error: string };

const BASES: HomebrewBase[] = ['dnd5e', 'pf1e', 'libre'];
const NAME_MAX = 80;
const DESCRIPTION_MAX = 2000;

/** Contenu du fichier exporté pour un système. */
export function exportSystem(system: Pick<GameSystemRecord, 'name' | 'description' | 'base' | 'structure'>): SystemFile {
  return {
    format: SYSTEM_FILE_FORMAT,
    version: SYSTEM_FILE_VERSION,
    name: system.name,
    description: system.description,
    base: system.base,
    structure: system.structure,
  };
}

/** Nom de fichier proposé au téléchargement : « mon-jdr.sidequest.json ». */
export function systemFileName(name: string): string {
  const slug = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'systeme'}.sidequest.json`;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Liste d'éléments { id, name, … } : ids non vides et uniques, noms en texte. */
function checkList(structure: Record<string, unknown>, key: string, required: boolean): string | null {
  const list = structure[key];
  if (list === undefined) return required ? `« structure.${key} » est manquant.` : null;
  if (!Array.isArray(list)) return `« structure.${key} » doit être une liste.`;
  const ids = new Set<string>();
  for (const [i, item] of list.entries()) {
    if (!isObject(item) || typeof item.id !== 'string' || !item.id.trim()) return `« structure.${key}[${i}] » doit avoir un « id » (texte non vide).`;
    if (typeof item.name !== 'string') return `« structure.${key}[${i}] » doit avoir un « name » (texte).`;
    if (ids.has(item.id)) return `« structure.${key} » contient deux fois l'id « ${item.id} ».`;
    ids.add(item.id);
  }
  return null;
}

/** Lit un fichier de système et vérifie sa forme. Les liens cassés (caractéristique inconnue…) sont retirés. */
export function parseSystemFile(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Le fichier n’est pas un JSON valide.' };
  }
  if (!isObject(raw)) return { ok: false, error: 'Le fichier doit contenir un objet JSON.' };
  if (raw.format !== SYSTEM_FILE_FORMAT) return { ok: false, error: `« format » doit valoir « ${SYSTEM_FILE_FORMAT} ».` };
  if (raw.version !== SYSTEM_FILE_VERSION) return { ok: false, error: `Version de fichier non prise en charge (attendu : ${SYSTEM_FILE_VERSION}).` };

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) return { ok: false, error: '« name » est obligatoire.' };
  if (name.length > NAME_MAX) return { ok: false, error: `« name » dépasse ${NAME_MAX} caractères.` };
  const description = typeof raw.description === 'string' && raw.description.trim() ? raw.description.trim() : null;
  if (description && description.length > DESCRIPTION_MAX) return { ok: false, error: `« description » dépasse ${DESCRIPTION_MAX} caractères.` };
  const base: HomebrewBase = BASES.includes(raw.base as HomebrewBase) ? raw.base as HomebrewBase : 'libre';

  const s = raw.structure;
  if (!isObject(s)) return { ok: false, error: '« structure » est manquante.' };
  if (s.version !== 1) return { ok: false, error: '« structure.version » doit valoir 1.' };
  if (!isObject(s.identity)) return { ok: false, error: '« structure.identity » est manquante.' };
  if (!isObject(s.sections)) return { ok: false, error: '« structure.sections » est manquante.' };
  for (const key of ['stats', 'skills', 'saves', 'gauges', 'combat', 'specials', 'currencies']) {
    const err = checkList(s, key, true);
    if (err) return { ok: false, error: err };
  }
  for (const key of ['featureTypes', 'resources', 'rests', 'itemCategories', 'helpArticles', 'biographyFields']) {
    const err = checkList(s, key, false);
    if (err) return { ok: false, error: err };
  }

  // Valeurs par défaut des champs simples, puis liens vers des caractéristiques / compétences existantes.
  const structure = structuredClone(s) as unknown as HomebrewStructure;
  structure.proficiency = !!structure.proficiency;
  structure.spellSlots = !!structure.spellSlots;
  structure.attacks = isObject(s.attacks)
    ? { enabled: !!structure.attacks.enabled, types: Array.isArray(structure.attacks.types) ? structure.attacks.types : [], baseBonusId: structure.attacks.baseBonusId ?? null }
    : { enabled: false, types: [], baseBonusId: null };
  structure.identity = { ...structure.identity, race: structure.identity.race ?? '', class: structure.identity.class ?? '', showLevel: structure.identity.showLevel ?? true };

  const statIds = new Set(structure.stats.map(st => st.id));
  const skillIds = new Set(structure.skills.map(sk => sk.id));
  const linkStat = <T extends { statId?: string | null }>(item: T): T => ({ ...item, statId: item.statId && statIds.has(item.statId) ? item.statId : null });
  structure.stats = structure.stats.map(st => ({ ...st, short: st.short ?? '', showMod: st.showMod ?? true }));
  structure.skills = structure.skills.map(linkStat);
  structure.combat = structure.combat.map(c => {
    const { id, name, statId } = linkStat(c);
    return { id, name, statId };
  });
  if (isObject(s.homeBlocks)) {
    const blocks = s.homeBlocks;
    structure.homeBlocks = Object.fromEntries(HOME_BLOCK_KEYS.filter(k => typeof blocks[k] === 'boolean').map(k => [k, blocks[k] as boolean]));
  } else {
    delete structure.homeBlocks;
  }
  if (s.currencyMode !== 'simple' && s.currencyMode !== 'coins') delete structure.currencyMode;
  if (typeof s.currencyName !== 'string' || !s.currencyName.trim()) delete structure.currencyName;
  structure.saves = structure.saves.map(sv => (sv.skillId === undefined
    ? linkStat(sv)
    : { ...linkStat(sv), skillId: sv.skillId && skillIds.has(sv.skillId) ? sv.skillId : null }));
  structure.gauges = structure.gauges.map(g => ({ ...g, defaultMax: Number.isFinite(g.defaultMax) ? g.defaultMax : 10 }));
  structure.specials = structure.specials.map(sp => {
    const { description, ...rest } = sp;
    const clean = { ...rest, kind: sp.kind ?? 'custom', type: sp.type === 'checkbox' ? 'checkbox' as const : 'number' as const };
    return typeof description === 'string' && description.trim() ? { ...clean, description } : clean;
  });
  if (structure.biographyFields) {
    // Un champ relié à une colonne inconnue devient un champ libre ; une colonne ne sert qu'une fois.
    const used = new Set<string>();
    structure.biographyFields = structure.biographyFields.map(f => {
      const column = f.column && BIO_COLUMNS.includes(f.column) && !used.has(f.column) ? f.column : undefined;
      if (column) used.add(column);
      return column ? { id: f.id, name: f.name, column } : { id: f.id, name: f.name };
    });
  }
  if (structure.featureTypes) {
    // Calcul : termes vers une caractéristique, une valeur de combat ou une compétence existante, facteur numérique.
    const refs = new Set([...structure.stats.map(st => st.id), ...structure.combat.map(c => c.id), ...structure.skills.map(sk => sk.id)]);
    const resourceIds = new Set((structure.resources ?? []).map(r => r.id));
    structure.featureTypes = structure.featureTypes.map(ty => {
      const terms = (Array.isArray(ty.terms) ? ty.terms : [])
        .filter(tm => isObject(tm) && typeof tm.ref === 'string' && refs.has(tm.ref))
        .map(tm => ({ ref: tm.ref, factor: typeof tm.factor === 'number' && Number.isFinite(tm.factor) ? tm.factor : 1 }));
      return {
        id: ty.id, name: ty.name,
        ...(typeof ty.description === 'string' && ty.description.trim() && { description: ty.description }),
        ...(terms.length > 0 && { terms }),
        ...(typeof ty.bonus === 'string' && ty.bonus.trim() && { bonus: ty.bonus.trim() }),
        ...(typeof ty.resourceId === 'string' && resourceIds.has(ty.resourceId) && { resourceId: ty.resourceId }),
      };
    });
  }
  if (structure.helpArticles) {
    structure.helpArticles = structure.helpArticles.map(a => ({ id: a.id, name: a.name, body: typeof a.body === 'string' ? a.body : '' }));
  }
  const sec = structure.sections;
  structure.sections = {
    ...sec,
    features: !!sec.features, spells: !!sec.spells, inventory: !!sec.inventory,
    familiars: !!sec.familiars, biography: !!sec.biography, notes: !!sec.notes,
  };

  // Ancien bloc de capacités notées : converti en capacités (types et champs).
  return { ok: true, system: { name, description, base, structure: migrateLegacyPowers(structure) } };
}
