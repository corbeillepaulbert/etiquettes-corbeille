// Décisions du gérant sur un produit (semaine 49, partie 5) : « À ne plus racheter » / « Arrêter », ou « Garder ».
// Prises depuis les produits dormants ou le bilan des nouveaux produits ; gardées sur l'appareil (IndexedDB, clé decisionsProduits).
// Le Conseil d'achat ne propose plus un produit « à ne plus racheter » (il le range dans « À ne pas prendre »).
import { lire, ecrire } from './donnees.js';

let D = {};
export async function chargerDecisions() { D = await lire('decisionsProduits', {}); }
export const decision = e => D[e] || null;
export const nePlusRacheter = e => !!D[e] && D[e].d === 'arreter';
export const decisions = () => D;

/** d : 'arreter' | 'garder' | null (retirer). Renvoie l'état d'avant, pour « Annuler ». */
export async function decider(e, d, source) {
  const avant = D[e] ? { ...D[e] } : null;
  if (d) D = { ...D, [e]: { d, source, date: new Date().toISOString() } };
  else { D = { ...D }; delete D[e]; }
  await ecrire('decisionsProduits', D);
  return avant;
}
export async function remettre(e, avant) {
  D = { ...D }; if (avant) D[e] = avant; else delete D[e];
  await ecrire('decisionsProduits', D);
}
