# Crossing Morse

Jeu web d'apprentissage du morse international par la méthode Koch. On incarne une luciole
qui traverse une forêt : chaque étape propose trois chemins, chaque chemin porte une lettre
et annonce l'événement qui suivra. Pour avancer, il faut « représenter » des caractères —
les reconnaître à l'oreille, ou les saisir en morse.

## Démarrer

```bash
npm install
```

```bash
npm run dev
```

| Script             | Rôle                                                        |
| ------------------ | ----------------------------------------------------------- |
| `npm run dev`      | Serveur de développement Vite                                |
| `npm run build`    | Typecheck puis build de production                           |
| `npm run preview`  | Sert le build de production                                  |
| `npm run typecheck`| Vérification TypeScript seule                                |
| `npm run smoke`    | Test de fumée de la logique de jeu, hors navigateur          |

En développement seulement, les stores et la scène Phaser sont accessibles depuis la console du
navigateur : `crossingMorse.game.getState()`, `crossingMorse.settings`, `crossingMorse.ui`,
`phaserGame`. Pratique pour rejouer une situation sans refaire toute la traversée.

## Architecture

```
src/
  core/      morse, progression Koch, audio Web Audio, haptique, types, aléatoire
  game/      génération d'une partie, items, événements, construction des actions
  store/     zustand : réglages, profil, machine à états de la partie, navigation
  phaser/    scène de traversée + génération des textures pixel art
  ui/        écrans et composants React, dispositions clavier
  styles/    LESS
scripts/
  smoke.ts   test de fumée (logique + rendu des écrans)
```

React gère toute l'interface (menus, HUD, inventaire, clavier, touche morse) ; Phaser ne rend
que la zone de traversée. Les deux communiquent via le store zustand : la scène s'y abonne et
n'expose aucune API propre. Phaser est chargé à la demande — c'est ce que mesure la barre de
chargement.

### Machine à états d'une partie

`idle → action(s) de départ → choosing → action de chemin → traveling → actions d'événement → choosing → …  → finished`

Une file d'actions (`queue`) est vidée une action à la fois. Quand elle se termine, le store
décide de la suite : voyager, résoudre l'événement, passer à l'étape suivante ou terminer.

## Décisions prises sur le cahier des charges

Le cahier des charges laissait quelques points ouverts ou contradictoires. Voici ce qui a été
retenu (tout est modifiable, les points sont isolés dans le code).

| Point | Décision |
| --- | --- |
| **Événements** | Un événement **par chemin**, visible avant le choix. C'est la seule lecture qui rend le choix de chemin signifiant, comme le demande le CDC. La dernière étape n'a pas d'événement. |
| **Mode écoute** | Rien de lisible à l'écran : une onde animée et le son. Le code morse en clair n'apparaît que via le bouton d'assistance, ou si l'on active le réglage « Afficher le code morse en mode écoute ». Les pastilles de chemin affichent `♪` en écoute et la lettre en écriture. |
| **Ponctuation** | 5 caractères `, . ? / =`, pour que les 5 items de l'inventaire aient chacun leur caractère fixe. Le CDC en listait 4 mais utilisait le point pour l'item Nourriture. |
| **Nombres > 9** | Représentés chiffre par chiffre (12 → « 1 » puis « 2 »), comme en transmission réelle. |
| **Mode « Les deux »** | Tiré aléatoirement à chaque action, avec un sac équilibré : écoute et écriture restent à parts égales. Le mode des actions de chemin est fixé dès la génération, pour que la pastille du chemin n'en dévoile pas trop. |
| **Vitesse morse** | Deux réglages Koch ajoutés aux paramètres : vitesse de caractère (défaut 20 mots/min, plancher 15) et vitesse effective Farnsworth (défaut 8 mots/min). |
| **Étapes en mode Personnalisé** | 5 étapes par lettre, extrapolé du tableau des leçons (2 lettres → 10 étapes, +5 par lettre). |
| **Déblocage des items** | Un item se déverrouille à la première occurrence de son événement ; avant cela il affiche `?`. Le CDC indique seulement qu'ils sont verrouillés au départ. |
| **Saisie morse** | Appui court = point, appui long = trait, seuil à 2 unités. La saisie se valide seule quand elle atteint le code attendu, et signale l'erreur dès qu'elle diverge — pas de temporisation. |
| **Ratio** | `réussites / (réussites + erreurs + actions assistées)`. Une action assistée compte donc pour 0 tout en pesant sur le ratio. |

### Point à arbitrer

En mode écoute, l'inventaire affiche le code morse de chaque item (comme le demande le CDC).
Les événements liés à un item deviennent donc solubles par lecture de l'inventaire plutôt que
par l'oreille. C'est cohérent avec le CDC, mais si l'on veut une écoute stricte partout, il
suffit de changer `showMorse` dans `src/ui/components/Inventory.tsx`.

## Graphismes

Toutes les textures sont **générées par code** dans `src/phaser/gfx/textures.ts` : tileset de
sous-bois, spritesheet de la luciole (4 frames de battement d'ailes), décors d'étape, icônes
d'événement. Ce sont des placeholders assumés. Pour passer à de vrais assets, il suffit de
remplacer `registerTextures()` par un chargement d'atlas : les clés de textures utilisées par
la scène ne changent pas.

La carte est un vrai tilemap Phaser, mais **fenêtré** : seules ~40 rangées existent, repositionnées
et re-remplies au fil du défilement. Une traversée de 130 étapes reste donc à coût mémoire constant.

## Persistance

Tout est local (`localStorage`), utilisateur anonyme : réglages, statistiques cumulées,
historique des 20 dernières parties, leçon la plus avancée. La page Mon profil permet de tout
effacer. Le rattachement à un compte SSO est prévu pour une version ultérieure.

## Reste à faire

- Catalogue de thèmes sélectionnable (seul le thème Luciole/forêt existe, déjà isolé dans les textures).
- Vrais assets pixel art et sons d'ambiance.
- Comptes SSO et synchronisation des statistiques.
