// Lignes des factures validées dans « Travailler une facture » (code-barres, quantité reçue, date de la facture).
// Gardées sur l'appareil du gérant pour la clôture recalée de l'inventaire (lot 7, partie 2b) : un achat reçu après
// le comptage s'ajoute à la quantité comptée. Une facture validée deux fois remplace sa première lecture (même clé).
import { lire, ecrire } from './donnees.js';
import { cleCode } from './crees-calcul.js';

let A = null;
export async function chargerAchats() { A = await lire('achatsLus', {}); return A; }
const garder = () => ecrire('achatsLus', A);
/** Toutes les factures lues : [{ cle, nom, sup, date, driveId, lignes: [[e, q, prix unitaire, taille du carton]], valide }] (prix et carton depuis la session 10). */
export const achatsLus = () => Object.values(A || {});
/** Une facture validée ; renvoie de quoi annuler (le « Annuler » de la validation). */
export async function noterAchats(cle, f) {
  if (!A) await chargerAchats();
  const avant = A[cle];
  A[cle] = { ...f, cle, valide: new Date().toISOString() }; await garder();
  return async () => { if (avant) A[cle] = avant; else delete A[cle]; await garder(); };
}

// ---------- codes-barres lus sur les factures (30/12/2026) ----------
// Toute ligne de facture qui porte un code-barres, connu ou pas : désignation, prix d'achat unitaire, fournisseur et date.
// Un produit créé en caisse n'était pas encore dans la liste de produits quand sa facture a été lue : sans cela, sa ligne serait perdue.
let CODES = null, LUES = null;
export async function chargerCodesLus() { CODES = await lire('codesFactures', {}); LUES = await lire('facturesCodesLues', {}); }
const MAX_CODES = 4000;
export async function retenirCodes(r) {
  if (!CODES) await chargerCodesLus();
  let n = 0;
  for (const x of r.lines || []) {
    const k = cleCode(x.code || x.raw || (x.how === 'ean' ? x.e : '')); if (!/^\d{8,13}$/.test(k) || !x.des || r.sup === 'AGRIFRESH') continue;
    if (CODES[k] && CODES[k].date > r.date) continue;
    CODES[k] = { des: x.des, pu: typeof x.pu === 'number' && x.pu > 0 ? x.pu : null, note: x.note || '', sup: r.sup || '', date: r.date }; n++;
  }
  const L = Object.entries(CODES); if (L.length > MAX_CODES) CODES = Object.fromEntries(L.sort((a, b) => b[1].date.localeCompare(a[1].date)).slice(0, MAX_CODES));
  if (n) await ecrire('codesFactures', CODES);
  return n;
}
/** Ce qu'une facture lue dit de ce code : { des, pu, note, sup, date }, ou null. Jamais un prix calculé autrement. */
export function codeLu(k) {
  const x = CODES && CODES[k]; if (x) return x;
  for (const f of achatsLus().slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))) { const l = (f.lignes || []).find(y => cleCode(y[0]) === k); if (l) return { des: '', pu: l[2] > 0 ? l[2] : null, note: '', sup: f.sup, date: f.date }; }
  return null;
}
export const factureLue = id => !!(LUES && LUES[id]);
export async function marquerLue(id) { if (!LUES) await chargerCodesLus(); LUES[id] = 1; await ecrire('facturesCodesLues', LUES); }
