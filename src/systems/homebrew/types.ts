/**
 * Systèmes homebrew : structure d'une fiche définie par le MJ (voir docs/conception-homebrew.md).
 * Les identifiants (`id`) ne changent jamais, même si l'élément est renommé.
 */

import type { AvatarFrame } from '../../utils/avatarFrame';

export type HomebrewBase = 'dnd5e' | 'pf1e' | 'libre';

export interface HbStat { id: string; name: string; short: string; showMod: boolean }
/** Champ d'identité ajouté par le MJ (Divinité, Âge, Faction…), rempli en texte libre par le joueur. */
export interface HbIdentityField {
  id: string;
  name: string;
  /** Champ stocké dans la colonne du personnage (race, classe) plutôt qu'en texte libre. */
  column?: 'race' | 'class';
}

/** Champs de la biographie stockés dans la table character_biography (les autres sont libres). */
export type HbBioColumn = 'backstory' | 'traits_principaux' | 'defauts' | 'description_physique' | 'alignement' | 'ideaux' | 'liens';

/** Champ de l'onglet Personnage : prédéfini (`column`) ou libre (texte gardé dans la fiche). */
export interface HbBioField {
  id: string;
  name: string;
  column?: HbBioColumn;
}
/**
 * Calcul du modificateur : D&D (10 = 0, 12 = +1…), libre (saisi par le joueur)
 * ou score (la valeur s'ajoute telle quelle, ex. caractéristique de 0 à 6).
 */
export type HbModifierRule = 'dnd' | 'libre' | 'score';
export interface HbSkill { id: string; name: string; statId: string | null }
/** Affichage d'une jauge : compteur « actuel/max » avec − et +, ou cases à cocher (une par point). */
export type HbGaugeDisplay = 'counter' | 'boxes';
/** Affichage d'une sauvegarde : jet calculé (par défaut) ou valeur suivie « actuel/max » (compteur ou cases). */
export type HbSaveDisplay = 'roll' | HbGaugeDisplay;
/**
 * skillId : compétence dont le rang s'ajoute au jet (si les compétences ont un rang).
 * display / defaultMax : sauvegarde suivie comme une jauge (maximum de départ, modifiable par le joueur).
 */
export interface HbSave {
  id: string;
  name: string;
  statId: string | null;
  skillId?: string | null;
  display?: HbSaveDisplay;
  defaultMax?: number;
}
/** Emplacement d'une jauge sur la fiche : en-tête (par défaut) ou accueil, sous l'en-tête. */
export type HbGaugePlacement = 'header' | 'home';
export interface HbGauge { id: string; name: string; defaultMax: number; display?: HbGaugeDisplay; placement?: HbGaugePlacement }
/**
 * Points de vie de la fiche : affichés ou non (jeu sans PV), nom affiché et forme
 * (barre comme en D&D, compteur ou cases). Absent = PV affichés en barre.
 */
export interface HbHpConfig { show: boolean; name: string; display: 'bar' | HbGaugeDisplay }
/** Valeur de défense ou de combat (base + modificateur) : affichée en haut de l'onglet Capacités. */
export interface HbCombatValue { id: string; name: string; statId: string | null }

/** Blocs de l'accueil de la fiche que le MJ peut afficher ou masquer. */
export type HbHomeBlock = 'combat' | 'specials' | 'saves' | 'currencies' | 'help';

export type HbSpecialKind = 'inspiration' | 'proficiency' | 'bab' | 'cmb' | 'cmd' | 'passive_perception' | 'custom';
/** Valeur spéciale cochée par le MJ (Inspiration, Bonus de maîtrise, BBA…). */
export interface HbSpecial {
  id: string; kind: HbSpecialKind; name: string; type: 'number' | 'checkbox';
  /** Explication affichée sous le nom sur la fiche (facultatif). */
  description?: string;
}

export type HbAttackType = 'contact' | 'distance' | 'sort';

/** Champs d'un sort que le MJ peut cocher (nom, niveau, portée et description sont toujours là). */
export type HbSpellField = 'damage' | 'save' | 'cost' | 'duration' | 'school' | 'upcast' | 'condition' | 'concentration' | 'components';
/** Champs d'un objet cochables par catégorie (nom, description, quantité et équipé toujours présents). */
export type HbItemField = 'bonus' | 'dm';
/** Catégorie d'inventaire définie par le MJ (Armes, Armures, Équipement…). */
export interface HbItemCategory { id: string; name: string; fields: HbItemField[] }

/**
 * Bloc de capacités notées (section « powers ») : capacités qui ont une valeur avec une réserve de dés qui se vide à l'usage
 * et des utilisations maîtrisées. Les libellés sont choisis par le MJ.
 */
