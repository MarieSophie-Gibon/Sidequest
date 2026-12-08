# Systèmes homebrew et modèles de fiche — document de conception

> Statut : **proposition**, à valider avant tout code.
> Décisions déjà prises : modèle créé par le MJ, fiche joueur **vide** que le joueur remplit lui-même,
> **structure copiée** dans la fiche, **aides de jeu liées** au modèle, pas de calcul automatique
> (tout se saisit à la main).

## 1. Objectif

Un MJ crée **son système de jeu** (un « modèle de fiche ») et le distribue à ses joueurs par un lien.
Chaque joueur obtient **sa propre fiche vide**, organisée selon ce modèle, et la remplit lui-même.
Le MJ joint au modèle des **aides de jeu** (règles maison, tableaux, rappels) que les joueurs consultent
depuis leur fiche, toujours dans leur dernière version.

## 2. Vocabulaire

| Terme | Sens |
|---|---|
| **Système** (ou modèle) | Définition créée par le MJ : quelles catégories existent sur la fiche et sous quels noms. |
| **Structure** | La partie du système qui décrit la fiche (caractéristiques, compétences, jauges…). **Copiée** dans chaque fiche créée. |
| **Aide de jeu** | Texte rédigé par le MJ, rattaché au système. **Liée** : une correction est vue par tous. |
| **Fiche homebrew** | Fiche d'un joueur créée à partir d'un système. |

## 3. Ce que le MJ peut configurer

Le MJ part d'une **base** qui pré-remplit la structure, puis coche, décoche, renomme ou ajoute :

| Base | Pré-remplissage |
|---|---|
| D&D 5e | 6 caractéristiques, 18 compétences, 6 sauvegardes, PV, CA, bourse po/pa/pc |
| Pathfinder 1e | 6 caractéristiques, 35 compétences, 3 sauvegardes, PV, CA, BMO/DMD |
| Libre | Rien : le MJ construit tout |

Catégories de la structure :

| Catégorie | Contenu configurable | Remarque |
|---|---|---|
| **Identité** | Libellés des champs (ex. « Race » → « Peuple », « Classe » → « Vocation ») ; niveau oui/non | |
| **Caractéristiques** | Liste : nom, abréviation, afficher un modificateur (oui/non) | |
| **Compétences** | Liste : nom, caractéristique associée (facultative) | |
| **Sauvegardes** | Liste : nom | |
| **Jauges** | PV toujours présents ; jauges en plus (Mana, Santé mentale, Stress…) avec max | |
| **Défense et combat** | Liste de valeurs (CA, Initiative, Vitesse…) ; chacune peut être **reliée ou non à une caractéristique** (liste déroulante) | Voir ci-dessous |
| **Valeurs spéciales** | Catalogue à cocher : Inspiration, Bonus de maîtrise, BBA, BMO, DMD, Perception passive… + valeurs personnalisées | Voir ci-dessous |
| **Bourse** | Liste des monnaies (po/pa/pc, ou « Crédits »…) ; ou désactivée | |
| **Sections** | Activer ou non : capacités, sorts (onglet à part, emplacements en option), inventaire, familiers, biographie, notes | Réutilisent les tables existantes |

**Défense et combat reliés à une caractéristique.** Pour chaque valeur, le MJ choisit dans une liste
déroulante « Aucune » ou une caractéristique du système. Si elle est reliée, le joueur saisit la base et
la fiche affiche **base + modificateur** de la caractéristique (ex. CA = 10 + mod. DEX), avec le détail.
Sinon, le joueur saisit directement la valeur.

**Valeurs spéciales cochables.** Le MJ coche celles de son système dans un catalogue, chacune avec un
type d'affichage :

| Valeur | Type | Base qui la pré-coche |
|---|---|---|
| Inspiration | case à cocher (activée / dépensée) | D&D 5e |
| Bonus de maîtrise | nombre | D&D 5e |
| BBA | nombre | Pathfinder 1e |
| BMO / DMD | nombre | Pathfinder 1e |
| Perception passive | nombre | D&D 5e |
| Personnalisée | nombre ou case à cocher, nom libre | — |

