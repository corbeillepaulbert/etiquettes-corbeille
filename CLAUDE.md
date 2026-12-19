# Étiquettes Corbeille — règles du dépôt

Appli de La Corbeille Paul Bert. Deux versions cohabitent sur le même site GitHub Pages
(`corbeillepaulbert.github.io/etiquettes-corbeille/`) :

| Version | Dossier | État |
| --- | --- | --- |
| V1 | racine (`index.html`, `sw.js`) | en production, outil quotidien du gérant. **Aucune régression tolérée.** |
| V2 « Corbeille » | `v2/` | développée par lots, en parallèle. Une seule version fait foi par tâche. |

## Cohabitation V1 / V2 (ne jamais casser)

- La V1 ne se modifie que pour la protéger ou la corriger. Toute modification de la V1 se teste d'abord sur une copie.
- `sw.js` (V1) ignore tout chemin contenant `/v2/` et ne supprime que les caches `cpb-*`.
- `v2/sw.js` ne touche qu'aux requêtes sous `/v2/` et ne supprime que les caches `cbv2-*`.
- Stockage V2 : IndexedDB `corbeille-v2` uniquement. La V2 peut **lire** les clés `cpb_*` de la V1 (même adresse) mais **n'y écrit jamais**.
- Le fichier de comptage (code-barres | quantité) reste produit par la V1 jusqu'au lot Inventaire de la V2.

## Google Drive et Apps Script (lot « liaison Drive »)

### Déploiement imposé
- Application Web Apps Script, propriété du compte Google du magasin.
- **Exécuter en tant que : moi** (le compte du magasin).
- **Qui a accès : Tout le monde.**
- C'est le seul mode compatible avec des caissiers sans compte Google ni connexion OAuth. Tout autre mode doit être justifié par écrit avant d'être proposé.

### Secret partagé, vérifié à chaque appel
- Chaque requête de l'appli est un `POST` (corps JSON envoyé en `text/plain`, pour éviter la pré-vérification CORS) contenant `cle`.
- Le script compare `cle` à la propriété de script `CLE_APPLI` (`PropertiesService.getScriptProperties()`), comparaison à temps constant. Clé absente ou fausse : réponse `{ok:false}` sans aucun détail, rien n'est lu ni écrit.
- **Le secret n'est jamais dans le dépôt** (dépôt public), ni dans une URL, ni dans un journal. Il est saisi une fois par appareil dans Réglages et rangé dans IndexedDB.
- **Rotation** : nouvelle valeur dans `CLE_APPLI`, l'ancienne dans `CLE_PRECEDENTE`, acceptée 7 jours au plus, puis supprimée. Les appareils sont mis à jour dans Réglages pendant ce délai.
- L'URL `/exec` de l'application Web n'est pas non plus dans le dépôt : elle se saisit dans Réglages.

