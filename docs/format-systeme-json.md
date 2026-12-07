# Format d'un système de jeu en JSON

Un système homebrew (modèle de fiche) peut être **exporté** dans un fichier `.json`, puis **importé** par
quelqu'un d'autre. Ce fichier décrit seulement la structure de la fiche : il ne contient ni personnages, ni
lien de partage, ni le PDF d'aide-mémoire (il voyage avec le lien de partage, pas avec le fichier). Les
articles de l'aide-mémoire, eux, font partie du fichier.

- **Exporter** : éditeur du modèle → « Partage et fichier » → « Exporter en fichier (.json) ».
- **Importer** : « Créer un nouvel aventurier » → Homebrew → « Importer (.json) ». Le système importé
  devient un modèle de ton compte, visible par toi seul.

Le plus simple pour écrire un fichier est de partir d'un export, puis de le modifier.

> Pour partager un système sans passer par un fichier, utilise plutôt le **lien de partage** de l'éditeur
> (voir [Partage](#partage-par-lien)).

## Enveloppe

```json
{
  "format": "sidequest-game-system",
  "version": 1,
  "name": "Mon JDR",
  "description": "Univers, ton, règles de base…",
  "base": "libre",
  "structure": { "...": "voir ci-dessous" }
}
```

| Champ | Obligatoire | Description |
|---|---|---|
| `format` | oui | Toujours `"sidequest-game-system"`. |
| `version` | oui | Toujours `1`. |
| `name` | oui | Nom du système, 80 caractères au plus. |
| `description` | non | Texte libre, 2 000 caractères au plus. `null` ou absent = aucune. |
| `base` | non | `"dnd5e"`, `"pf1e"` ou `"libre"`. Toute autre valeur devient `"libre"`. |
| `structure` | oui | La fiche (voir ci-dessous). |

## Structure de la fiche

### Règles générales

- Chaque élément d'une liste a un **`id`** (texte non vide, unique dans sa liste) et un **`name`**.
  L'`id` ne doit plus changer une fois que des fiches existent : c'est lui qui relie les valeurs du joueur.
- Les liens (`statId`, `skillId`) pointent vers l'`id` d'une caractéristique ou d'une compétence.
  À l'import, un lien vers un élément inexistant est remplacé par `null`.
- Un champ marqué « non » peut être omis : la valeur par défaut indiquée s'applique.

### Champs

| Champ | Obligatoire | Type | Description |
|---|---|---|---|
| `version` | oui | `1` | Version de la structure. |
| `categories` | non | objet | Catégories affichées sur la fiche : `stats`, `skills`, `saves`, `gauges`, `combat`, `specials`, `attacks`, `currencies` (booléens). Absent = toutes affichées. |
| `identity` | oui | objet | Voir [Identité](#identité). |
| `modifierRule` | non | texte | `"dnd"` (10 = +0, 12 = +1…, par défaut), `"libre"` (le joueur saisit le modificateur) ou `"score"` (la valeur s'ajoute telle quelle, ex. de 0 à 6). |
| `stats` | oui | liste | Caractéristiques : `{ "id", "name", "short", "showMod" }`. `short` = abréviation (4 lettres au plus). |
| `proficiency` | oui | booléen | Case de maîtrise sur les compétences et sauvegardes. |
| `skills` | oui | liste | Compétences : `{ "id", "name", "statId" }`. |
| `saves` | oui | liste | Sauvegardes : `{ "id", "name", "statId", "skillId", "display", "defaultMax" }`. `skillId` (facultatif) ajoute la valeur (bonus) d'une compétence. `display` : `"roll"` (jet calculé, par défaut), `"counter"` (valeur suivie actuel/max avec − et +) ou `"boxes"` (cases). En compteur ou en cases, une sauvegarde reliée (`statId` ou `skillId`) a pour maximum le **total de son jet** ; sinon `defaultMax` donne le maximum de départ (3 par défaut), modifiable par le joueur. |
| `hp` | non | objet | Points de vie : `{ "show", "name", "display" }`. `show: false` = jeu sans PV ; `display` : `"bar"` (barre, par défaut), `"counter"` (− / +) ou `"boxes"` (cases). Absent = PV affichés en barre. |
| `gauges` | oui | liste | Jauges en plus des PV : `{ "id", "name", "defaultMax", "display", "placement" }`. `display` : `"counter"` (par défaut) ou `"boxes"` (une case par point, 30 au plus, sinon compteur). `placement` : `"header"` (en-tête de la fiche, par défaut) ou `"home"` (accueil, sous l’en-tête). Le joueur peut changer le maximum sur sa fiche. |
| `combat` | oui | liste | Valeurs de défense ou de combat : `{ "id", "name", "statId" }` (base + modificateur), affichées en haut de l’onglet Capacités. |
| `specials` | oui | liste | Valeurs spéciales : `{ "id", "kind", "name", "type", "description" }`. `kind` vaut `"custom"` pour une valeur à toi ; `type` vaut `"number"` ou `"checkbox"` ; `description` (facultatif) s’affiche sous le nom sur la fiche. |
| `attacks` | oui | objet | `{ "enabled", "types", "baseBonusId" }`. `types` : liste parmi `"contact"`, `"distance"`, `"sort"`. |
| `spellSlots` | oui | booléen | Ancien réglage, garder `false` sauf sorts à emplacements. |
| `spellMode` | non | texte | `"slots"`, `"prepared"` ou `"free"`. |
| `spellFields` | non | liste | Champs d'un sort parmi `damage`, `save`, `cost`, `duration`, `school`, `upcast`, `condition`, `concentration`, `components`. |
| `currencies` | oui | liste | Monnaies : `{ "id", "name" }`. |
| `sections` | oui | objet | Onglets et blocs : `features`, `resources`, `rests`, `spells`, `inventory`, `familiars`, `biography`, `notes` (booléens). |
| `featureTypes` | non | liste | Groupes de l'onglet Capacités : `{ "id", "name" }`. |
| `featureFields` | non | liste | Champs ajoutés à chaque capacité, voir [Champs des capacités](#champs-des-capacités). |
| `resources` | non | liste | Ressources créées sur chaque nouvelle fiche : `{ "id", "name", "defaultMax", "display", "values", "restId", "restAmount" }`. |
| `resourcesTitle` | non | texte | Nom du bloc Ressources sur la fiche (ex. « Réserve ») ; absent = « Ressources ». |
| `homeBlocks` | non | objet | Blocs affichés sur l’accueil de la fiche : `combat`, `specials`, `saves`, `currencies`, `help` (booléens). Absent = tout sauf `combat` ; sans onglet Capacités, `combat` est toujours sur l’accueil. |
| `rests` | non | liste | Repos : `{ "id", "name", "auto", "hp", "gauges" }`. `auto: true` remet PV, jauges, sauvegardes suivies et valeurs suivies des capacités au maximum. |
| `itemCategories` | non | liste | Catégories d'inventaire : `{ "id", "name", "fields" }`, `fields` parmi `"bonus"`, `"dm"`. |
| `familiarAbilities` | non | booléen | Champ « Capacités / attaque » sur les familiers. |
| `biographyFields` | non | liste | Champs de l’onglet Personnage, dans l’ordre : `{ "id", "name", "column" }`. `column` (facultatif) relie un champ prédéfini : `"backstory"`, `"traits_principaux"`, `"defauts"`, `"description_physique"`, `"alignement"`, `"ideaux"` ou `"liens"` ; sans `column`, c’est un champ libre. Absent = histoire, traits et défauts. |
| `helpArticles` | non | liste | Articles de l’aide-mémoire : `{ "id", "name", "body" }` (`name` = titre, `body` = texte). Affichés sur l’accueil de chaque fiche, dépliables. Contrairement au PDF, ils sont inclus dans le fichier. |

### Identité

```json
"identity": {
  "race": "", "class": "", "showLevel": true,
  "fields": [
    { "id": "race", "name": "Espèce", "column": "race" },
    { "id": "faction", "name": "Faction" }
  ],
  "extra": [{ "id": "faction", "name": "Faction" }]
}
```

- `fields` : liste ordonnée de tous les champs d'identité. `column: "race"` ou `"class"` range la valeur
  dans la colonne du personnage ; sans `column`, c'est un texte libre.
- `race` / `class` : libellé du champ correspondant (`""` si absent de `fields`).
- `extra` : les champs de `fields` sans `column` (gardé pour les anciennes fiches).

### Champs des capacités

Chaque capacité a un nom, une description et un coût. `featureFields` ajoute des champs propres à ton jeu,
que le joueur remplit sur chaque capacité (niveau de puissance, bonus, malus si relance…).

```json
"featureFields": [
  { "id": "puissance", "name": "Puissance", "kind": "value", "min": 1, "max": 5, "tracked": true },
  { "id": "relance", "name": "Malus si relance", "kind": "text" }
]
```

| Champ | Description |
|---|---|
| `kind` | `"value"` (nombre) ou `"text"` (texte libre). |
| `min`, `max` | Bornes d'une valeur (facultatives). |
| `tracked` | Valeur suivie : un actuel et un max, avec − / + sur la fiche. Un repos `auto` la remet au max. |

Un ancien fichier avec `sections.powers` et `powers` (bloc « capacités notées ») est converti à l'import :
ses types deviennent des `featureTypes`, sa valeur un champ suivi et ses maîtrises un champ texte.

## Exemple minimal

```json
{
  "format": "sidequest-game-system",
  "version": 1,
  "name": "Mini JDR",
  "description": null,
  "base": "libre",
  "structure": {
    "version": 1,
    "identity": { "race": "", "class": "", "showLevel": true, "fields": [], "extra": [] },
    "modifierRule": "score",
    "stats": [
      { "id": "corps", "name": "Corps", "short": "COR", "showMod": false },
      { "id": "esprit", "name": "Esprit", "short": "ESP", "showMod": false }
    ],
    "proficiency": false,
    "skills": [
      { "id": "courir", "name": "Courir", "statId": "corps" },
      { "id": "volonte", "name": "Volonté", "statId": "esprit" }
    ],
    "saves": [{ "id": "resister", "name": "Résister", "statId": "esprit", "skillId": "volonte" }],
    "hp": { "show": false, "name": "PV", "display": "bar" },
    "gauges": [{ "id": "stress", "name": "Stress", "defaultMax": 6, "display": "boxes" }],
    "combat": [],
    "specials": [],
    "attacks": { "enabled": false, "types": [], "baseBonusId": null },
    "spellSlots": false,
    "currencies": [],
    "sections": { "features": true, "spells": false, "inventory": true, "familiars": false, "biography": true, "notes": true },
    "featureTypes": [{ "id": "dons", "name": "Dons" }],
    "featureFields": [{ "id": "niveau", "name": "Niveau", "kind": "value", "min": 1, "max": 5, "tracked": true }]
  }
}
```

## Erreurs à l'import

L'import est refusé, avec un message, si :

- le fichier n'est pas du JSON valide ;
- `format` ou `version` ne correspondent pas ;
- `name` est vide ou trop long, ou `description` trop longue ;
- `structure`, `structure.identity`, `structure.sections` ou une liste obligatoire manque ;
- un élément de liste n'a pas d'`id` ou de `name`, ou deux éléments d'une même liste ont le même `id`.

## Partage par lien

L'éditeur du modèle (encart « Partage et fichier ») donne un lien `…/?system=<jeton>`.

- La personne qui ouvre le lien, une fois connectée, reçoit **sa propre copie** du système. Elle peut la
  modifier, créer des héros avec, et la partager à son tour avec son propre lien.
- Le système d'origine reste privé. Les modifications faites ensuite sur l'original **ne sont pas reportées**
  sur les copies. Pour transmettre une nouvelle version, renvoie un lien ou un fichier.
- « Régénérer le lien » rend l'ancien lien inutilisable. Les copies déjà reçues restent.
- Pour que le MJ suive une fiche, son propriétaire la partage comme d'habitude (lien de partage de fiche, en
  lecture seule).

Exemple de circuit pour une campagne : l'auteur du système envoie le lien au MJ ; le MJ ouvre le lien, puis
envoie **son** lien aux joueurs ; chaque joueur crée son héros avec le système reçu, puis partage sa fiche
avec le MJ.