**Maîtrise des compétences et sauvegardes.** Option du système : afficher une **case de maîtrise** à côté
de chaque compétence et sauvegarde (comme en D&D). Le joueur la coche ; si le système a un « Bonus de
maîtrise », il est ajouté au total affiché.

**Attaques et sorts (dans les capacités).** Une capacité peut être cochée « C'est une attaque » et gagne
alors un bloc d'attaque. Le MJ active ou non les attaques dans son système, choisit les types disponibles
(**contact**, **distance**, **sort**) et la valeur spéciale servant de « bonus de base » au toucher
(Bonus de maîtrise, BBA…). Le joueur saisit chaque attaque :

| Champ | Contenu | Affichage |
|---|---|---|
| Type | Contact / Distance / Sort | badge sur la capacité |
| Toucher : caractéristique | liste déroulante (Aucune / FOR / DEX…) | |
| Toucher : bonus de base | case à cocher (ajoute la valeur spéciale du système) | |
| Toucher : divers | nombre | **total + détail** |
| DM : dés | texte libre (`1d8`, `2d6+1d4`) | |
| DM : caractéristique | liste déroulante (Aucune / …) | |
| DM : divers | nombre | **DM : 1d8+3** |
| Sort (facultatif) | DD ou sauvegarde visée, portée, coût (ressource ou jauge) | |

Les **DM** (dommages, notés en dés : « 1d6 + For ») sont **proposés par principe** (facultatifs, ex. sort de
contrôle sans dégâts). Hors v1 : attaques multiples (+6/+1), zone de critique et multiplicateur (champ texte
libre en attendant).

**Où vivent les sorts.**
- Si le MJ coche la section **Sorts** : la fiche a un **onglet Sorts à part** (grimoire, et emplacements de
  sorts si le MJ les active). Les attaques de sort s'y trouvent, avec les mêmes champs (toucher, DM, DD…).
  Le type « Sort » n'est alors pas proposé dans les capacités.
- Sinon : pas d'onglet Sorts ; un sort est une **capacité** de type d'attaque « Sort ».

Données : les champs d'attaque sont stockés sur la capacité (table `features`, nouvelle colonne `attack jsonb`,
nulle pour une capacité qui n'est pas une attaque).

Calculs limités à ces affichages : modificateur « (valeur − 10) / 2 », valeur reliée à une
caractéristique, bonus de maîtrise sur une compétence cochée, total au toucher et DM d'une attaque.
Tout le reste est saisi par le joueur.

## 4. Modèle de données

### Nouvelles tables

```
game_systems                      -- les systèmes des MJ
  id            uuid  pk
  owner_id      uuid  → auth.users (le MJ)
  name          text
  description   text
  base          text  ('dnd5e' | 'pf1e' | 'libre')
  structure     jsonb             -- voir §4.2
  share_token   uuid  unique      -- lien de distribution, régénérable (révoque l'ancien)
  created_at, updated_at

game_system_help                  -- aides de jeu (liées), une ligne = une carte
  id            uuid  pk
  system_id     uuid  → game_systems (on delete cascade)
  title         text
  description   text              -- texte libre (retours à la ligne conservés)
  list_items    jsonb             -- liste à puces facultative : ["…", "…"]
  table_data    jsonb             -- tableau facultatif : { "headers": ["…"], "rows": [["…"]] }
  position      int               -- ordre d'affichage
  created_at, updated_at
```

Une **carte d'aide de jeu** = un titre, une description, et au choix une liste, un tableau, ou les deux
(ex. « Table des coups critiques » : description + tableau d20 / effet).

### Fiche homebrew (table `characters` existante)

- `system = 'homebrew'` (nouvelle valeur autorisée par la contrainte `characters_system_check`).
- Nouvelle colonne `game_system_id uuid → game_systems (on delete set null)` : sert à retrouver
  les **aides de jeu** (liées). Si le MJ supprime son système, la fiche reste utilisable, sans aides.
- `system_data` contient :
  - `structure` : **copie** de la structure au moment de la création (la fiche ne change plus de forme) ;
  - `values` : les valeurs saisies par le joueur (caractéristiques, compétences, jauges, monnaies…),
    indexées par les identifiants de la structure.

Capacités, sorts, objets, ressources, familiers, biographie et notes restent dans leurs tables
actuelles : rien à changer.