### Mode invité (seule exception à la clé, justifiée)
- Besoin : laisser une personne scanner les produits du rayon, faire une planche d'étiquettes et l'imprimer elle-même, quelques heures, sans lui donner la clé du magasin.
- Le responsable envoie un lien `v2/#invite=<adresse /exec en base64>` (Réglages → Mode invité). L'adresse est dans le fragment : elle ne part jamais sur le réseau. **La clé n'est jamais dans le lien.**
- Deux actions seulement acceptées sans clé : `inviteDemande` (envoie un code à 6 chiffres par `MailApp` à l'adresse du compte du magasin, ou à la propriété `MAIL_ADMIN` ; 5 demandes par heure au plus ; le code n'est jamais renvoyé à l'appli) et `inviteValider` (15 minutes, 5 essais ; renvoie un jeton de session).
- Le jeton vaut 6 h. Il ouvre uniquement `ping`, `exports`, `fichier` (les produits et leurs prix, pour les étiquettes). Jamais les factures, À traiter, le cache, la liste d'achat ni les réglages. Dans l'appli, l'invité n'a que l'écran Étiquettes.
- Code et jetons gardés en empreinte SHA-256 dans les propriétés du script (aucune écriture Drive). « Arrêter les sessions invitées » (avec la clé) les supprime toutes.
- À la fin des 6 h, si le serveur refuse le jeton, ou sur « Quitter le mode invité » : l'appli efface toute la base `corbeille-v2` du téléphone invité.

### Mode inventaire (lot 7, version 6 → 7 du script)
- Le gérant ouvre l'inventaire (clé) : zones et sous-zones, liste des produits à compter réduite au code-barres et au nom (`inventaire-produits.json`, jamais de prix). Fruits et légumes, pain et produits pesés (codes 2…) exclus.
- Lien `v2/#inventaire=<adresse /exec en base64>` (jamais la clé). L'inventoriste tape son prénom et le **code du jour** (6 chiffres, affiché chez le gérant, valable 30 min pour entrer, `invCode`) : `invEntrer` (sans clé, 15 codes faux par quart d'heure au plus) renvoie un jeton valable jusqu'à minuit.
- Le jeton d'inventaire (`jetonInv`) ouvre uniquement `ping`, `invEtat`, `invProduits`, `invEnvoyer`, `invLire`. Dans l'appli, l'inventoriste n'a que les écrans de comptage.
- Chaque comptage est une ligne (id, code, quantité, sous-zone, heure, qui ; `rem` = correction d'une ligne, `ann` = annulation ; depuis la version 9, `dec` = décision du gérant : `garder` une quantité, `ok` = quantité acceptée telle quelle, `recompter`, refusée si elle vient d'un inventoriste) : rien n'est écrasé. Un fichier par téléphone dans APPLI V2 (`inv-<inventaire>-<appareil>.json`), doublons ignorés.
- Fin de journée, `invFermer` ou « Quitter l'inventaire » : l'appli efface toute la base `corbeille-v2` du téléphone de l'inventoriste.
- Feuilles QR des sous-zones (partie 2b) : le QR ne contient que l'adresse du site suivie de `#zone=<identifiant>` (jamais la clé ni l'adresse `/exec`) ; il n'agit que sur un téléphone déjà entré dans l'inventaire.
- Clôture (partie 2b, sans changement du script) : quantité importée = comptée − ventes après le comptage (tickets jour par jour, le jour du comptage pour moitié ; jours pas encore dans les tickets : export Vente PLU nommé avec ses dates) + achats reçus après le comptage (lignes des factures validées, gardées sur le téléphone du gérant, clé IndexedDB `achatsLus`). Jamais négatif (0, et le produit part dans les écarts). Fichier code-barres (texte) | quantité, une ligne par code, inconnus à part ; l'inventaire se ferme 6 secondes après (« Annuler »).

