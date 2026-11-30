# Marque PILOT

Logo retenu le 28/11/2026 : direction B « Scan », un P taillé dans un code-barres, traversé par le trait du scanner.
Tous les fichiers ci-dessous sont refaits par `node outils/marque/fabriquer.mjs` (Chrome sans écran, aucun paquet à installer).

## Couleurs

| Nom | Valeur | Usage |
| --- | --- | --- |
| Nuit | `#1B1F3B` | fond de marque : icône, écran de démarrage, fonds d'écran, coque, navigation latérale sur grand écran |
| Abricot | `#E9893F` | le trait du scanner, et rien d'autre de criard |
| Blanc | `#FFFFFF` | le P et le texte sur Nuit (contraste 16,1:1) |
| Encre | `#16140F` | le P sur fond clair, Papier `#F7F4EE` (contraste 16,8:1) |

Dans l'appli, uniquement par les variables `--marque-*` de `v2/css/tokens.css`.
Le mot « PILOT » : SF Pro Rounded / ui-rounded, graisse 800, dans l'appli ; Inter Display ExtraBold dans les images et la coque
(SF Pro Rounded n'est utilisable que sur les appareils Apple).

## Fichiers

- `pilot-logo.svg` : logo maître (P blanc sur Nuit) ; `pilot-logo-clair.svg` : P Encre, sans fond, pour un fond clair.
  Une page qui répète le logo doit donner à chaque copie son propre id de clipPath (sinon Safari le fait disparaître) : c'est ce que fait `v2/js/marque.js`.
- `fond-xsmax-verrouille.png` et `fond-xsmax-accueil.png` : fonds d'écran du téléphone Caisse (iPhone XS Max, 1242 × 2688).
  Le quart du haut reste libre pour l'heure, le bas pour le dock et les boutons.
  Sur le téléphone : Photos → la photo → Partager → « Utiliser en fond d'écran ».
- Coque iPhone XS Max :
  - `coque-xsmax-impression.png` (300 dpi, 1004 × 1972 px) et `coque-xsmax-impression.pdf` (vectoriel) : le dessin seul, 85 × 167 mm
    = coque 79 × 161 mm + 3 mm de fond perdu de chaque côté ;
  - repères séparés : `coque-xsmax-reperes.png` (transparent, à poser sur le dessin), `.svg` et `.pdf` : contour de la coque (rose, coins de 9 mm),
    zone de l'appareil photo à laisser libre (en haut à gauche, 25 × 40 mm à 4 mm des bords, rose pointillé), fond perdu (bleu pointillé) ;
  - `coque-xsmax-apercu.png` : dessin et repères ensemble, pour vérifier d'un coup d'œil (ne pas l'envoyer à l'imprimeur).
  - Aucun nom de marque tierce sur la coque.

> **Vérifie les mesures avec le gabarit de l'imprimeur choisi avant de commander.** Chaque imprimeur a son propre gabarit
> (taille exacte, fond perdu, découpe de l'appareil photo) : pose le dessin sur son gabarit, garde le logo et le texte
> à l'intérieur du contour et rien d'important dans la zone de l'appareil photo.

Icônes et écrans de démarrage de l'appli : `v2/icones/` (apple-touch-icon 180, manifeste 192 et 512, maskable 512, favicon 32 et SVG,
écrans de démarrage de l'iPhone 13 mini, 16 Pro et XS Max). Pour voir la nouvelle icône : supprimer PILOT de l'écran d'accueil, puis le réajouter depuis Safari.
