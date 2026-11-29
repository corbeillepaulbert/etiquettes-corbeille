# Tests de la V2 (outils de développement)

Tests de bout en bout avec Playwright (Chrome sans écran) et un Drive simulé qui exécute `apps-script/Code.gs` tel quel.
Ils ne contiennent aucun secret : la clé et l'adresse `/exec` sont factices. Aucune donnée du magasin n'est dans le dépôt.

## Préparer

1. Servir le dépôt : `python3 -m http.server 8766` depuis la racine (les tests ouvrent `http://localhost:8766/v2/`),
   ou lancer le test avec son propre petit serveur : `node outils/tests/lancer.mjs test-trois-telephones.mjs`.
2. Playwright : `/opt/npm-tools/node_modules/playwright`, Chrome : `/usr/bin/google-chrome` (à adapter si besoin).
3. Données réelles, à télécharger depuis le Drive du magasin (jamais à committer) dans `/home/claude/data/` :
   - `produits.xlsx` : dernier export produits de `APPLI ETIQUETTES CORBEILLE › EXPORTS STOREPOS` ;
   - `ventes.xlsx` : un export Vente PLU d'un an (repli) ;
   - pour NF525 : `/home/claude/nf525-test/` avec `CA_JOUR_REGLEMENTS.csv`, `CA_JOUR_MENSUELLES.csv` et `LIGNES_PAR_MOIS/LIGNES_TICKETS_AAAAMM.txt`
     (copiés de `SAUVEGARDES STOREPOS › NF525 › DONNEES_ANALYSE`) ; jamais rien de `SAUVEFISCAL`.
4. Captures d'écran dans `/home/claude/rendu/`.

## Lancer

`node outils/tests/test-nf525.mjs`, `node outils/tests/test-inventaire.mjs`, etc. Chaque test affiche ce qu'il vérifie,
puis `violations` (appels Drive interdits sur un dossier en lecture seule) et `erreurs` (erreurs JavaScript de la page) : les deux doivent être vides.
`test-script-v9.mjs` vérifie le script version 9 seul (heures, semaines, index, paires, Ramadan, décisions) sur les tickets réels ; `test-inventaire-2a.mjs` l'inventaire partie 2a (stock de référence, écarts, oublis, journal) ; `test-inventaire-2b.mjs` la partie 2b (rapport d'étape, clôture recalée avec tickets + export des jours manquants + facture lue, fichier de comptage, fermeture différée, téléphones effacés, feuilles QR lues par OpenCV).
`test-ramadan-2027.mjs` le Ramadan approfondi (magasin jour par jour recoupé avec CA_JOUR, fiche produit, calendrier de commande et budget recalculé, aide de vente Excel relue par openpyxl et recoupée avec les tickets, nouveaux produits, tuile à J-90, hors ligne) ; il demande aussi les exports « RAMADAN AAAA » seulement pour `test-ramadan-noms.mjs`.
`test-rapport-matin.mjs` le rapport du matin (cas construits : jours de fermeture, touches génériques, changement de code-barres ; puis tickets réels : CA du jour et des 7 jours recoupés avec CA_JOUR, ruptures recoupées avec les lignes de tickets brutes, nouveautés avec l'index, « Ajouter à ma liste d'achat » et « Annuler », un seul calcul par jour, hors ligne).
`test-fiche-dormants.mjs` la fiche produit enrichie (7/28/90/365 jours, courbe des 52 semaines, meilleur jour, meilleure tranche horaire avec `heuresProduits` du script version 10, dernière et première vente, hors ligne), les produits dormants (60/90 jours, « À ne plus racheter » exclu du Conseil d'achat, « Garder », « Annuler ») et le bilan des nouveaux produits, recoupés avec les lignes de tickets brutes.
`test-pilotage.mjs` l'affluence par heure (recoupée avec CA_JOUR sur 8 semaines et les mêmes semaines de l'an dernier), l'objectif (CA officiel recoupé avec CA_JOUR et les repères 2023-2025, projection, page imprimable), le classement A/B/C/D (A et D recoupés avec les lignes de tickets brutes, « Passer en Top vente » et « Annuler », ruptures A d'abord, filtre du Conseil d'achat, tri de l'inventaire), hors ligne ; il demande toutes les lignes de tickets depuis janvier 2023.
`test-panier.mjs` le panier et les produits achetés ensemble (cas construits : phrase « plus de clients ou des clients qui achètent plus » dans tous les cas, évidences mises de côté, seuils, idées ; script version 11 : taille des paniers recomptée dans les lignes brutes, résumés « #9 » refaits seulement par le déclencheur ; l'appli : mois recoupés avec les lignes brutes, première paire recoupée ticket par ticket, filtre par rayon, « Souvent acheté avec » sur la fiche, accès depuis Mon objectif, hors ligne).
`test-pertes.mjs` l'étude des pertes sur les fruits et légumes (cas construits : facture / avoir / bon de livraison ignoré, section Metro, kilos et pièces, sacs de 5 kg, fiche sûre ou rien ; puis les vraies factures Agrifresh et Metro de septembre à novembre dans un FACTURES ACHAT simulé en lecture seule, avec un doublon, un bon de livraison et un relevé à ignorer : banane, tomate et sac d'oignons recoupés avec pdftotext et les lignes de tickets brutes, seconde étude sans relire les PDF, hors ligne) ; il demande `/home/claude/data/factures/pertes/*.pdf` (factures Agrifresh et avoirs, factures Metro des 12 dernières semaines, copiées de FACTURES ACHAT, nommées `AAAA-MM-JJ_AGRIFRESH_FACTURE_<n°>.pdf`, `…_AVOIR_<n°>.pdf`, `AAAA-MM-JJ_METRO_FACTURE_<i>.pdf`) et les tickets de septembre à novembre.
`test-facture.mjs` et `test-correctifs.mjs` demandent aussi `/home/claude/data/factures/metro-2026-08-15.pdf` et `agrifresh-2026-11-20.pdf` (copiés de FACTURES ACHAT, lecture seule ; `test-facture` lit `/tmp/fac-metro.pdf`).
`test-trois-telephones.mjs` (script version 12) simule les trois téléphones (Papa 375, Moi 402, Caisse 414 points, trois bases IndexedDB) avec le faux Drive : appareils nommés et liste dans Réglages, personnes partagées sans PIN, « Qui es-tu ? » avec PIN sur Caisse, prix et planche changés en même temps, même prix changé sur deux téléphones, hors ligne puis retour (pastille), suppression contre modification dans les deux sens, « 2 prix changés aujourd'hui par Ahmed », planche imprimée avec le prénom, rayon vide (accueil, Conseil d'achat, « Remis en rayon »), messages lus / non lus par personne, produit joint, tâche cochée, photo réduite à 800 px, option qui cache les ventes, débordements, texte de 18 px et cibles de 48 px aux trois largeurs, appareil coupé (refusé même avec la clé, téléphone effacé, puis rétabli sans rien perdre). Il ne demande que `produits.xlsx` et `ventes.xlsx`.
`test-identique.mjs` vérifie que la planche d'étiquettes V2 est identique au pixel près à celle de la V1.

Certains tests datent leurs attentes (exports « des 4 dernières semaines ») : si un test échoue seulement à cause de la date, refaire ses fichiers de test.
