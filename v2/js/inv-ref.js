// Lot 7, partie 2a : stock de référence et produits vendus ces 24 derniers mois, calculés une fois au début de l'inventaire.
// Source : tickets de caisse NF525 (action « ventes » du script, version 8 ou plus), jamais le stock StorePOS (faux, souvent négatif).
// Gardé sur le téléphone du gérant (IndexedDB) pour cet inventaire ; jamais envoyé aux inventoristes.
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { stockReference } from './inv-calcul.js';

const ms = d => new Date(d + 'T12:00').getTime();
const iso = t => { const d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const decale = (d, n) => iso(ms(d) + n * 864e5);

let REF = null; // { inv, au, source, ref: {e: n}, q30, q365, vendus24: [e] }
export const reference = () => REF;

const periodes = au => [{ cle: 'r30', du: decale(au, -29), au }, { cle: 'r365', du: decale(au, -364), au }, { cle: 'r730', du: decale(au, -729), au }];

/** Charge (ou calcule la première fois) la référence de l'inventaire `inv` : ventes arrêtées à la veille de son ouverture. */
export async function chargerReference(inv, { forcer = false } = {}) {
  if (!inv) return null;
  if (!REF || REF.inv !== inv.id) REF = await lire('invRef', null);
  if (REF && REF.inv === inv.id && !forcer && (REF.source === 'NF525' || Date.now() - REF.calcule < 3600e3)) return REF; // repli : on réessaie les tickets toutes les heures
  if (!estAdmin()) return null;
  const veille = decale(String(inv.debut || new Date().toISOString()).slice(0, 10), -1);
  let r = null;
  try {
    r = await appel('ventes', { periodes: periodes(veille) });
    if (r && r.ok && r.au && r.au < veille) r = await appel('ventes', { periodes: periodes(r.au) }); // tickets à jour au J-2
  } catch (x) { console.warn('[V2/Inventaire] référence :', x.message); r = null; }
  const P = r && r.ok && r.periodes;
  if (P && P.r30 && P.r365 && P.r730) {
    const ref = {};
    for (const e of new Set([...Object.keys(P.r30.q), ...Object.keys(P.r365.q)])) { const n = stockReference(P.r30.q[e], P.r365.q[e]); if (n > 0) ref[e] = n; }
    REF = { inv: inv.id, calcule: Date.now(), au: P.r30.au, source: 'NF525', ref, q30: P.r30.q, q365: P.r365.q, vendus24: Object.keys(P.r730.q).filter(e => P.r730.q[e] > 0) };
  } else {
    // repli sans tickets de caisse : l'export Vente PLU d'un an (moyenne mensuelle seulement, oublis sur 12 mois)
    const ref = {}, vendus = [];
    for (const o of Object.values(etat.produits)) { if (o.q > 0) { vendus.push(o.e); const n = stockReference(0, o.q * 365 / (etat.meta.ventes?.jours || 365)); if (n > 0) ref[o.e] = n; } }
    REF = { inv: inv.id, calcule: Date.now(), au: etat.meta.ventes?.au || '', source: 'export', ref, q30: {}, q365: {}, vendus24: vendus };
  }
  await ecrire('invRef', REF);
  return REF;
}