### Trois téléphones synchronisés (version 12 du script)
- Trois téléphones PILOT complets, reliés avec la clé (saisie une fois dans Réglages, jamais dans un lien ni un QR) : « Papa » (iPhone 13 mini, 375 pt), « Moi » (iPhone 16 Pro, 402 pt), « Caisse » (iPhone XS Max, 414 pt). Les téléphones d'inventaire (jeton du jour) et les invités restent hors de cette synchronisation.
- **Registre d'appareils** : chaque téléphone a un identifiant tiré au hasard (`appareilId`, IndexedDB) et un nom ; il les envoie à chaque appel avec la clé (`idAppareil`, `nomAppareil`). Le registre est dans la propriété de script `APPAREILS` (nom, premier et dernier passage, coupé), comme les sessions invitées : pas d'écriture Drive à chaque appel, date de passage réécrite au plus une fois par minute, 30 appareils au plus.
- **« Couper cet appareil »** (Réglages › Appareils connectés, action `appareilCouper`) : le script refuse ensuite cet identifiant, même avec la clé (`{ok:false, coupe:true}`), et le téléphone coupé efface toute sa base `corbeille-v2`. Justification : un téléphone perdu ou qui change de main garde la clé dans sa mémoire ; le couper l'arrête tout de suite sans changer la clé des deux autres. Limite assumée : quelqu'un qui extrairait la clé du téléphone pourrait se présenter sous un autre identifiant ; pour un téléphone perdu, couper **et** changer la clé dans la semaine (`rotationCle`). On ne peut pas couper le téléphone qu'on tient. « Rétablir » le réautorise (il faut ressaisir la clé).
- **Travail partagé** : action `partage` (versions par collection + éléments à envoyer). Liste fermée de collections (`COLLECTIONS` dans Code.gs) : prix en attente d'import (`modifs`), entrées de stock, imports faits, planche en cours, noms d'étiquette, Top vente choisis, historique des planches, étiquettes à refaire (imprimé, changements, ignorés), noms vus, dates limites (`dluo`), rayons vides (`ruptures`), réglages communs (`semaines`, `seuilTop`), personnes, messages, lectures (`lus`). La liste d'achat et les produits inconnus gardent leurs documents `liste-achat` et `inconnus` (lot 1, lot 5). Les zones d'inventaire sont déjà dans `inventaire.json`.
- Fusion élément par élément sous `LockService` : chaque élément porte `t` (date du téléphone, en ms), `par` (prénom), `app` (appareil) et `v` ou `sup` ; le plus récent gagne, une suppression est une marque datée (gardée 60 jours), rien n'est effacé sans trace. Chaque élément garde `n`, la version du fichier où il a été écrit : un téléphone ne reçoit que ce qui a changé depuis sa version (propriété `PARTAGE_V`).
- Synchronisation à l'ouverture, toutes les 15 s quand l'appli est au premier plan (5 s dans Messages), 1,5 s après chaque modification ; hors ligne, les changements attendent (`sync:attente`) et partent au retour du réseau. Pastille « À jour » / « En attente (n) » / « Hors ligne ».
- **Jamais synchronisés** : la clé, l'adresse `/exec`, les PIN (empreintes salées, restent sur le téléphone qui les a créés), le mode caisse, la personne choisie sur le téléphone, la caméra, les factures en cours de lecture, les caches de ventes.
- **Qui a fait quoi** : on choisit sur chaque téléphone qui l'utilise (personnes partagées, prénom et rôle ; sur le téléphone Caisse, les caissiers choisissent leur prénom avec leur PIN). Chaque prix changé, planche imprimée, rayon vide et message porte le prénom ; avant le fichier d'import : « 3 prix changés aujourd'hui par Ahmed », avec le détail.
- **Messages** : fil « Magasin » et messages à une personne (tous les téléphones du magasin reçoivent le fichier ; le tri est fait par l'appli). Texte, produit joint, photo (800 px, JPEG, `photo-<id>.json` dans APPLI V2, jamais ailleurs), « à faire » avec « Fait » et qui l'a coché, lu / non lu par personne, gardés 90 jours (le déclencheur oublie les messages et vide leurs photos). Pas de notification appli fermée : Apps Script ne sait pas envoyer de Web Push ; à la place pastille, bandeau à l'ouverture et « Envoyer aussi sur WhatsApp » (lien `wa.me`, rien n'est envoyé par le script).
- **Messages comme WhatsApp (version 13)** : `messages.js` (écran, menu d'un message), `vocal.js` (enregistrement et lecture), `medias.js` (photos et vocaux : file d'envoi, cache borné). Le fil est mis à jour bulle par bulle (`majFil`) : ne jamais redessiner tout l'écran pendant qu'on écrit, enregistre ou écoute. Toute écriture de `messages` ou `lus` passe par `exclusif` (synchro.js), sinon un message reçu au même moment serait pris pour une suppression.
  - **Vocaux** : MediaRecorder, audio/mp4 (AAC) sur iPhone, mono, 40 kb/s, 2 minutes au plus ; `audio-<id>.json` dans APPLI V2 (actions `audioEcrire`, `audioLire` ; type, durée et taille contrôlés par le script), jamais ailleurs, vidé après 90 jours. Rien ne part sans un geste (Envoyer, ou relâcher le doigt gardé sur le micro). « Écouté » = clé `<message>|<personne>|ecoute` dans `lus`. Sur le téléphone : 60 vocaux et 30 Mo au plus.
  - **Supprimer pour tout le monde** (ses messages ; le responsable, tous) : le contenu est remplacé par une marque datée `efface` (qui, quand), jamais un effacement sans trace ; la suppression gagne toujours contre une modification hors ligne (`fusionMessage`), seul « Annuler » la défait. La photo ou le vocal est vidé par le script (`mediaVider`, puis le déclencheur), qui choisit lui-même les fichiers d'après les messages. Le droit du responsable est contrôlé par l'appli seulement (le script ne connaît que la clé). **Supprimer pour moi** : clé locale `messagesCaches`, jamais partagée.
  - **Rythme** : 5 s quand l'écran Messages sert (arrêt 2 minutes après le dernier geste ou message, 1 000 passages en plus par jour et par téléphone au plus), sinon 15 s. Ne pas l'augmenter sans refaire le calcul du quota (20 000 appels par jour).