### 4.2 Forme de `structure` (jsonb)

```json
{
  "version": 1,
  "identity": { "race": "Peuple", "class": "Vocation", "showLevel": true },
  "stats":    [{ "id": "for", "name": "Force", "short": "FOR", "showMod": true }],
  "proficiency": true,
  "skills":   [{ "id": "athle", "name": "Athlétisme", "statId": "for" }],
  "saves":    [{ "id": "vig", "name": "Vigueur", "statId": "con" }],
  "gauges":   [{ "id": "mana", "name": "Mana", "defaultMax": 10 }],
  "combat":   [{ "id": "ca", "name": "CA", "statId": "dex" }, { "id": "vit", "name": "Vitesse", "statId": null }],
  "specials": [{ "id": "inspi", "kind": "inspiration", "name": "Inspiration", "type": "checkbox" },
               { "id": "maitrise", "kind": "proficiency", "name": "Bonus de maîtrise", "type": "number" }],
  "currencies": [{ "id": "po", "name": "po" }],
  "attacks":  { "enabled": true, "types": ["contact", "distance", "sort"], "baseBonusId": "maitrise" },
  "spellSlots": true,
  "sections": { "features": true, "spells": true, "inventory": true, "familiars": false, "biography": true, "notes": true }
}
```

Les identifiants (`id`) sont générés à la création d'un élément et ne changent jamais, même si on
renomme : les valeurs du joueur restent attachées au bon élément.

## 5. Sécurité (RLS)

| Table | Qui lit | Qui écrit |
|---|---|---|
| `game_systems` | le MJ propriétaire ; les joueurs dont une fiche y est rattachée (nom, description) | le MJ propriétaire |
| `game_system_help` | le MJ ; les joueurs dont une fiche est rattachée au système | le MJ |

- Le `share_token` n'est **jamais** lisible par les joueurs : la lecture joueur passe par une vue ou une
  fonction qui n'expose que nom, description et aides.
- La création d'une fiche depuis un lien passe par une fonction `create_character_from_system(token, name)`
  (security definer) : elle vérifie le jeton, copie la structure et rattache la fiche au joueur connecté.
- Comme pour le partage : compte obligatoire.

## 6. Écrans

### MJ
1. **Accueil → catégorie « Systèmes homebrew »** : comme « Partagées avec moi », une catégorie à part de la liste
   des fiches, visible dès qu'un modèle existe ; toucher un modèle ouvre l'éditeur. Pas d'onglets sur l'accueil.
2. **Éditeur de système** (une page, encarts repliables) :
   - *Général* : nom, description, base (au moment de la création uniquement) ;
   - *Fiche* : une liste par catégorie (cocher, renommer, ajouter, réordonner, supprimer) ; pour
     Défense et combat, liste déroulante « Reliée à : Aucune / FOR / DEX… » ; catalogue des valeurs
     spéciales à cocher ; option « case de maîtrise » ;
   - *Aides de jeu* : cartes (titre, description, liste et/ou tableau), ajout, modification, ordre ;
   - *Distribution* : lien à copier/partager, bouton « Régénérer le lien », nombre de fiches créées.
3. **Aperçu** : la fiche telle que la verra un joueur, en lecture seule.

### Joueur
1. Ouvre le lien → écran « Créer une fiche avec *Nom du système* (MJ : *pseudo*) » → nom du personnage.
2. **Fiche homebrew** : mêmes onglets que les autres fiches, construits à partir de la structure :
   - en-tête : nom, identité, PV + jauges ;
   - accueil : caractéristiques, sauvegardes, valeurs de combat ;
   - compétences ; capacités, sorts, inventaire, biographie, notes (si activés) ;
   - nouvel onglet **Aides de jeu** : les cartes du MJ (lecture seule, à jour en direct).

## 7. Découpage proposé

