# Données d'exemple FICTIVES pour les captures de l'Aide (session 15) : aucun produit, prix ni vente du magasin.
# Écrit /home/claude/data/aide/produits.xlsx (mêmes colonnes que l'export produits de StorePOS)
# et /home/claude/data/aide/ventes.xlsx (mêmes colonnes que l'export Vente PLU).
# Codes-barres inventés (préfixe 3000000, clé de contrôle juste) ; noms génériques sans marque.
# Usage : python3 outils/tests/aide-donnees.py
import os, openpyxl

DOSSIER = '/home/claude/data/aide'
os.makedirs(DOSSIER, exist_ok=True)

def ean(n):
    base = '300000%06d' % n
    s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(base))
    return base + str((10 - s % 10) % 10)

# libellé, département, prix TTC, prix d'achat HT, ventes sur un an, stock, fournisseur
PRODUITS = [
    ('POIS CHICHES 1KG', 'EPICERIE TAUX REDUIT', 2.95, 1.70, 420, 18, 'GROSSISTE A'),
    ('LENTILLES CORAIL 500G', 'EPICERIE TAUX REDUIT', 2.40, 1.35, 260, 12, 'GROSSISTE A'),
    ('SEMOULE MOYENNE 1KG', 'EPICERIE TAUX REDUIT', 1.95, 1.05, 510, 25, 'GROSSISTE A'),
    ('HUILE TOURNESOL 1L', 'EPICERIE TAUX REDUIT', 2.60, 1.60, 640, 30, 'GROSSISTE B'),
    ('THE VERT MENTHE 250G', 'EPICERIE TAUX REDUIT', 3.50, 1.90, 300, 15, 'GROSSISTE B'),
    ('HARISSA PIQUANTE 135G', 'EPICERIE TAUX REDUIT', 1.20, 0.62, 380, 40, 'GROSSISTE B'),
    ('DATTES DEGLET NOUR 500G', 'EPICERIE TAUX REDUIT', 4.90, 2.90, 350, 22, 'GROSSISTE A'),
    ('CONCENTRE DE TOMATE 400G', 'EPICERIE TAUX REDUIT', 1.60, 0.85, 290, 20, 'GROSSISTE A'),
    ('RIZ BASMATI 2KG', 'EPICERIE TAUX REDUIT', 5.90, 3.80, 330, 14, 'GROSSISTE B'),
    ('BOULGOUR 1KG', 'EPICERIE TAUX REDUIT', 2.20, 1.20, 150, 9, 'GROSSISTE A'),
    ('CAFE MOULU 250G', 'EPICERIE TAUX REDUIT', 3.20, 2.05, 240, 16, 'GROSSISTE B'),
    ('SUCRE EN POUDRE 1KG', 'EPICERIE TAUX REDUIT', 1.45, 0.98, 450, 35, 'GROSSISTE A'),
    ('LAIT DEMI ECREME 1L', 'CREMERIE LS TAUX REDUIT', 1.25, 0.82, 900, 48, 'GROSSISTE C'),
    ('YAOURT NATURE 1KG', 'CREMERIE LS TAUX REDUIT', 2.80, 1.75, 410, 12, 'GROSSISTE C'),
    ('BEURRE DOUX 250G', 'CREMERIE LS TAUX REDUIT', 2.95, 2.00, 220, 10, 'GROSSISTE C'),
    ('EAU MINERALE 1,5L', 'LIQUIDES TAUX REDUIT', 0.65, 0.28, 980, 60, 'GROSSISTE C'),
    ('JUS D ORANGE 1L', 'LIQUIDES TAUX REDUIT', 2.10, 1.25, 310, 18, 'GROSSISTE C'),
    ('SODA COLA 1,5L', 'LIQUIDES TAUX REDUIT', 1.90, 1.10, 700, 36, 'GROSSISTE C'),
    ('BISCUITS SABLES 300G', 'EPICERIE TAUX REDUIT', 1.75, 0.95, 360, 24, 'GROSSISTE B'),
    ('CHOCOLAT NOIR 100G', 'EPICERIE TAUX REDUIT', 1.50, 0.80, 280, 30, 'GROSSISTE B'),
    ('PATES SPAGHETTI 500G', 'EPICERIE TAUX REDUIT', 1.10, 0.55, 520, 40, 'GROSSISTE A'),
    ('OLIVES VERTES 400G', 'EPICERIE TAUX REDUIT', 2.70, 1.60, 190, 11, 'GROSSISTE B'),
    ('FARINE DE BLE 1KG', 'EPICERIE TAUX REDUIT', 1.30, 0.70, 270, 20, 'GROSSISTE A'),
    ('SEL FIN 1KG', 'EPICERIE TAUX REDUIT', 0.90, 0.40, 120, 15, 'GROSSISTE A'),
]
ENTETE_P = ['?', 'CODEBAR', 'REFERENCE', 'LIBELLE', 'CODE TVA', 'TAUX TVA', 'Département', 'Famille', 'Sous-Famille', 'Groupe', 'Sous-Groupe', 'Rayon', 'Sous-Rayon', 'Marque', 'Auteur', 'Editeur', 'Fournisseur actif', 'Ref. fournisseur', 'Type', 'Unité de vente', 'unité cmde', 'Prix achat Brut', 'Remise fournisseur', 'Cout Supp.', "Prix d'achat HT", 'PRIX1', 'Coeff.', 'Marge (€)', '% Marque', 'Début de promo', 'Fin de promo', 'Prix promotionnel', 'Stock actuel', 'Stock (valeur)', 'Stock mini', 'Stock maxi', 'PRIX 2', 'PRIX 3', 'PRIX 4']
ENTETE_V = ['Code / EAN', 'Ref. fournisseur', 'Désignation', 'Prix vente HT', 'Prix vente TTC', 'Qté\nvendue', 'Qté anti gaspi', 'Chiffre affaire\n(TTC)', 'Chiffre affaire\n(HT)', 'TVA', '% Marque', 'ratio', 'marge valeur', 'Stock actuel', 'Prix achat', 'TVA', 'Département', 'Famille', 'Sous-Famille', 'Fournisseur', 'TOT_CA_ERR', 'MARGE_VALEUR_ERR']

