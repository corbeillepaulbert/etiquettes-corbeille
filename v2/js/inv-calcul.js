// Lot 7 : règles de l'inventaire connecté, sans écran (testables seules). Voir la fiche « Lot 7 — Inventaire connecté ».
// Chaque comptage est une ligne { id, e, q, z, t, qui, rem?, ann? } : on n'écrase jamais rien.
//  - rem = id d'une ligne que celle-ci corrige (l'ancienne reste dans l'historique, barrée) ;
//  - ann = id d'une ligne annulée (« Annuler » dans les 6 secondes) ;
//  - e = FIN (« 0000 ») : la sous-zone z est finie pour cette personne ;
//  - dec = décision du gérant (partie 2a) : « garder » q dans la sous-zone z, « ok » (quantité totale acceptée, z vide),
//    « recompter » (dans z, ou partout si z est vide). Une décision est une ligne de plus : rien n'est écrasé.
export const FIN = '0000';

const mortes = toutes => { const m = new Set(); for (const l of toutes) { if (l.ann) m.add(l.ann); if (l.rem) m.add(l.rem); } return m; };
/** Comptages encore valables : ni annulés, ni remplacés par une correction (sans les décisions ni les « J'ai fini »). */
export function lignesActives(toutes) {
  const morte = mortes(toutes);
  return toutes.filter(l => !morte.has(l.id) && !l.ann && !l.dec && l.e !== FIN);
}
/** Décisions du gérant encore valables (non annulées), de la plus ancienne à la plus récente. */
export function decisionsActives(toutes) {
  const morte = mortes(toutes);
  return toutes.filter(l => l.dec && !l.ann && !morte.has(l.id)).sort((a, b) => String(a.t).localeCompare(String(b.t)));
}

/** Par sous-zone et par produit : une personne = la somme de ses lignes ; plusieurs personnes = recomptage.
 *  Recomptage égal = confirmé ; différent = écart, la quantité retenue est celle du dernier recompté en attendant que quelqu'un tranche.
 *  Une décision du gérant dans la sous-zone repart de zéro : « garder » fixe la quantité, « recompter » attend un nouveau comptage
 *  (en attendant, l'ancien résultat reste). Les comptages arrivés après la décision sont comparés à elle. */
export function parZone(toutes) {
  const D = {};
  for (const d of decisionsActives(toutes)) if (d.z && d.dec !== 'ok') D[d.z + '|' + d.e] = d;
  // une correction prend la place de la ligne corrigée, chez la personne qui l'avait comptée (sinon Sami qui corrige Ali s'ajouterait à lui-même)
  const parId = {}; for (const l of toutes) parId[l.id] = l;
  const place = (l, n = 0) => (l.rem && parId[l.rem] && n < 20 ? place(parId[l.rem], n + 1) : l.qui);
  const Z = {};
  for (const l0 of lignesActives(toutes)) {
    const l = l0.rem ? { ...l0, qui: place(l0) } : l0;
    const k = l.z + '|' + l.e, d = D[k];
    const x = Z[k] || (Z[k] = { z: l.z, e: l.e, parQui: {}, der: {}, avant: {}, derAvant: {} });
    const apres = !d || String(l.t) > String(d.t);
    const pq = apres ? x.parQui : x.avant, dr = apres ? x.der : x.derAvant;
    pq[l.qui] = (pq[l.qui] || 0) + l.q;
    if (!dr[l.qui] || l.t > dr[l.qui]) dr[l.qui] = l.t;
  }
  for (const [k, d] of Object.entries(D)) if (!Z[k] && d.dec === 'garder') Z[k] = { z: d.z, e: d.e, parQui: {}, der: {}, avant: {}, derAvant: {} };
  return Object.values(Z).map(x => {
    const d = D[x.z + '|' + x.e];
    let pq = x.parQui, dr = x.der, aRecompter = false;
    if (d && d.dec === 'garder') { pq = { ...pq, 'Décision': d.q }; dr = { ...dr, 'Décision': d.t }; }
    if (!Object.keys(pq).length) { pq = x.avant; dr = x.derAvant; aRecompter = !!(d && d.dec === 'recompter'); }
    const qui = Object.keys(pq), vals = qui.map(p => pq[p]);
    const dernier = qui.slice().sort((a, b) => String(dr[b]).localeCompare(String(dr[a])))[0];
    const egal = vals.every(v => v === vals[0]);
    const tranche = !!(d && d.dec === 'garder' && qui.length === 1);
    return { z: x.z, e: x.e, q: pq[dernier], parQui: pq, recompte: qui.length > 1, ecart: qui.length > 1 && !egal && !aRecompter, aRecompter, tranche, decision: d || null };
  });
}

/** Total par produit : les sous-zones différentes s'additionnent. */
export function totaux(toutes) {
  const T = {};
  for (const r of parZone(toutes)) T[r.e] = (T[r.e] || 0) + r.q;
  return T;
}

/** Avancement d'une sous-zone : produits comptés, personnes, finie (une personne a touché « J'ai fini »). */
export function avancement(toutes, zones) {
  const A = Object.fromEntries(zones.map(z => [z.id, { produits: new Set(), qui: new Set(), finie: '' }]));
  const actives = lignesActives(toutes), annulees = new Set(toutes.filter(l => l.ann).map(l => l.ann));
  for (const l of actives) { const a = A[l.z]; if (a) { a.produits.add(l.e); a.qui.add(l.qui); } }
  for (const l of toutes) if (l.e === FIN && !annulees.has(l.id) && A[l.z]) A[l.z].finie = l.qui;
  return A;
}