| Lot | Contenu | Livrable testable |
|---|---|---|
| **1. Systèmes** | Tables + RLS, catégorie « Systèmes homebrew » sur l'accueil, éditeur (Général + Fiche) | Le MJ crée et modifie un système |
| **2. Fiche homebrew** | Rendu générique de la fiche à partir de la structure ; le MJ peut créer une fiche de test | Une fiche homebrew se remplit à la main |
| **3. Aides de jeu** | Éditeur MJ + onglet joueur (liées) | Le joueur lit les aides, mises à jour par le MJ |
| **4. Distribution** | Lien, `create_character_from_system`, écran joueur | Un joueur crée sa fiche depuis le lien du MJ |

## 8. Hors périmètre de la v1

- Formules et calculs automatiques (bonus, modificateurs dérivés, jets de dés).
- Mise à jour de la structure des fiches déjà créées quand le MJ modifie son système.
- Systèmes publics ou partagés entre MJ, catalogue communautaire.
- Mise en forme riche des aides de jeu au-delà des cartes (markdown libre, images).
- Convertir une fiche D&D / Pathfinder existante en fiche homebrew.

## 9. Décisions et questions ouvertes

Décidé :
- Modèles affichés dans une **catégorie à part « Systèmes homebrew »** de l’accueil (comme les fiches partagées), sans onglets ; création depuis « Forger un nouveau héros ».
- **Création d’un héros** : système « Homebrew » dans « Forger un nouveau héros ». Modèle existant → héros créé directement. « + Nouveau modèle » → nom + base → **écran de configuration** (étape 2/2 : « Éléments de la fiche » à cocher, détail de chaque catégorie) → « Créer le héros avec ce modèle ».
- **Éléments de la fiche** : chaque catégorie (caractéristiques, compétences, sauvegardes, jauges, défense, valeurs spéciales, attaques, bourse) et chaque onglet (capacités, sorts, inventaire, familiers, biographie, notes) se coche ou se décoche ; décochée, elle est absente de la fiche mais son contenu reste dans le modèle.
- **Plus de choix de base** à la création : tout modèle part de « Libre » avec, par défaut, les 6 caractéristiques de D&D et l’identité Race + Classe ; le reste se coche (cocher Compétences ajoute les 18 de D&D). Tout est modifiable ou supprimable.
- **Identité** : Race et Classe par défaut (style D&D), renommables et supprimables (jeu sans races), plus des champs ajoutés par le MJ.
- **Modificateurs** : règle D&D (10 = 0, 12 = +1…) par défaut, ou libre (saisi par le joueur).
- Valeurs de défense et de combat **reliables à une caractéristique** (liste déroulante).
- **Valeurs spéciales cochables** (Inspiration, Bonus de maîtrise, BBA, BMO, DMD…) + case de maîtrise.
- **Attaques** dans les capacités : contact / distance / sort, toucher (caractéristique + bonus de base + divers) et **DM (dommages en dés) proposés par principe**.
- **Sorts** : onglet Sorts à part si le MJ coche la section (emplacements en option) ; sinon, un sort est une capacité de type « Sort ».
- Aides de jeu en **cartes** : titre, description, liste et/ou tableau.

Reste ouvert :
1. **Partage automatique** : quand un joueur crée sa fiche depuis le lien, la partager automatiquement en
   lecture seule avec le MJ (et la ranger dans une campagne choisie par le MJ) ? À trancher avant le lot 4.

## 10. Lot 5 — repos, ressources, sorts, familiers, inventaire (demandé le 2026-11-10)

> Statut : **réalisé** (5a, 5b, 5c, 2026-11-10). Identité remontée juste après « Général » dans l’éditeur
> (c’est la première chose que le MJ règle).

Principe inchangé : le MJ **coche** ce qui existe dans son jeu, la fiche n’affiche que ça, et tout se
saisit à la main. Comme le reste de la structure, ces réglages sont **copiés** dans la fiche à sa création.

### 10.1 Repos

Plus de « repos court / repos long » imposé : ce sont des notions de D&D.

| Élément | Comportement |
|---|---|
| **Repos** (par défaut, coché) | Un seul repos, nom modifiable. Il remet **tous les PV** au maximum et recharge les ressources qui lui sont rattachées. |
| Repos ajoutés par le MJ | Nom libre (ex. « Halte », « Nuit à l’auberge »). Le MJ choisit s’il remet les PV au max. |
| Décoché | Aucun bouton de repos sur la fiche. |