export interface HbPowersConfig {
  /** Titre du bloc sur la fiche (ex. « Capacités spéciales »). */
  title: string;
  /** Types proposés au joueur (ex. « Inné », « Appris ») ; vide = pas de type. */
  kinds: string[];
  /** Nom de la valeur (ex. « Niveau »). */
  ratingLabel: string;
  ratingMin: number;
  ratingMax: number;
  /** Réserve : autant de dés que la valeur actuelle, de ce type (« d6 ») ; vide = pas de réserve. */
  reserveDie: string;
  /**
   * Nom de la relance (« Relance ») : réserve vide → valeur actuelle −1 et réserve reconstituée.
   * Vide = pas de relance.
   */
  relaunchLabel: string;
  /** Nom des dés gagnés par le MJ (écart valeur max − actuelle, ex. « Contrecoup ») ; vide = non affiché. */
  backlashLabel: string;
  /** Nom des utilisations maîtrisées ; vide = aucune. */
  masteryLabel: string;
  /** Bonus d'une utilisation maîtrisée (« +1d8 »). */
  masteryBonus: string;
}

/** Gestion des sorts : emplacements (D&D), sorts préparés (Pathfinder) ou liste libre. */
export type HbSpellMode = 'slots' | 'prepared' | 'free';
export interface HbCurrency { id: string; name: string }
/**
 * Argent de la fiche : une seule devise (« crédits », 1re monnaie de la liste) ou plusieurs pièces
 * (po, pa, pc…) regroupées sous un nom de bourse.
 */
export type HbCurrencyMode = 'simple' | 'coins';

/** Terme du calcul d'une capacité : facteur × valeur d'une caractéristique ou d'une valeur de combat (id). */
export interface HbFeatureTerm { ref: string; factor: number }

/**
 * Capacité définie par le MJ (Utilisation maîtrisée, Dons…) : un groupe de l'onglet Capacités, où le joueur
 * ajoute les siennes (nom, description). Le MJ peut donner une description, un calcul
 * (termes + bonus, ex. 2 × Puissance + 1d8) et une ressource utilisée.
 */
export interface HbFeatureType {
  id: string;
  name: string;
  description?: string;
  terms?: HbFeatureTerm[];
  /** Bonus ajouté au calcul (texte libre, ex. « +1d8 »). */
  bonus?: string;
  /** Ressource du système (id d'une ressource du modèle) utilisée par ces capacités. */
  resourceId?: string | null;
}

/**
 * Ressource prévue par le MJ (Ki, Rage…), créée sur chaque nouvelle fiche issue du modèle.
 * display : puces simples (defaultMax puces) ou puces avec une valeur chacune (values).
 */
export interface HbResource {
  id: string;
  name: string;
  defaultMax: number;
  /** Ancien réglage (avant les repos du MJ) : ignoré. */
  recharge?: 'SHORT_REST' | 'LONG_REST';
  display?: 'bullets' | 'valued';
  /** Valeur de chaque puce (display = 'valued'), ex. ['d8', 'd8', 'd10']. */
  values?: string[];
  /** Repos qui recharge la ressource ; null = aucun. */
  restId?: string | null;
  /** Utilisations récupérées si le repos n'est pas automatique ; null = toutes. */
  restAmount?: number | null;
}

/** Quantité récupérée par un repos non automatique (ex. 1 PV × niveau). */
export interface HbRestGain { amount: number; perLevel: boolean }

/**
 * Repos défini par le MJ. auto = PV et jauges reviennent au maximum ;
 * sinon, gains indiqués pour les PV et chaque jauge (absent = rien).
 */
export interface HbRest {
  id: string;
  name: string;
  auto: boolean;
  hp?: HbRestGain;
  gauges?: Record<string, HbRestGain>;
}

export interface HbSections {
  features: boolean;
  /** Bloc Ressources (onglet Capacités) ; absent = suit `features` (anciens modèles). */
  resources?: boolean;
  /** Boutons de repos sur la fiche ; absent = oui (repos par défaut). */
  rests?: boolean;
  spells: boolean;
  inventory: boolean;
  familiars: boolean;
  biography: boolean;
  /** Ancien réglage, ignoré : l'onglet Notes (bloc-notes du joueur) est toujours sur la fiche. */
  notes: boolean;
  /** Ancien bloc de capacités notées (fusionné dans les capacités, voir migrateLegacyPowers). */
  powers?: boolean;
}

/** Catégories de données que le MJ coche ou décoche (le contenu est conservé si décoché). */
export type HbCategoryKey = 'stats' | 'skills' | 'saves' | 'gauges' | 'combat' | 'specials' | 'attacks' | 'currencies';

