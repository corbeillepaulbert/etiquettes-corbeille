// Données d'exemple INVENTÉES pour la plaquette (session 18) : aucun produit, prix, vente ni chiffre du magasin.
// La plaquette peut être montrée à n'importe qui. Noms génériques sans marque, codes-barres fictifs (préfixe 3000000, clé juste).
export const META = { jours: 365 };
const ean = n => { const b = '300000' + String(n).padStart(6, '0'); const s = [...b].reduce((t, c, i) => t + +c * (i % 2 ? 3 : 1), 0); return b + (10 - s % 10) % 10; };
export const LAIT_FERMENTE = { e: ean(21), lib: 'LAIT FERMENTE 1L', prix: 1.90, pa0: 1.10, tva: 5.5, q: 720, ray: 'FRAIS', dep: 'CREMERIE' };
export const YAOURT = { e: ean(22), lib: 'YAOURT NATURE 1 KG', prix: 2.80, pa0: 1.95, tva: 5.5, q: 460, ray: 'FRAIS', dep: 'CREMERIE' };
export const POIS_CHICHES = { e: ean(1), lib: 'POIS CHICHES 1KG', prix: 2.95, pa0: 1.70, tva: 5.5, q: 420, ray: 'EPICERIE', dep: 'EPICERIE' };
export const SEMOULE = { e: ean(3), lib: 'SEMOULE MOYENNE 1KG', prix: 1.95, pa0: 1.05, tva: 5.5, q: 510, ray: 'EPICERIE', dep: 'EPICERIE' };
export const HUILE = { e: ean(4), lib: 'HUILE TOURNESOL 1L', prix: 2.60, pa0: 1.60, tva: 5.5, q: 640, ray: 'EPICERIE', dep: 'EPICERIE' };
export const THE = { e: ean(5), lib: 'THE VERT MENTHE 250G', prix: 3.50, pa0: 1.90, tva: 5.5, q: 300, ray: 'EPICERIE', dep: 'EPICERIE' };
export const HARISSA = { e: ean(6), lib: 'HARISSA PIQUANTE 135G', prix: 1.20, pa0: 0.62, tva: 5.5, q: 380, ray: 'EPICERIE', dep: 'EPICERIE' };
export const DATTES = { e: ean(7), lib: 'DATTES DEGLET NOUR 500G', prix: 4.90, pa0: 2.90, tva: 5.5, q: 350, ray: 'EPICERIE', dep: 'EPICERIE' };
export const EAU = { e: ean(16), lib: 'EAU MINERALE 1,5L', prix: 0.60, pa0: 0.28, tva: 5.5, q: 980, ray: 'BOISSONS', dep: 'LIQUIDES' };
export const OIGNON = { e: ean(30), lib: 'SAC 5KG OIGNON', prix: 4.20, pa0: 3.10, tva: 5.5, q: 600, ray: 'FRUITS ET LEG.', dep: 'FRUITS ET LEG.' };
export const ETIQUETTES = [POIS_CHICHES, HUILE, { ...THE, top: true }, { ...EAU, top: true }, { ...LAIT_FERMENTE, top: true }, { ...YAOURT, top: true }];
export const MENTION = 'Exemple : produits et chiffres inventés.';