- **Option par téléphone** (Réglages, désactivée au départ) : ventes, factures, rapport, Achat et Réglages derrière le PIN du responsable (ouvert 15 minutes). L'équipe garde étiquettes, « Changer le prix » sur la fiche, fichier d'import, rayons vides et messages.

### Dossier FACTURES ACHAT : lecture seule absolue
- Le script **lit** FACTURES ACHAT et ses sous-dossiers : il **ne déplace rien, ne renomme rien, ne supprime rien, n'écrit rien** dans ce dossier.
- Appels autorisés sur ce dossier et son contenu : `getFolderById`, `getFoldersByName`, `getFolders`, `getFiles`, `searchFiles`, `getName`, `getId`, `getDateCreated`, `getLastUpdated`, `getMimeType`, `getSize`, `getBlob`, et depuis la version 6 `DriveApp.getFileById` + `getParents` (lectures pures : ouvrir une facture par son identifiant et vérifier qu'elle est bien sous FACTURES ACHAT, au lieu de parcourir tout le dossier, qui prenait 30 s et plus).
- Lecture d'une facture à la demande (actions `factures` et `facture`) : liste par `getFolders`/`getFiles` ; ouverture par `getFileById`, contrôle des parents (`getParents`) jusqu'à FACTURES ACHAT, contenu par `getBlob`, rien d'autre. Un identifiant hors de FACTURES ACHAT est refusé.
- Même règle pour EXPORTS STOREPOS : le script n'y fait que lister et lire les fichiers posés directement dans le dossier (pas ANCIENS).
- Même règle pour `SAUVEGARDES STOREPOS › NF525 › DONNEES_ANALYSE` (version 8) : lecture seule (`getFoldersByName`, `getFiles`, `getFilesByName`, `getName`, `getId`, `getLastUpdated`, `getBlob`) de `CA_JOUR_REGLEMENTS.csv`, `CA_JOUR_MENSUELLES.csv` et `LIGNES_PAR_MOIS/LIGNES_TICKETS_AAAAMM.txt` (Windows-1252). **`SAUVEFISCAL` (archives fiscales légales) n'est jamais ouvert.**
- Appels interdits : `moveTo`, `setName`, `setTrashed`, `createFile`, `createFolder`, `addFile`, `removeFile`, `setDescription`, `setSharing`, `setStarred`, et toute écriture équivalente via l'API Drive avancée.
- Les données de la V2 vivent dans un dossier à part, `APPLI V2`. Dext et l'expert-comptable continuent sans intervention.
- Toute revue de code du script commence par une recherche de ces appels interdits.

### Rafraîchissement
- Un déclencheur toutes les 15 minutes cherche les nouvelles factures et les place dans « À traiter ».
- La boîte À traiter a un bouton **« Rafraîchir maintenant »** qui appelle la même fonction tout de suite (verrou `LockService` pour éviter deux passages simultanés) et affiche l'heure du dernier passage.
- Quotas d'un compte gratuit : 90 min par jour de déclencheurs, 6 min par exécution, 20 000 appels sortants par jour.

## Script Apps Script

- Source : `apps-script/Code.gs` (sans aucun secret ni identifiant de dossier). Installation décrite en tête du fichier.
- Écritures du script : uniquement `createFolder` (APPLI V2 et son sous-dossier FACTURES_CACHE, une fois chacun), `createFile` et `setContent` sur les fichiers JSON de APPLI V2 (dont `FACTURES_CACHE/{idFacture}.json` et, depuis la version 8, `jours-AAAAMM.json` : ventes par jour et par code-barres, [quantité, CA TTC] ; depuis la version 9, `resume-AAAAMM.json` (heures, tickets, panier, articles par ticket, 500 paires de produits achetés ensemble), `annee-AAAA.json` (ventes par semaine, présence de chaque code-barres), `index-produits.json` (première et dernière vente, nombre de jours de vente) et `ramadan-jours.json` (Ramadan 2023 à 2026 jour par jour, 6 semaines d'avant comprises) ; depuis la version 12, `partage-<collection>.json` (travail partagé entre les téléphones) et `photo-<id>.json` (photos des messages, contenu vidé par `setContent` après 90 jours) ; depuis la version 13, `audio-<id>.json` (messages vocaux, vidés de même, et dès qu'un message est supprimé pour tout le monde)).
- Cache de lecture des factures : le script ne sait pas lire un PDF sans écrire dans le Drive (OCR de l'API Drive avancée = écriture interdite). C'est donc l'appli qui lit la facture (règles V1) et envoie fournisseur / montant / nombre de produits (`cacheEcrire`) ; le script les garde avec, pour empreinte, la date de modification du PDF, et ne les rend (`cacheLire`) que si elle n'a pas changé.
- Version du script : `ping` renvoie `version`. L'appli exige la version 4 ou plus (version 5 pour le mode invité, qui demande d'exécuter `installer()` une fois pour autoriser l'envoi d'e-mails ; version 6 : factures ouvertes par identifiant, un seul fichier par document JSON, index du cache ; version 7 : inventaire connecté ; version 8 : ventes lues dans les tickets de caisse NF525 ; version 9 : données de la semaine 49, actions `ventesJours` (120 jours au plus), `ventesSemaines` (2 ans, même semaine l'an dernier), `heures`, `statsMois`, `indexProduits`, `ramadanJours`, et décisions du gérant dans l'inventaire ; version 10 : `heuresProduits`, heures de vente de 10 produits au plus lues à la demande dans les lignes de tickets des 3 derniers mois (6 au plus), lecture seule, rien d'écrit — meilleure tranche horaire de la fiche produit ; version 11 : taille des paniers (tickets de 1, 2, 3 à 5, 6 à 10, plus de 10 articles et leur CA) ajoutée à `resume-AAAAMM.json` et renvoyée par `statsMois`, paires sur 6 mois au plus ; un résumé de la version 9 reste lisible et n'est refait que par le déclencheur, jamais pendant un appel de l'appli ; version 12 : trois téléphones synchronisés, actions `partage`, `appareils`, `appareilCouper`, `photoEcrire`, `photoLire`, registre d'appareils, messages ; version 13 : messages vocaux, suppression pour tout le monde, actions `audioEcrire`, `audioLire`, `mediaVider`) (Réglages → « Tester la connexion Apps Script »).

## Ventes : tickets de caisse NF525 (version 8)

- Les ventes viennent des lignes de tickets (copie quotidienne des archives fiscales par le PC du magasin, voir le doc du projet « passation-pilot-archives-nf525 »). L'export Vente PLU n'est plus qu'un repli, et les exports RAMADAN deviennent inutiles. L'export produits (catalogue) reste indispensable : prix d'achat, fournisseur, famille.
- Le script résume chaque mois en `jours-AAAAMM.json` et `resume-AAAAMM.json`, puis chaque année et l'index (déclencheur de 15 min, budget de 4 min, seulement les mois modifiés) ; l'action `ventes` renvoie, pour les périodes demandées par l'appli, quantité et CA par code-barres, et le CA officiel par jour (`CA_JOUR_*`, une ligne par date).
- Quantité = « quantité mesure » (kg pour les pesées), retours compris en négatif : c'est exactement la quantité de l'export Vente PLU (vérifié sur le Ramadan 2025 : 828 produits sur 828).
- Lignes de tickets : 24 champs depuis novembre 2023, 23 avant (sans le montant de TVA) ; les deux sont lues (corrigé en version 9 : la version 8 ignorait tout avant novembre 2023).
- Dernier jour complet = dernière date de `CA_JOUR_REGLEMENTS` (J-2 le matin). L'appli affiche « ventes à jour au … » et ne présente jamais un jour incomplet.
- Un export Vente PLU ne remplace jamais la référence NF525 : il est rangé comme période.

## Prix d'achat lus sur les factures

- Le moteur de lecture (`v2/js/moteur/facture.js`, repris de la V1) n'est pas modifié. Les corrections passent après lui, dans `v2/js/prix-unitaire.js` : prix d'un lot divisé par sa taille (« X 12 »), prix au kilo écrit sous la ligne Metro pour les fruits et légumes, codes de carton à 14 chiffres ramenés à l'EAN-13 du produit. Entre plusieurs prix possibles, on garde celui qui est le plus proche du prix d'achat StorePOS ; la ligne dit lequel a été pris.

## Code de la V2

- HTML, CSS et JavaScript sans framework ni étape de construction. Modules ES dans `v2/js/`, petits fichiers.
- `v2/js/moteur/` : code repris **à l'identique** de la V1 (lecture Excel, scan, étiquettes épicerie et PDF). Ne pas le réécrire : le scan est validé sur l'iPhone 13 mini du gérant, et la planche V2 doit rester identique au pixel près à celle de la V1 (même police InterE, `v2/fonts/`).
- **Lettre A/B/C/D sur les étiquettes (30/11/2026)** : la règle « planche identique au pixel près à la V1 » est vraie quand l'option « Lettre A/B/C/D sur les étiquettes » est décochée (`pagesGondole` du moteur appelé tel quel). Option cochée (par défaut, réglage commun `lettreABC`) : seuls les pixels des pastilles diffèrent (carré noir 40 × 40, coins de 7, lettre blanche InterE 900 30 px, en (470, 164) sur Standard et (470, 224) sur Top vente, repère 529 × 280), dessinées par `v2/js/etiquettes-abc.js` par-dessus les mêmes appels `labelStd` / `labelTop` / `modelOf` ; produit sans classe = aucune pastille ; le code-barres n'est jamais touché. `v2/js/moteur/etiquettes.js` et la V1 ne sont jamais modifiés. Vérifié par `outils/tests/test-etiquettes-abc.mjs`.
- **Le scan est toujours une action explicite.** Ouvrir un mode ou un écran montre l'état de la tâche (dernière fiche, planche en cours, file d'attente) avec un bouton Scanner ; la caméra ne s'allume jamais d'office.
- Écrans dans `v2/js/ecrans.js` : les mêmes fonctions servent à l'appli et au teaser (`v2/teaser/`).
- **Grand écran (iPad, Mac, session 14)** : `v2/js/grand-ecran.js` et `v2/css/grand-ecran.css`, actifs seulement au-dessus de 700 × 560 px (classe `grand` sur `<html>`) ; sur iPhone, debout ou couché, rien ne change (captures comparées au pixel près, `outils/tests/test-grand-ecran.mjs`). Navigation latérale (responsable relié seulement, jamais en caisse, invité ou inventaire), tableau de bord, liste et fiche côte à côte (`ecranMaitreDetail`, à reprendre pour le module Ventes), tableaux triables (`th()`, `data-tri-cle`) ; module Ventes : `v2/js/ventes-module.js` (calculs) et `v2/js/ventes-ecran.js` (écran `ecranVentes` dans ecrans.js), une requête `ventes` par période, cache IndexedDB `ventesModule`, ni marge ni prix encaissé, clavier (`/`, Échap, flèches, Entrée). Impression de la planche depuis le navigateur : les pages de `pagesGondole` (mêmes pixels que la V1) en PNG, 210 × 297 mm, `@page { size: A4; margin: 0 }`. Le Mac et l'iPad se relient comme un appareil de plus (nom « Mac » ou « iPad »).
- **Marque PILOT (session 18)** : logo B « Scan » (`v2/marque/pilot-logo.svg`, `v2/js/marque.js` : un id de clipPath unique par copie, sinon Safari efface le logo répété), Nuit `--marque-nuit` et Abricot `--marque-abricot` (le trait du scanner, rien d'autre de criard). La marque est sur l'icône, l'écran de démarrage, l'en-tête de l'accueil et des écrans d'entrée, la navigation latérale et la plaquette ; l'appli garde son fond clair et ses barres de mode, et la marque ne touche jamais la planche d'étiquettes. Icônes, fonds d'écran et coque : `node outils/marque/fabriquer.mjs` ; plaquette (données inventées) : `node outils/tests/lancer.mjs plaquette.mjs`.
- Couleurs, tailles et espacements : uniquement les variables de `v2/css/tokens.css`, générées depuis le système graphique « Corbeille V2 ». Texte de 18 px minimum sur iPhone et iPad, cibles de 48 px minimum (56 px pour l'action principale).
- **Aide en 4 langues (session 15)** : `v2/js/aide.js`, `v2/css/aide.css`, textes `v2/aide/{fr,ar,fa,en}.json` (un fichier par langue), structure et captures `v2/aide/fiches.json`, captures `v2/aide/captures/` refaites par `outils/tests/captures-aide.mjs` (données fictives, jamais celles du magasin). Seule l'Aide est traduite ; dans les fiches traduites, les noms des boutons restent en français (`[[Nom du bouton|traduction]]`). Une fiche ne décrit que ce qui existe dans PILOT (`test-aide.mjs` vérifie chaque nom de bouton dans le code). Arabe et persan en `dir="rtl"`. Toute fonction nouvelle qui change un écran décrit dans une fiche : mettre la fiche et ses captures à jour.
- Vocabulaire de l'interface : français simple, tutoiement, verbes d'action (« Scanner », « Ajouter à ma liste »), jamais « OK » seul.
- **Mode Achat (session 16)** : `v2/js/achat-calcul.js` (calculs purs) et `v2/js/achat.js` (données) ; quantité = max(rythme des 4 dernières semaines, mêmes semaines à venir des 3 années d'avant) jusqu'au prochain passage chez le fournisseur (`reglages.rythmes`, partagé), garde-fous rupture / vraie baisse / produit nouveau / date limite, arrondi au carton (lignes de `achatsLus` : `[code, quantité, prix unitaire, taille du carton]`). Une requête `ventes` de 13 périodes par jour (clé IndexedDB `achatHisto`), sans changer le script. Toujours dire quel chiffre a été pris et pourquoi.
- Règle métier : **aucun prix inventé**. On n'affiche que les prix enregistrés dans StorePOS ; sinon « Prix à définir ».
- Toute action qui change une donnée propose « Annuler » pendant 6 secondes.

## Tester avant de publier

1. Ouvrir `v2/` dans Safari sur l'iPhone 13 mini, l'ajouter à l'écran d'accueil.
2. Mettre à jour les ventes avec les deux exports StorePOS (produits, Vente PLU).
3. Scanner un produit en mode Achat et en mode Magasin, puis un code inconnu.
4. Couper le réseau, relancer l'appli : tout doit encore marcher.
5. Ouvrir la V1 : elle doit être inchangée, y compris hors ligne.
6. Tout nouveau fichier dans `v2/js/` va dans la liste `COEUR` de `v2/sw.js` (et `V` change) : `node outils/tests/test-cache-hors-ligne.mjs` le vérifie (sinon PILOT reste blanc hors ligne).
