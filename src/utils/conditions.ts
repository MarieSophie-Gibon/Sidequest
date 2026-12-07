/** États d'un personnage (avantage, aveuglé…) : clés stockées dans la liste des états actifs. */
export interface ConditionDef { key: string; label: string; icon: string }

/** États D&D 5e (utilisés aussi par Pathfinder 1e). */
export const DND_CONDITIONS: ConditionDef[] = [
  { key: 'avantage', label: 'Avantage', icon: '🎯' },
  { key: 'desavantage', label: 'Désavantage', icon: '⬇️' },
  { key: 'inspi_bardique', label: 'Inspiration Bardique', icon: '🎶' },
  { key: 'aveugle', label: 'Aveuglé', icon: '🙈' },
  { key: 'charme', label: 'Charmé', icon: '💕' },
  { key: 'assourdi', label: 'Assourdi', icon: '🔇' },
  { key: 'effraye', label: 'Effrayé', icon: '😨' },
  { key: 'empoigne', label: 'Empoigné', icon: '🤜' },
  { key: 'incapable', label: 'Incapable', icon: '🚫' },
  { key: 'invisible', label: 'Invisible', icon: '👻' },
  { key: 'paralyse', label: 'Paralysé', icon: '⚡' },
  { key: 'petrifie', label: 'Pétrifié', icon: '🪨' },
  { key: 'empoisonne', label: 'Empoisonné', icon: '🤢' },
  { key: 'a_terre', label: 'À terre', icon: '🛌' },
  { key: 'entrave', label: 'Entravé', icon: '⛓️' },
  { key: 'etourdi', label: 'Étourdi', icon: '💫' },
  { key: 'inconscient', label: 'Inconscient', icon: '💀' },
  { key: 'epuise', label: 'Épuisé', icon: '😩' },
];

/** Homebrew : seulement les deux états génériques ; le joueur ajoute les autres en texte libre. */
export const HOMEBREW_CONDITIONS: ConditionDef[] = DND_CONDITIONS.filter(c => c.key === 'avantage' || c.key === 'desavantage');

const CUSTOM_PREFIX = 'custom:';
export const CUSTOM_CONDITION_MAX = 40;
const CUSTOM_ICON = '📝';

/** Clé d'un état libre saisi par le joueur, ou null si le texte est vide. */
export function customConditionKey(label: string): string | null {
  const clean = label.trim().replace(/\s+/g, ' ').slice(0, CUSTOM_CONDITION_MAX);
  return clean ? `${CUSTOM_PREFIX}${clean}` : null;
}

export function isCustomCondition(key: string): boolean {
  return key.startsWith(CUSTOM_PREFIX);
}

/** Libellé et icône d'un état actif (prédéfini ou libre) ; null pour une clé inconnue. */
export function conditionInfo(key: string): ConditionDef | null {
  if (isCustomCondition(key)) return { key, label: key.slice(CUSTOM_PREFIX.length), icon: CUSTOM_ICON };
  return DND_CONDITIONS.find(c => c.key === key) ?? null;
}
