// Lignes des factures validées dans « Travailler une facture » (code-barres, quantité reçue, date de la facture).
// Gardées sur l'appareil du gérant pour la clôture recalée de l'inventaire (lot 7, partie 2b) : un achat reçu après
// le comptage s'ajoute à la quantité comptée. Une facture validée deux fois remplace sa première lecture (même clé).
import { lire, ecrire } from './donnees.js';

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