export interface HomebrewStructure {
  version: 1;
  /** Catégories présentes sur la fiche ; absente = toutes cochées (anciens modèles). */
  categories?: Record<HbCategoryKey, boolean>;
  /**
   * race / class : libellés (vide = champ supprimé) ; extra : champs ajoutés.
   * fields : liste ordonnée de tous les champs (source de vérité dans l'éditeur).
   */
  identity: { race: string; class: string; showLevel: boolean; extra?: HbIdentityField[]; fields?: HbIdentityField[] };
  /** Règle des modificateurs ; absente = D&D. */
  modifierRule?: HbModifierRule;
  stats: HbStat[];
  /** Case de maîtrise sur chaque compétence et sauvegarde. */
  proficiency: boolean;
  /** Ancien réglage « rangs de compétence », retiré et ignoré (les rangs saisis sont ajoutés au bonus). */
  skillRanks?: boolean;
  skills: HbSkill[];
  saves: HbSave[];
  gauges: HbGauge[];
  combat: HbCombatValue[];
  specials: HbSpecial[];
  /** baseBonusId : id d'une valeur spéciale, « libre » (saisi par le joueur) ou null (aucun). */
  attacks: { enabled: boolean; types: HbAttackType[]; baseBonusId: string | null };
  /** Ancien réglage « emplacements de sorts » ; remplacé par spellMode (absent = slots si true, sinon libre). */
  spellSlots: boolean;
  /** Gestion des sorts (si la section Sorts est cochée). */
  spellMode?: HbSpellMode;
  /** Champs du sort cochés par le MJ ; absent = champs D&D habituels. */
  spellFields?: HbSpellField[];
  currencies: HbCurrency[];
  /** Argent : devise unique ou plusieurs pièces ; absent = plusieurs pièces. */
  currencyMode?: HbCurrencyMode;
  /** Nom de la bourse en mode plusieurs pièces (ex. « Bourse », « Trésor ») ; absent = « Bourse ». */
  currencyName?: string;
  sections: HbSections;
  /** Types de capacités ; absent = Classe / Race / Dons (ids 'classe', 'espece', 'don'). */
  featureTypes?: HbFeatureType[];
  /** Ressources pré-remplies sur les nouvelles fiches. */
  resources?: HbResource[];
  /** Blocs affichés sur l'accueil de la fiche ; absent = réglage par défaut (voir homeBlocksOf). */
  homeBlocks?: Partial<Record<HbHomeBlock, boolean>>;
  /** Repos du système ; absent = un seul « Repos » automatique. */
  rests?: HbRest[];
  /** Catégories d'inventaire ; absent = Armes / Armures / Équipement. */
  itemCategories?: HbItemCategory[];
  /** Familiers : champ « Capacités / attaque » en plus de nom, description, image et PV. */
  familiarAbilities?: boolean;
  /**
   * Ancien bloc « capacités notées » : fusionné dans les capacités (voir migrateLegacyPowers),
   * gardé seulement pour lire les anciens modèles et fichiers.
   */
  powers?: HbPowersConfig;
  /** Points de vie (affichage, nom) ; absent = PV affichés en barre. */
  hp?: HbHpConfig;
  /** Articles de l'aide-mémoire (règles résumées), affichés sur chaque fiche ; voyagent avec le système. */
  helpArticles?: HbHelpArticle[];
  /** Champs de l'onglet Personnage (biographie), dans l'ordre ; absent = histoire, traits, défauts. */
  biographyFields?: HbBioField[];
}

/** Article de l'aide-mémoire : `name` = titre, `body` = texte. */
export interface HbHelpArticle { id: string; name: string; body: string }

/** PDF d'aide-mémoire joint à un système : chemin dans le bucket et nom d'origine du fichier. */
export interface HelpPdf {
  path: string;
  name: string;
}

/**
 * Rôle de l'utilisateur sur un système : créateur, co-MJ (modifie l'original) ou joueur (copie reçue par code,
 * en lecture seule, mise à jour depuis l'original).
 */
export type SystemRole = 'owner' | 'editor' | 'reader';

/** Co-MJ d'un système (table game_system_editors). */
export interface SystemEditor { user_id: string; user_name: string | null; created_at: string }

/** Système tel que stocké en base (table game_systems). */
export interface GameSystemRecord {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  base: HomebrewBase;
  structure: HomebrewStructure;
  /** Code de partage (8 caractères) : la personne qui le saisit reçoit une copie du système. */
  share_code?: string | null;
  /** PDF d'aide-mémoire (bucket « system-files »), dans l'ordre d'affichage. */
  help_pdfs?: HelpPdf[] | null;
  /** Illustration du système (data URL) et son cadrage ; null = aucune. */
  illustration_url?: string | null;
  illustration_frame?: AvatarFrame | null;
  /** Système d'origine si celui-ci a été reçu par un code de partage. */
  copied_from?: string | null;
  /** Version du contenu (augmente à chaque modification, en base). */
  revision?: number;
  /** Copie reçue : version de l'original qu'elle a reprise. */
  synced_revision?: number | null;
  created_at: string;
  updated_at: string;
}
