# Corbeille (V2)

Adresse : `https://corbeillepaulbert.github.io/etiquettes-corbeille/v2/`

## Lot 1 — Achat et ventes, en lecture seule
- Accueil en trois modes, scan (caméra, photo, saisie, douchette).
- Fiche Achat : quantité proposée et « Pourquoi ce chiffre », ajout à la liste d'achat.
- Fiche Magasin : prix en caisse, ventes par mois, marge, et la même proposition « Si tu en reprends ».
- Données : les exports StorePOS (produits + Vente PLU) importés sur l'appareil, ou repris de l'appli actuelle.
- Rien n'est envoyé à StorePOS ni écrit dans la V1.

## Teaser
`teaser/corbeille-teaser.pdf` (21 pages, 1080 × 1920) et `teaser/corbeille-story.png` (9:16), générés depuis `teaser/index.html` et `teaser/story.html` (capture page par page). Les pages des prochains lots utilisent `teaser/maquettes.js`.
Ouverts dans Safari sur un appareil Apple, ces deux fichiers HTML affichent la vraie police de l'appli (SF Pro Rounded).

## PILOT en grand sur iPad et Mac (session 14)

- **Mac** : ouvrir l'adresse de PILOT (`…/etiquettes-corbeille/v2/`) dans Safari, puis menu **Fichier › Ajouter au Dock**. PILOT s'ouvre alors dans sa propre fenêtre, sans barre d'adresse.
- **iPad** : Safari, bouton **Partager › Sur l'écran d'accueil**.
- Puis, une seule fois : **Réglages › Liaison avec le Drive** (adresse `/exec` et clé), et le nom de l'appareil (**Mac** ou **iPad**). L'appareil apparaît dans « Appareils connectés » et reçoit le travail partagé comme les trois téléphones.
- Au-dessus de 700 px de large (et 560 px de haut) : navigation à gauche, tableau de bord, liste et fiche côte à côte, tableaux triables ; 3 colonnes à partir de 1180 px. Sur iPhone, rien ne change.
- Clavier du Mac : `/` chercher (nom ou code-barres tapé ou collé, puis Entrée), Échap fermer, ↑ ↓ dans les listes, Entrée ouvrir.
- Étiquettes : **Imprimer** ouvre la fenêtre d'impression avec la planche telle qu'elle sort de la V1. Choisir papier A4, échelle 100 % (« Taille réelle »), sans en-têtes ni pieds de page.
