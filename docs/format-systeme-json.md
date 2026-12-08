# Format d'un système de jeu en JSON

Un système homebrew (modèle de fiche) peut être **exporté** dans un fichier `.json`, puis **importé** par
quelqu'un d'autre. Ce fichier décrit seulement la structure de la fiche : il ne contient ni personnages, ni
code de partage, ni les PDF d'aide-mémoire (ils voyagent avec le code de partage, pas avec le fichier). Les
articles de l'aide-mémoire, eux, font partie du fichier.

- **Exporter** : éditeur du modèle → « Partage et fichier » → « Exporter en fichier (.json) ».
- **Importer** : « Créer un nouvel aventurier » → Homebrew → « Importer (.json) ». Le système importé
  devient un modèle de ton compte, visible par toi seul.

Le plus simple pour écrire un fichier est de partir d'un export, puis de le modifier.

> Pour partager un système sans passer par un fichier, utilise plutôt le **code de partage** de l'éditeur
> (voir [Partage](#partage-par-code)).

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
| `currencyMode` | non | texte | `"simple"` (une seule devise : la première de `currencies`) ou `"coins"` (plusieurs pièces, par défaut). L'argent s'affiche en haut de l'onglet Inventaire. |
| `currencyName` | non | texte | Nom de la bourse en mode `"coins"` (ex. « Trésor ») ; absent = « Bourse ». |
| `sections` | oui | objet | Onglets et blocs : `features`, `resources`, `rests`, `spells`, `inventory`, `familiars`, `biography`, `notes` (booléens). |
| `featureTypes` | non | liste | Capacités définies par le MJ, chacune un groupe de l’onglet Capacités, voir [Capacités](#capacités). |
| `resources` | non | liste | Ressources créées sur chaque nouvelle fiche : `{ "id", "name", "defaultMax", "display", "values", "restId", "restAmount" }`. |
| `homeBlocks` | non | objet | Blocs affichés sur l’accueil de la fiche : `combat`, `specials`, `saves`, `currencies`, `help` (booléens). Absent = tout sauf `combat` et `currencies` ; sans onglet Capacités, `combat` est toujours sur l’accueil ; sans onglet Inventaire, `currencies` aussi. |
| `rests` | non | liste | Repos : `{ "id", "name", "auto", "hp", "gauges" }`. `auto: true` remet PV, jauges et sauvegardes suivies au maximum. |
| `itemCategories` | non | liste | Catégories d'inventaire : `{ "id", "name", "fields" }`, `fields` parmi `"bonus"`, `"dm"`. |
| `familiarAbilities` | non | booléen | Champ « Capacités / attaque » sur les familiers. |
| `biographyFields` | non | liste | Champs de l’onglet Personnage, dans l’ordre : `{ "id", "name", "column" }`. `column` (facultatif) relie un champ prédéfini : `"backstory"`, `"traits_principaux"`, `"defauts"`, `"description_physique"`, `"alignement"`, `"ideaux"` ou `"liens"` ; sans `column`, c’est un champ libre. Absent = histoire, traits et défauts. |
| `helpArticles` | non | liste | Articles de l’aide-mémoire : `{ "id", "name", "body" }` (`name` = titre, `body` = texte). Affichés sur l’accueil de chaque fiche, dépliables. Contrairement aux PDF, ils sont inclus dans le fichier. |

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

### Capacités

Le MJ définit les capacités ; le joueur ajoute les siennes dans leur groupe (nom, description, utilisation).

```json
"featureTypes": [
  {
    "id": "maitrise", "name": "Utilisation maîtrisée",
    "description": "Technique travaillée d’un pouvoir.",
    "terms": [{ "ref": "puissance", "factor": 2 }],
    "bonus": "+1d8",
    "resourceId": null
  }
]
```

| Champ | Description |
|---|---|
| `description` | Texte affiché en tête du groupe (facultatif). |
| `terms` | Calcul : `{ "ref", "factor" }`, `ref` = id d’une caractéristique (sa valeur ajoutée aux jets), d’une valeur de combat ou d’une compétence (son total). |
| `bonus` | Ajouté au calcul, texte libre (ex. `+1d8`). La fiche affiche « 2 × Puissance + 1d8 = 12 + 1d8 ». |
| `resourceId` | Id d’une ressource de `resources` : une nouvelle capacité du groupe l’utilise d’office. |

Un ancien fichier avec `sections.powers` et `powers` (bloc « capacités notées ») est converti à l’import :
ses types deviennent des `featureTypes`. Un ancien `featureFields` est ignoré.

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
    "featureTypes": [{ "id": "dons", "name": "Dons" }]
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

## Partage par code

L'éditeur du modèle (encart « Partage et fichier ») donne un code de 8 caractères (ex. `K7QM-3XPA`).

- La personne qui saisit le code dans l'app (accueil → « J’ai un code »), une fois connectée,
  reçoit **sa propre copie** du système. Elle peut la modifier, créer des héros avec, et la partager à son
  tour avec son propre code.
- Le système d'origine reste privé. Quand son propriétaire le modifie, chaque copie affiche « Nouvelle version
  disponible » : un clic sur « Mettre à jour depuis l’original » reprend la nouvelle version (les modifications
  faites sur la copie sont remplacées) et met à jour les fiches, en gardant leurs valeurs.
- « Régénérer le code » rend l'ancien code inutilisable. Les copies déjà reçues restent.
- **Confier un système** : si tu l'as créé pour quelqu'un d'autre (ton MJ), crée un **code de transfert**
  (« Partage et fichier » → « Confier ce système », 7 jours, usage unique). La personne qui le saisit devient
  propriétaire de l'original ; tu reçois une copie qui suit ses modifications, et tes fiches y sont
  rattachées. Les copies déjà distribuées restent reliées au système. Le transfert marche dans les deux sens :
  si la personne qui reprend le système en a déjà une copie, celle-ci est fusionnée (ses fiches passent sur
  le système, les modifications faites sur sa copie sont perdues).
- Pour que le MJ suive une fiche, son propriétaire la partage comme d'habitude (code de partage de fiche, valable
  7 jours, en lecture seule).

Exemple de circuit pour une campagne : l'auteur du système le confie au MJ (code de transfert) ; le MJ
donne le code de partage aux joueurs ; chaque joueur crée son héros avec le système reçu, puis partage sa
fiche avec le MJ. Quand le MJ modifie le système, chacun récupère la nouvelle version en un clic.