Sur la fiche : un bouton par repos. Données : `structure.rests = [{ id, name, restoresHp }]`.

### 10.2 Ressources

- La recharge d’une ressource se choisit parmi les **repos du système** (ou « aucune »), au lieu de court/long.
- **Affichage**, au choix pour chaque ressource :
  - **Puces** : une case par utilisation, cochée quand elle est dépensée (ex. 3 puces = 3 utilisations) ;
  - **Puces avec valeur** : même chose, chaque puce porte une valeur (ex. dés de supériorité **d8**).
- Le MJ règle ces deux choix sur les ressources qu’il prévoit dans le modèle ; le joueur les règle sur
  celles qu’il ajoute.

Données : sur la table `resources`, nouvelles colonnes `display` (`'bullets' | 'valued'`), `bullet_value`
(texte, ex. « d8 ») et `rest_id` (id d’un repos du système, null = aucun).

### 10.3 Sorts (si la section Sorts est cochée)

**Champs du sort** : le joueur saisit toujours nom, niveau et description. Le MJ coche les champs en plus :
DM, JS (jet de sauvegarde), coût, durée, école, amélioration (« upgrade » : effet à plus haut niveau),
condition. Seuls les champs cochés apparaissent dans la fenêtre d’un sort.

**Gestion des sorts**, un choix parmi trois :

| Choix | Sur la fiche |
|---|---|
| Emplacements de sorts (style D&D) | Emplacements par niveau, cochés quand ils sont utilisés |
| Sorts préparés (style Pathfinder) | Préparation depuis le grimoire, « Lancer » consomme un emplacement |
| Libre | Juste la liste des sorts, sans emplacements |

Remplace l’actuelle case « Emplacements de sorts dans l’onglet Sorts ». Données : nouvelles colonnes
`school`, `cost`, `condition` sur `spells` (DM, JS, durée et amélioration existent déjà).

### 10.4 Familiers (si la section Familiers est cochée)

Par défaut : nom, description, image, PV. Le MJ coche en plus **Capacités / attaque**. Les champs propres
à D&D (CA, 6 caractéristiques, sens, résistances, vision dans le noir…) ne sont pas affichés en homebrew.

### 10.5 Inventaire (si la section Inventaire est cochée)

- **Catégories** par défaut : Arme, Armure, Équipement. Le MJ les renomme, les supprime ou en crée d’autres.
- Chaque objet a toujours nom et description. Par catégorie, le MJ coche les champs en plus : **Bonus**,
  **DM**.

Données : `structure.inventory = { categories: [{ id, name, fields: ['bonus', 'dm'] }] }` ; la catégorie
d’un objet homebrew stocke l’id de sa catégorie.

### 10.6 Réponses (2026-11-10)

1. **Puces avec valeur** : chaque puce a **sa propre valeur** (ex. d8, d8, d10).
2. **Repos** : recharge aussi les **jauges**. Case « Recharge automatique » (cochée par défaut) : tout revient
   au maximum. Décochée, le MJ indique pour chaque élément rattaché au repos (PV, chaque jauge) une **valeur
   récupérée**, éventuellement **× niveau** (comme la nuit de repos Pathfinder : 1 PV par niveau). Pour une
   ressource rattachée à un repos non automatique, on indique combien d’utilisations elle récupère.
3. **Inventaire** : on garde **Quantité** et **Équipé** sur tous les objets ; pas de poids pour l’instant.
4. **Sorts** : **Portée** toujours présente ; **Concentration** et **Composantes** s’ajoutent à la liste des
   champs à cocher.
5. **Fiches déjà créées** : gardent leur structure, avec le repos par défaut. Validé.

### 10.7 Découpage

| Étape | Contenu |
|---|---|
| **5a** | Repos (éditeur + boutons sur la fiche) et ressources (puces, puces avec valeur, recharge par repos) |
| **5b** | Sorts : champs à cocher et mode de gestion (emplacements / préparés / libre) |
| **5c** | Familiers et inventaire (catégories et champs à cocher) |

## 11. Lot 6 — systèmes « à score », pouvoirs, partage et fichier (demandé le 2026-12-07)

Besoin : faire tourner un JDR maison non public (caractéristiques et compétences de 0 à 6, pouvoirs à réserve
de dés) sans l'inscrire dans le code ni le rendre visible à tous.