/** Zones par défaut (décision du 23/11) : Magasin et Réserve, avec leurs sous-zones. */
export const ZONES_DEFAUT = [
  ['magasin', 'Magasin', ''], ['frigo-boissons', 'Frigo boissons', 'magasin'], ['frigo-frais', 'Frigo frais', 'magasin'], ['congelo', 'Congélo', 'magasin'],
  ['mur-1', 'Mur 1', 'magasin'], ['mur-2', 'Mur 2', 'magasin'], ['mur-3', 'Mur 3', 'magasin'],
  ['reserve', 'Réserve', ''], ['reserve-haut', 'Réserve du haut', 'reserve'], ['reserve-bas', 'Réserve du bas', 'reserve'], ['chambre-froide', 'Chambre froide', 'reserve']
].map(([id, nom, parent]) => ({ id, nom, parent }));

/** Ce qui est compté : ni fruits et légumes, ni pain, ni produits pesés (codes internes en 2…). */
export const aCompter = o => !!o && !/FRUIT|LEG|BOULANG|PAIN/i.test(`${o.dep || ''}`) && !/^2\d{12}$/.test(o.e);

export const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);

// ---------- partie 2a : stock de référence, écarts, oublis, journal ----------

/** Stock de référence (le stock StorePOS est faux, souvent négatif : il ne sert pas) : ventes des 30 derniers jours
 *  comparées à la moyenne mensuelle des 12 derniers mois ; on garde la plus haute des deux, arrondie au-dessus. */
export const stockReference = (q30, q365) => Math.max(0, Math.ceil(Math.max(Number(q30) || 0, (Number(q365) || 0) / 12) - 1e-9));

/** Recomptages qui ne tombent pas juste (même sous-zone, personnes différentes, quantités différentes). */
export const ecartsRecomptage = toutes => parZone(toutes).filter(r => r.ecart);

/** Comptés très loin du stock de référence : trop peu (0 compté pour beaucoup attendu) ou beaucoup trop.
 *  Hors produits déjà acceptés (« ok »), tranchés (« garder ») ou envoyés à recompter. */
export function loinDeLaReference(toutes, ref) {
  const T = totaux(toutes), vus = new Set(), D = decisionsActives(toutes);
  for (const d of D) if (d.dec === 'ok' || d.dec === 'garder') vus.add(d.e);
  const enCours = new Set(aRecompter(toutes).map(x => x.e));
  const out = [];
  for (const [e, q] of Object.entries(T)) {
    if (vus.has(e)) continue;
    const R = ref[e] || 0;
    const peu = R >= 5 && q < R / 4 && R - q >= 5, trop = q >= 20 && q > 10 * R + 20;
    if (peu || trop) out.push({ e, q, ref: R, sens: peu ? 'peu' : 'trop', enCours: enCours.has(e), zones: [...new Set(lignesActives(toutes).filter(l => l.e === e).map(l => l.z))] });
  }
  return out;
}

/** Ce qui reste à recompter : décisions « recompter » sans comptage arrivé depuis (dans la sous-zone, ou n'importe où si z est vide). */
export function aRecompter(toutes) {
  const L = lignesActives(toutes), out = [];
  const derniere = {};
  for (const d of decisionsActives(toutes)) if (d.dec === 'recompter') derniere[d.z + '|' + d.e] = d;
  for (const d of Object.values(derniere)) {
    const fait = L.some(l => l.e === d.e && (!d.z || l.z === d.z) && String(l.t) > String(d.t));
    const tranche = decisionsActives(toutes).some(x => x.e === d.e && x !== d && x.dec !== 'recompter' && (!d.z || x.z === d.z || !x.z) && String(x.t) > String(d.t));
    if (!fait && !tranche) out.push({ e: d.e, z: d.z, t: d.t, id: d.id });
  }
  return out;
}

/** Oublis : produits vendus ces 24 derniers mois (tickets de caisse), à compter, jamais scannés ; les plus chers d'abord
 *  (stock de référence × prix d'achat du catalogue ; sans prix d'achat, en fin de liste). */
export function oublis(toutes, vendus24, ref, produits) {
  const vus = new Set();
  for (const l of toutes) if (!l.ann && l.e !== FIN && !l.dec) vus.add(l.e);
  const out = [];
  for (const e of vendus24) {
    const o = produits[e]; if (!o || vus.has(e) || !aCompter(o)) continue;
    const R = ref[e] || 0, pa = typeof o.pa0 === 'number' && o.pa0 > 0 ? o.pa0 : null;
    out.push({ e, lib: o.lib, ref: R, pa, valeur: pa != null ? Math.round(R * pa * 100) / 100 : null });
  }
  return out.sort((a, b) => (b.valeur ?? -1) - (a.valeur ?? -1) || b.ref - a.ref);
}

/** Journal : toutes les lignes, les plus récentes d'abord, filtrables par sous-zone et par personne.
 *  Chaque ligne dit si elle a été corrigée (par qui) ou annulée. */
export function journal(toutes, { z = '', qui = '' } = {}) {
  const parId = Object.fromEntries(toutes.map(l => [l.id, l]));
  const corrigee = {}, annulee = new Set();
  for (const l of toutes) { if (l.rem) corrigee[l.rem] = l; if (l.ann) annulee.add(l.ann); }
  return toutes.filter(l => !l.ann && (!z || l.z === z) && (!qui || l.qui === qui))
    .map(l => ({ ...l, corrigeePar: corrigee[l.id] ? corrigee[l.id].qui : '', corrigeeEn: corrigee[l.id] ? corrigee[l.id].q : null, annulee: annulee.has(l.id), corrige: l.rem ? parId[l.rem] || null : null }))
    .sort((a, b) => String(b.t).localeCompare(String(a.t)));
}