wp = openpyxl.Workbook(); sp = wp.active; sp.append(ENTETE_P)
wv = openpyxl.Workbook(); sv = wv.active; sv.append(ENTETE_V)
for i, (lib, dep, prix, pa, q, stock, four) in enumerate(PRODUITS, start=1):
    e = ean(i); ht = round(prix / 1.055, 6)
    ray = 'EPICERIE' if dep.startswith('EPICERIE') else 'FRAIS' if dep.startswith('CREMERIE') else 'BOISSONS'  # rayon fictif (« Réimprimer tout un rayon »)
    ligne = [1, e, None, lib, 1, 5.5, dep, None, None, None, None, ray, None, None, None, None, four, None, None, 1, 1, pa, '', '', pa, prix, round(prix / pa, 2), round(ht - pa, 2), round((ht - pa) / ht * 100, 2), None, None, '', stock, round(stock * pa, 2), '', '', '', '', '']
    sp.append(ligne)
    sv.append([e, None, lib, ht, prix, q, '', round(q * prix, 2), round(q * ht, 2), 5.5, round((ht - pa) / ht * 100, 2), 0, round(q * (ht - pa), 2), stock, pa, '5.5', dep, None, None, four, '', ''])
wp.save(DOSSIER + '/produits.xlsx')
# seconde liste, plus récente : trois fiches fictives créées en caisse (fiche d'aide « crees »)
for n, lib, prix in [(31, 'BISCUIT CHOCO', 1.90), (32, 'T', 2.50), (33, 'RIZ ROND', 2.20)]:
    r = [None] * 39; r[0] = 1; r[1] = ean(n); r[3] = lib; r[4] = 1; r[5] = 5.5; r[6] = 'EPICERIE TAUX REDUIT'; r[7] = 'CREATION CAISSE'; r[25] = prix; sp.append(r)
wp.save(DOSSIER + '/produits-2.xlsx'); wv.save(DOSSIER + '/ventes.xlsx')
print(len(PRODUITS), 'produits fictifs ->', DOSSIER, '| premier code :', ean(1), '| code inconnu pour les captures :', ean(99))