1. **Moteur** (options génériques de l'éditeur, aucun JDR nommé dans le code) :
   - règle de modificateur **« score »** : la valeur s'ajoute telle quelle (départ à 0) ;
   - **sauvegarde reliée à une compétence** (`skillId`) : caractéristique + bonus de la compétence
     (les compétences n'ont qu'un bonus saisi par le joueur ; l'ancien réglage `skillRanks` est ignoré et
     les rangs déjà saisis sont ajoutés au bonus) ;
   - **capacités définies par le MJ** (`featureTypes`) : description, calcul (facteur × caractéristique ou
     valeur de combat, + bonus), ressource. Le joueur y ajoute les siennes (nom, description). L’ancien bloc
     « capacités notées » (`powers`) est converti en capacités ; les anciennes options (`featureFields`) sont
     ignorées.
2. **Fichier JSON** : export depuis l'éditeur, import depuis « Forger un nouveau héros ».
   Format : [format-systeme-json.md](format-systeme-json.md).
3. **Partage par code** (`game_systems.share_code`, saisi via `redeem_share_code`) : la fonction
   `import_shared_system` crée une **copie** dans le compte de la personne qui saisit le code (colonne `copied_from`, une seule copie par personne et
   par original). La copie se modifie et se repartage ; les changements de l'original ne sont pas reportés.
   « Régénérer le code » révoque l'ancien. Le partage des fiches vers le MJ reste celui de `share_invites`
   (code `share_invites.code`, 7 jours), saisi au même endroit.

Choix : copie plutôt qu'accès partagé, car la fiche garde déjà une copie figée de la structure et la RLS
« propriétaire seul » de `game_systems` reste inchangée.

### 11.1 Points de vie et affichage des jauges (2026-12-07)

- `structure.hp` : PV affichés ou masqués (jeux sans PV : état physique, cases de blessure…), nom affiché et
  forme (barre, compteur − / +, cases). PV masqués : pas de jets contre la mort, PV retirés des cartes de
  personnage et des gains de repos.
- `gauge.display` : compteur (par défaut) ou cases à cocher (toucher une case remplit jusqu'à elle, toucher la
  dernière cochée la décoche). Le joueur change le maximum d'une jauge en touchant son nom.
- `save.display` : une sauvegarde peut être un **jet** (par défaut) ou une **valeur suivie** actuel/max en
  compteur ou en cases (`defaultMax`, maximum modifiable par le joueur en touchant le nom). Si elle est reliée
  à une caractéristique ou une compétence, le jet calculé reste affiché dessous. Un repos automatique la remet
  au maximum.

### 11.2 Modèle modifié : fiches existantes mises à jour (2026-12-07)

Remplace la décision 10.5 (« les fiches déjà créées gardent leur structure ») : quand le MJ enregistre son
modèle, ses propres fiches rattachées (`game_system_id`) reçoivent la nouvelle structure (`applyStructure`).
Les valeurs du joueur sont gardées, y compris celles d'éléments retirés ; une jauge ajoutée démarre pleine.
Les fiches des autres joueurs dépendent de leur propre copie du système et ne sont pas touchées.
- Sauvegarde suivie **reliée** à une caractéristique (ou au rang d'une compétence) : son maximum est le total
  de son jet et suit les changements de la fiche ; pas de « Max par défaut ». Non reliée : maximum fixé par le
  MJ, modifiable par le joueur.

### 11.3 PDF d'aide-mémoire (2026-12-07, plusieurs PDF le 2026-12-10)

- Jusqu'à 20 PDF par système (20 Mo au plus chacun), joints depuis l'éditeur ; sur l'accueil des fiches du
  propriétaire, l'aide-mémoire les liste dans un bloc « Documents », séparé du bloc « Articles ». Chaque PDF
  s'ouvre dans l'app (lien de lecture temporaire, 1 h) ou dans un onglet.
- Stockage : bucket privé `system-files`, fichiers rangés par propriétaire (`<user_id>/<uuid>.pdf`) ;
  colonne `game_systems.help_pdfs` (liste `{ path, name }`, ordre d'affichage). Lecture : son dossier, ou un fichier référencé
  par un de ses systèmes ; écriture et suppression : son dossier uniquement.
- Partage par code : la copie référence d'abord les PDF de l'original, puis le client les copie dans le dossier
  de la personne. Chacun garde ainsi ses PDF même si l'auteur remplace ou retire les siens.
- Un MJ qui consulte la fiche partagée d'un joueur ne voit pas l'aide-mémoire du système du joueur : il a le
  sien, dans sa propre copie du système.
- Non inclus dans l'export JSON.
- `gauge.placement` : jauge dans l'en-tête de la fiche (par défaut) ou dans un encart « Jauges » en haut de
  l'accueil, sous l'en-tête.

### 11.4 Illustration d'un système (2026-12-10)

- Une image par système, comme le portrait d'une fiche : choisie dans l'éditeur (« Général »), réduite côté
  client (1200 px de côté, WebP) et enregistrée en data URL dans `game_systems.illustration_url` ; cadrage
  dans `illustration_frame` (même format que `characters.avatar_frame`, même outil « Cadrer »).
- Affichée sur la carte du système à l'accueil (fondue vers la droite, comme les portraits des héros).
- Reprise dans la copie reçue par code ; non incluse dans l'export JSON.

### 11.5 Mises à jour depuis l'original et transfert (2026-12-11)

- `game_systems.revision` augmente (trigger) à chaque changement de contenu : nom, description, base,
  structure, noms des PDF, illustration. Une copie retient `synced_revision`, la version de l'original reprise.
- `system_updates()` liste les copies en retard (badge « Mise à jour » à l'accueil, bandeau dans l'éditeur) ;
  `pull_system_update(id)` remplace le contenu de la copie par celui de l'original. Le client recopie ensuite les
  PDF dans le dossier de la personne, supprime ceux qui ne servent plus et met à jour les fiches rattachées.
- Transfert : `system_transfers` (code de 8 caractères, 7 jours, usage unique, créé par le propriétaire).
  `accept_system_transfer` (via `redeem_share_code`) donne l'original à la personne qui saisit le code ;
  l'ancien propriétaire reçoit une copie qui suit l'original, et ses fiches y sont rattachées. Le code de partage
  et les copies déjà distribuées restent attachés à l'original. Si la personne qui reprend le système en avait
  une copie, elle est fusionnée (fiches rattachées à l'original, copie supprimée, PDF nettoyés par le client) :
  on peut se repasser un système sans créer de doublon.
- Choix : le rôle ne se choisit pas à la saisie du code de partage (tous les joueurs l'ont) ; c'est le
  propriétaire qui décide à qui confier le système.

### 11.6 Créateur, co-MJ et joueurs (2026-12-12)

Remplace en partie 11.3 et 11.5 (migration `20261212100000_system_editors.sql`).

- **Joueurs** : le code de partage donne une copie **en lecture seule**. Un trigger (`guard_game_system_update`)
  refuse tout changement de contenu d'une copie ; seule `pull_system_update` (bouton « Mettre à jour ») la
  modifie. Le client peut encore recopier les PDF dans son dossier (mêmes noms). Pour une version à soi :
  export JSON puis import. Le code d'une ancienne copie renvoie vers l'original.
- **Co-MJ** : le créateur crée un code d'édition (`system_transfers.kind = 'editor'`, 7 jours, usage unique).
  La personne qui le saisit est ajoutée à `game_system_editors` et modifie **l'original** (RLS lecture et
  modification ouvertes aux co-MJ) : ses changements augmentent `revision` et sont proposés aux joueurs. Ses
  fiches suivent l'original ; celles des autres MJ se mettent à jour à leur ouverture. Si elle avait une copie,
  elle est fusionnée comme pour un transfert.
- Réservé au créateur : supprimer, régénérer le code, gérer les co-MJ, transférer. Un co-MJ peut quitter.
- **Transfert** : l'ancien propriétaire devient co-MJ (au lieu de recevoir une copie).
- Le garde-fou empêche aussi de changer `owner_id`, `copied_from`, `synced_revision` (et le code pour un co-MJ)
  hors des fonctions, qui le lèvent par `set_config('sidequest.system_admin', 'on', true)`.
