# Corbeille V2 (PILOT) — feuille de route

Mise à jour du 06/12/2026 (semaine 49, session 16 : mode Achat amélioré). Chaque lot s'utilise seul ; la V1 reste en production tant que la V2 ne la remplace pas.

## Fait

| Lot | Contenu | PR |
| --- | --- | --- |
| 1 | Liaison Drive (Apps Script, À traiter, exports StorePOS automatiques, liste partagée) | #1, #2 |
| 2a | Étiquettes épicerie, planche A4 identique à la V1, planche par défaut, PDF sur Mac | #3, #7 |
| 2c | Travailler une facture : lecture, écarts de prix d'achat, prix de vente suggéré, écriture des prix et du stock (fichiers d'import) | #4, #6 |
| 3 (partie) | À traiter en file d'attente : onglets, 3 factures en cours, cache des montants, diagnostics | #8 |
| — | Mode invité pour les étiquettes (code par e-mail, session de 6 h) | #9 |
| 2b | Affiches fruits et légumes, 4 formats identiques à la V1 | #10 |
| 5 | Produits inconnus (file partagée, OpenFoodFacts, création de fiche mode 3) et mode caisse avec PIN | #12 |
| 6 | Conseil d'achat par fournisseur ; exports datés demandés avec leurs dates exactes | #13 |
| 9-12 | Étiquettes à refaire, noms d'étiquette, prix à revoir, point de la semaine (Vente PLU des 7 derniers jours à la place d'un export « CA par jour ») | lots 9 à 12 |
| NF525 | Ventes lues dans les tickets de caisse (script v8) : fiches, Conseil d'achat, Ramadan et point de la semaine sans export Vente PLU ; CA du dernier jour à l'accueil, comparé à l'an dernier | branche v2-nf525 |
| 9 (script) | Script version 9 : heures, ventes par semaine sur 2 ans avec N-1, index des produits (première et dernière vente), ventes jour par jour (120 jours), paires de produits, Ramadan jour par jour ; correctif des tickets d'avant novembre 2023 | v2-semaine-49 |
| 7 (2a) | Inventaire : stock de référence (tickets), onglets Zones / Écarts / Oublis / Journal, décisions du gérant (« Garder », « Faire recompter », « Faire chercher ») | #22 |
| 7 (2b) | Inventaire : rapport d'étape (soir ou matin), clôture recalée (ventes après le comptage, factures lues), fichier de comptage pour StorePOS, fermeture différée, QR des sous-zones | v2-semaine-49 |
| 8 | Mode Ramadan : Ramadan à Ramadan depuis 2023, tendance, dates limites, tuile à J-30 | #15 |
| NF525 (suite) | Rapport du matin : CA du dernier jour complet et des 7 jours comparés à l'an dernier et aux 4 semaines d'avant, clients et panier, ruptures probables (« Ajouter à ma liste d'achat »), ce qui monte / baisse, nouveaux produits, 3 alertes au plus ; résumé d'une ligne à l'accueil ; calculé une fois par jour, lisible hors ligne | v2-semaine-49 |
| 8 (suite) | Ramadan 2027 approfondi : magasin jour par jour (démarrage des achats, premiers jours, week-ends, 10 derniers jours, veille de l'Aïd, détail par année), fiche Ramadan d'un produit (petite courbe par année, parts début / milieu / fin), calendrier de commande par fournisseur (première commande, réassorts selon la date limite, budget au prix d'achat du catalogue), aide de vente Excel par fournisseur, nouveaux produits à tester, tuile dès J-90 | v2-semaine-49 |
| NF525 (suite) | Fiche produit enrichie (Magasin et Achat) : ventes 7 / 28 / 90 / 365 jours, courbe des 52 semaines avec l'an dernier, meilleur jour, meilleure tranche horaire (script version 10), dernière et première vente, gardée pour le hors-ligne ; produits dormants (60 et 90 jours, classés par prix d'achat × stock) ; bilan des nouveaux produits (30 premiers jours contre la famille) ; « À ne plus racheter » / « Arrêter » retirés du Conseil d'achat, « Garder », « Annuler » | v2-semaine-49 |
| NF525 (suite) | Affluence par heure (8 semaines, jour × heure en CA ou clients, heures pleines et creuses, comparée aux mêmes semaines de l'an dernier) ; Mon objectif (CA officiel sur 12 mois glissants et croissance, années 2023 → aujourd'hui, mois par mois, projection de fin d'année présentée comme telle, page imprimable « Mon magasin en chiffres », aucune valeur du fonds calculée) ; classement A/B/C/D (CA, régularité, marge si prix d'achat, tendance sur un an ; une ligne d'explication ; ruptures A d'abord, « Passer en Top vente », recomptage A d'abord, filtre du Conseil d'achat) | v2-semaine-49 |
| NF525 (suite) | Clients et panier (24 mois : tickets, panier moyen, articles par ticket, part des paniers de 1 ou 2 articles, taille des paniers avec leur part du CA ; phrase « plus de clients ou des clients qui achètent plus » sur 12 mois et sur les 3 derniers mois) ; produits achetés ensemble (3 derniers mois, sans pain, sacs, touches « divers » ni produits présents dans plus d'un ticket sur 10 ; « X fois sur 10 » ; filtre par rayon ; tri fréquents / étonnants ; une idée par paire) ; « Souvent acheté avec » sur la fiche ; script version 11 (taille des paniers) | v2-semaine-49 |
| Étude | Pertes fruits et légumes (estimation, pas encore une fonction) : 12 semaines de factures Agrifresh et Metro lues sur le téléphone, rapprochées des ventes en caisse produit par produit ; semaine par semaine, 10 plus grosses pertes, « à vérifier » (presque pas vendus sous leur fiche), « vendu plus qu'acheté », lignes sans fiche sûre, unités pas comparables, touches « divers » | v2-semaine-49 |
| Téléphones | Trois téléphones synchronisés (script version 12) : appareils nommés (Papa, Moi, Caisse) avec identifiant, appareils connectés et « Couper cet appareil » ; travail partagé fusionné élément par élément (prix en attente, planche, étiquettes à refaire, noms, dates limites, rayons vides, réglages communs, personnes, messages ; liste d'achat et inconnus comme avant), à l'ouverture, toutes les 15 s et après chaque modification, hors ligne puis au retour ; pastille « À jour » / « En attente » ; qui utilise le téléphone (PIN pour l'équipe sur Caisse), prénom sur chaque prix, planche, rupture et message, « 3 prix changés aujourd'hui par Ahmed » avant le fichier d'import ; « Changer le prix » sur la fiche ; Messages (fil Magasin et à une personne, produit joint, photo 800 px, à faire avec « Fait », lu / non lu, 90 jours, WhatsApp) ; « Rayon vide » (rapport du matin, Conseil d'achat, accueil) ; option « ventes, factures et rapport derrière le PIN du responsable » | v2-semaine-49 |
| Grand écran | PILOT en grand sur iPad et Mac (rien ne change sur iPhone, vérifié au pixel près) : 2 colonnes de 700 à 1179 px, 3 colonnes à partir de 1180 px ; navigation latérale fixe (icônes sur iPad portrait, noms au-dessus de 1180 px) à la place des tuiles, recherche toujours visible (nom, code-barres tapé ou collé) ; accueil en tableau de bord (chiffres clés, rapport du matin, messages non lus, liste d'achat, à faire) ; Magasin et Achat en liste triable à gauche et fiche à droite ; Conseil d'achat et liste d'achat en tableaux triables (produit, fournisseur, quantité, pourquoi) ; étiquettes : liste à gauche, planche à droite, « Imprimer » depuis le Mac (A4 sans marge, échelle 100 %, mêmes pixels que la V1) ; inventaire : zones et écarts côte à côte ; À traiter : facture ouverte à droite de la liste ; clavier (/ Échap ↑ ↓ Entrée), survol, texte sélectionnable ; Mac et iPad reliés comme un appareil de plus (« Mac », « iPad ») | v2-semaine-49 |
| Ventes | Module Ventes (sans changer le script) : Jour, Semaine, Mois, Année ou « Du … au … », flèches ‹ ›, toujours arrêté au dernier jour complet ; comparaison à la période d'avant ou à l'an dernier (mêmes jours de la semaine pour Jour et Semaine) ; CA des clôtures, clients, panier moyen, produits différents vendus, écart en € et en % ; produit par produit (quantité, kg pour les pesées, CA TTC, part, écart), tri CA / quantité / hausse / baisse / nom, filtres rayon, famille, département, fournisseur, recherche, fruits-légumes-pain, en hausse / en baisse ; regroupement par département, famille ou fournisseur ; fiche du produit sur la période ; export Excel ; 50 lignes puis « Voir plus » ; une requête « ventes » par période, gardée sur le téléphone (hors ligne) ; tuile sur l'accueil, carte « Ventes à jour au … », navigation du grand écran | v2-semaine-49 |
| Aide | Aide intégrée en 4 langues (français, arabe, persan « فارسی / دری », anglais), seule l'Aide est traduite : bouton « ? » dans la barre de chaque écran (Caisse et inventaire compris), « Aide » à côté de « Bonjour » et dans la navigation du grand écran ; 12 fiches courtes (titre-verbe, 3 à 6 étapes, une capture réelle de PILOT par étape avec le bouton entouré, « Quand c'est réussi ») : scanner et lire un prix, planche d'étiquettes, changer un prix de vente (fichier d'import du gérant), refaire une étiquette, produit inconnu en caisse, rayon vide, messages (produit, photo, tâche), prénom et code sur le téléphone Caisse, compter pendant l'inventaire, sans réseau, « Annuler », à qui demander ; « Pour cet écran » d'abord ; seulement les fiches de ce que le téléphone sait faire (mode caisse, invité, inventaire) ; arabe et persan de droite à gauche, noms des boutons en français avec la traduction à côté ; langue gardée par téléphone et par personne (synchronisée avec les personnes) ; « Traduction à faire relire » et « Signaler une erreur de traduction » (message au responsable, « Annuler ») ; « Découvrir PILOT en 1 minute » (scanner, étiquettes, prix) proposé à la première ouverture, rejouable ; textes dans v2/aide/fr.json, ar.json, fa.json, en.json ; captures (données fictives) refaites par outils/tests/captures-aide.mjs ; marche hors ligne | v2-semaine-49 |
| Achat | Mode Achat amélioré (sans changer le script) : quantité = le plus haut entre le rythme des 4 dernières semaines et les mêmes semaines à venir des 3 années d'avant (tickets, la plus haute des trois, Ramadan signalé), jusqu'au prochain passage chez le fournisseur ; garde-fous : rupture probable (rythme d'avant, en tête du Conseil, dernière facture lue où il apparaît), vraie baisse (années d'avant ignorées), produit nouveau (rythme seul), date limite (plafond, « à prendre plus souvent ») ; la fiche et le Conseil disent quel chiffre a été pris et pourquoi, années par année ; arrondi au carton (taille du lot lue sur les factures validées) ; rythme par fournisseur (chaque semaine à toutes les 4 semaines, partagé entre les téléphones) et ce que change un rythme plus long (unités en plus par passage, produits à date limite courte) ; dormants et « à ne plus racheter » hors du Conseil, réaffichables ; ruptures probables, rayons vides et produits A en tête ; 3 derniers prix d'achat lus sur les factures ; bandeau du Ramadan 60 jours avant | v2-semaine-49 |
| — | Correctifs de la fiche de tests du 21/11 : prix unitaires Metro (lots, prix au kilo, cartons), À traiter plus rapide (script v6), « Traitée » qui ne disparaît plus, zoom aux doigts, étiquettes au doigt, tuile Fruits et légumes, factures Agrifresh dans les affiches | #16 |

## À tester sur l'iPhone (avant toute suite)

- Les lots 2b, 5, 6 et 8 n'ont été testés que dans Chrome avec un faux Drive.
- Exports à déposer dans EXPORTS STOREPOS, dates dans le nom du fichier : Vente PLU de chaque Ramadan (23/03 → 20/04/2023, 11/03 → 09/04/2024, 01/03 → 29/03/2025, 18/02 → 19/03/2026) et des 4 et 8 dernières semaines.
- Conseil d'achat : deux choix par défaut à confirmer (usage chez soi la veille comme sur place ; « À ne pas prendre » = aucune vente sur 8 semaines ou baisse de plus de 70 %).

## Trois modes (décision du 21/11/2026)

| Mode | Pour qui | Ce qu'il ouvre |
| --- | --- | --- |
| **Gérant** | le responsable, avec la clé du magasin | tout : factures, À traiter, achats, Ramadan, imports StorePOS, réglages |
| **Caisse** | l'appareil posé à la caisse, caissiers identifiés par PIN | scan → nom et prix ; produit inconnu → signalé ; sortie avec le PIN du responsable (fait, lot 5) |
| **Invité** | une personne venue aider, session de 6 h ouverte par un code envoyé au responsable | les étiquettes (fait) et **l'inventaire connecté** (lot 7) ; jamais les prix d'achat, les factures ni les réglages |

## Lot 7 — Inventaire connecté (mode invité)

- **Le jour J** : le responsable ouvre une session d'inventaire ; il envoie le lien d'invitation à tous les inventoristes, chacun entre son prénom et le code. Tout le monde compte en même temps, chacun sur son téléphone.
- **Compter** : on choisit sa zone (rayon), on scanne, on tape la quantité. Chaque comptage est une ligne à part (qui, quand, zone, produit, quantité) : un produit peut être compté deux fois (deux rayons, deux personnes) sans rien écraser. Hors ligne, les comptages attendent sur le téléphone et partent dès le retour du réseau.
- **Corriger** : un inventoriste voit les comptages des autres sur sa zone et peut en corriger un ; la correction est une nouvelle ligne qui remplace la précédente, avec son nom. L'historique reste visible pour le responsable.
- **Écarts** : le responsable voit en direct l'avancement par zone, les produits comptés deux fois avec des quantités différentes, et ceux qui ne sont pas encore comptés ; il tranche d'un geste.
- **Clôture** : le responsable valide ; l'appli fabrique le fichier de comptage (code-barres | quantité, même format que la V1) pour StorePOS. Les sessions invitées s'arrêtent.
- **Technique** : comptages envoyés par petits paquets dans le Drive (APPLI V2), fusion sans perte (une ligne par comptage, jamais un total écrasé) ; Apps Script tient la charge (20 000 appels par jour, verrou par écriture). À tester avec 5 téléphones avant le jour J.
- **Prérequis** : le mode invité gagne un second usage (« Inventaire ») choisi par le responsable au moment d'inviter ; le fichier de comptage de la V1 reste la référence jusqu'à ce que celui-ci soit validé.

## Reste à faire, dans l'ordre

| Lot | Contenu | État |
| --- | --- | --- |
| 9 | **Étiquettes intelligentes** : l'appli retient le prix imprimé de chaque étiquette ; à chaque export produits, « N étiquettes à refaire » avec la planche prête. Ajout automatique des prix changés par une facture, des fiches créées et des passages en (ou hors) « Top vente ». | fait (lots 9 à 12) |
| 10 | **Refonte du nom produit** : nom court et lisible pour l'étiquette (produit, marque, poids), proposé depuis le nom en caisse et OpenFoodFacts, validé d'un geste, repris sur toutes les étiquettes. | fait (lots 9 à 12) |
| 11 | **Propositions de changement de prix** : après une facture, les hausses de prix d'achat avec le prix suggéré (règle V1) ; sur tout le catalogue, les produits sous 25 % de marge, classés par manque à gagner ; « Prendre » par ligne, un seul fichier d'import, étiquettes ajoutées. | fait (lots 9 à 12) |
| 12 | **Point hebdo sur 7 jours glissants** : achats des 7 jours (factures du Drive, sans export) ; ventes des 7 jours avec un seul petit export par semaine (chiffre d'affaires par jour, demandé le lundi avec ses dates) ; meilleures ventes du dernier gros export, date affichée ; à faire de la semaine (factures, inconnus, étiquettes à refaire, prix à revoir). | fait (lots 9 à 12) |
| 3 (fin) | Réception : factures des grossistes en libre-service (Metro, Promocash) reconnues | à faire |
| 4 | Fichier d'import StorePOS complet (modes 1/2/3 pour toutes les fiches, pas seulement les inconnus) | à faire |
| — | PILOT dans l'appli : nom, icône, couleur indigo (si validé) | à décider |
| 7 | **Inventaire connecté en mode invité** (voir plus haut) | fait (parties 1, 2a et 2b) ; reste : essai à 5 téléphones, puis l'inventaire de décembre |
| — | Bascule : la V2 remplace la V1 à la racine, copie de la V1 gardée quelques semaines | après les tests iPhone |

Ramadan, choix à confirmer par le gérant : les 3 semaines d'avant restent au rythme normal (Conseil d'achat), seule la dernière semaine avant entre dans la première commande ; réception « au plus tard » la veille de chaque moment (délai de livraison du fournisseur à ajouter) ; un produit sans vente pendant le dernier Ramadan ou depuis un an n'est plus proposé.

Grand écran, choix à confirmer par le gérant : la navigation latérale n'apparaît que pour le responsable relié (pas en caisse, invité ni inventaire) ; au Mac, le bouton Scanner reste mais en bouton secondaire ; une feuille de saisie s'ouvre en fenêtre au centre ; Échap sur une fiche revient à la liste, puis au tableau de bord ; les chiffres du tableau de bord sont ceux de l'accueil iPhone (rien de nouveau calculé). Le module Ventes n'existait pas encore : la liste et la fiche côte à côte servent pour l'instant à Magasin et Achat.

Module Ventes, choix à confirmer par le gérant : semaine du lundi au dimanche ; « période d'avant » de même longueur (mois en cours du 1er au même jour du mois d'avant) ; « l'an dernier » = 364 jours plus tôt pour Jour et Semaine, mêmes dates pour Mois, Année et « Du … au … » ; CA du haut = clôtures de caisse (CA_JOUR), la liste = lignes de tickets (la petite différence = lignes sans code-barres) ; avant les 800 derniers jours, les clôtures ne sont pas renvoyées par le script : CA des tickets des deux côtés, sans clients ni panier ; « fruits, légumes et pain » = départements FRUITS / LEG. / BOULANGERIE ou familles FRUITS / PAIN ; les 30 dernières périodes consultées restent sur le téléphone. Grand écran : même écran en pleine largeur, liste sur plusieurs colonnes (pas de liste et fiche côte à côte pour l'instant).

Aide, à faire par l'équipe et le gérant : faire relire l'arabe (caissier principal) et le persan (référent terrain) avec le bouton « Signaler une erreur de traduction » ; corriger les textes dans v2/aide/ar.json et fa.json (rien d'autre à toucher). Choix à confirmer : chiffres occidentaux en arabe (comme en Tunisie), chiffres persans pour les numéros d'étape en persan, prix et codes toujours comme à l'écran ; la carte « Découvrir PILOT » n'apparaît plus après « Plus tard » ou la fin des 3 écrans (par téléphone) ; une erreur signalée sans liaison au Drive (invité, inventaire) reste dans une file du téléphone (`aideErreurs`).

Idée de la maquette non retenue pour l'instant : dates courtes (alerte 10 jours avant la date limite).

## Semaine 49 (une partie par session)

| Jour | Partie | État |
| --- | --- | --- |
| Sam 28/11 | Script version 9 (toutes les données de la semaine) + inventaire 2a | fait |
| Dim 29/11 | Inventaire 2b : rapport d'étape, clôture recalée, fichier de comptage, QR des sous-zones | fait |
| Lun 30/11 | Ramadan 2027 approfondi (ramadanJours) | fait |
| Mar 01/12 | Rapport du matin, ruptures probables, nouveaux produits (ventesJours, indexProduits) | fait |
| Mer 02/12 | Fiche produit enrichie (ventesSemaines, heuresProduits : script version 10), produits dormants, bilan des nouveaux produits | fait |
| Jeu 03/12 | Affluence par heure (heures), suivi de l'objectif, classement A/B/C/D | fait |
| Ven 04/12 | Panier et produits achetés ensemble (statsMois avec paires, script version 11 pour la taille des paniers) | fait |
| Sam 05/12 | Pertes sur les fruits et légumes (étude) + remarques du gérant (aucune en commentaire) | fait |
| Sam 05/12 (soir) | Trois téléphones synchronisés, messages entre eux, rayons vides (script version 12) | fait |
| Dim 06/12 (1 h) | PILOT en grand sur iPad et Mac | fait |
| Dim 06/12 (3 h) | Module Ventes (aucune remarque du gérant en commentaire des PR) | fait |
| Dim 06/12 (4 h 30) | Aide en 4 langues (français, arabe, persan, anglais) ; aucune remarque du gérant en commentaire des PR | fait |
| Dim 06/12 (6 h) | Mode Achat amélioré (aucune remarque du gérant en commentaire des PR) | fait |
| Dim 06/12 | 9 h 17 fiche de tests et correctifs, 11 h 20 habillage PILOT (refaire alors les captures de l'Aide : `node outils/tests/lancer.mjs captures-aide.mjs`) | à faire |

Dormants et nouveaux produits, choix à confirmer par le gérant : décisions gardées sur le téléphone du gérant (pas partagées) ; dormants sans fruits et légumes, pain ni touches « divers », « jamais vendu » = aucune vente depuis juillet 2022 ; nouveau produit comparé à la médiane des produits de sa famille vendus depuis plus d'un an et encore ces 60 derniers jours (« Ne prend pas » sous un tiers, « Départ lent » sous deux tiers, « Très bon départ » au-dessus d'une fois et demie) ; meilleur jour seulement s'il dépasse les autres de 15 %.

Rapport du matin, choix à confirmer par le gérant : rupture probable = vendu au moins 8 jours d'ouverture sur 10 pendant les 28 derniers jours, puis plus rien depuis 3 jours d'ouverture (un jour sans clôture = magasin fermé) ; quantité proposée pour la liste = une semaine de ventes habituelles ; « ça monte / ça baisse » = au moins 6 ventes par semaine et un écart d'au moins 50 % ; les touches génériques (EPICERIE TAUX REDUIT, FRUITS DIVERS…) ne sont jamais analysées ; deux libellés proches dont l'un s'effondre et l'autre monte sont signalés comme « sans doute un nouveau code-barres ».

Affluence, objectif et classement, choix à confirmer par le gérant : affluence = moyenne par jour d'ouverture des 8 dernières semaines, heures gardées si au moins un client par semaine, heures creuses sans la première ni la dernière heure ; objectif calculé sur le CA officiel des clôtures (les lignes de tickets oublient environ 0,4 % du CA : lignes sans code-barres), projection = CA depuis le 1er janvier + mêmes jours restants de l'an dernier × la progression depuis le 1er janvier ; classement : score = 45 % rang du CA sur 90 jours + 35 % régularité + 20 % rang de la marge en euros (le CA la remplace sans prix d'achat), A = score ≥ 0,70 et vendu au moins 2 jours sur 5 (≈ 70 produits), B ≥ 0,50, C le reste, D = aucune vente depuis 90 jours (hors fruits et légumes, pain, services) ; un A dont les ventes ont baissé de plus de moitié sur un an passe en B, un C qui double passe en B ; nouveaux produits (moins de 30 jours) pas classés.

Panier et produits achetés ensemble, réglages à choisir par le gérant (première version) : comparaison principale sur 12 mois (les 3 derniers mois en second) ; évidence = produit dans plus d'un ticket sur 10, plus le pain, les sacs de caisse et les touches « divers » ; une paire montrée si au moins 6 tickets ensemble en 3 mois et 2 fois plus souvent que d'habitude ; lot proposé quand chacun est avec l'autre au moins 3 fois sur 10 (jamais de prix proposé).

Pertes fruits et légumes, à décider par le gérant : en faire une vraie fonction ou pas. Ce qui est fiable : kilos achetés Agrifresh (montant ÷ prix au kilo de la facture, avoirs déduits), kilos Metro (montant ÷ « prix au kg » de la facture), kilos vendus (tickets). Ce qui limite : beaucoup de fruits et légumes passent en caisse sur « FRUITS DIVERS AU KILO » (environ 1 900 € en 12 semaines) ; leurs achats (clémentine, raisin red globe, pomme de terre en vrac, figues…) ne peuvent pas être comparés. Condition pour une vraie fonction : vendre chaque fruit et légume sous son propre code. Réglages de l'étude : plus de 70 % de perte = « à vérifier » (hors totaux) ; vendu 15 % de plus qu'acheté = achats manquants (hors totaux).

Trois téléphones, à tester avec deux téléphones côte à côte puis à décider par le gérant : messages à une personne visibles par l'appli de chaque téléphone du magasin (le tri est fait à l'affichage, pas de chiffrement par personne) ; la plus récente modification gagne selon l'heure du téléphone (garder les trois iPhones à l'heure automatique) ; une suppression est oubliée après 60 jours (un téléphone éteint plus longtemps pourrait faire revenir un élément supprimé) ; les décisions sur les dormants et les nouveaux produits restent sur le téléphone du gérant (choix du 02/12) ; le mode caisse à écran unique reste disponible mais n'est plus imposé au téléphone Caisse. Pas de notification appli fermée (Apps Script ne sait pas envoyer de Web Push).

Mode Achat, choix à confirmer par le gérant : « mêmes dates » = même jour du calendrier en 2025, 2024 et 2023 (pas le même jour de la semaine), semaine par semaine à partir d'aujourd'hui ; une année où le produit n'était pas encore vendu ne compte pas ; vraie baisse = 4 dernières semaines sous la moitié des mêmes semaines l'an dernier (au moins 4 vendus l'an dernier) ; rupture probable pour l'achat = vendu au moins 6 jours d'ouverture sur 10, puis plus rien depuis 4 jours d'ouverture (plus large que le rapport du matin) ; dormant = plus vendu depuis 60 jours ; arrondi au carton supérieur sauf s'il dépasse la date limite ou 1,5 fois le besoin (alors un carton de moins si ça couvre 80 % du besoin, sinon à l'unité) ; rythme de départ de chaque fournisseur = l'ancien réglage « Tu fais tes achats » (chaque semaine) : le Conseil couvrait un mois pour l'épicerie, il couvre maintenant le rythme choisi, à régler fournisseur par fournisseur ; la taille du carton et les prix d'achat ne sont connus que pour les factures validées à partir de maintenant (lignes gardées sur le téléphone du gérant).

À faire en janvier : **stock après inventaire**. Une fois l'inventaire de décembre importé dans StorePOS, le stock devient fiable : le mode Achat pourra retirer le stock en rayon de la quantité proposée (aujourd'hui calcul sur les ventes seules, décision du 17/11) et le Conseil dire « il t'en reste pour N jours ».

## Suite NF525 (après validation sur l'iPhone)

## Critères de succès

1. Le gérant (iPhone 13 mini) fait seul chaque tâche du lot, sans aide.
2. Aucune régression de la V1, en ligne et hors ligne.
3. Aucun prix inventé ; aucune écriture dans StorePOS sans le geste du gérant ; FACTURES ACHAT jamais modifié.
4. Une facture se traite en moins de 2 minutes.
5. Moins de visites fournisseurs (cible Metro et Promocash : une par mois au lieu d'une par semaine), sans produit périmé.
6. **Capacité à anticiper les pics de vente saisonniers sans rupture de stock.**
7. Plus aucune étiquette au mauvais prix en rayon.
