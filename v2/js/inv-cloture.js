// Lot 7, partie 2b : règles du rapport d'étape et de la clôture recalée, sans écran (testables seules).
// Clôture : quantité importée = comptée − ventes faites après le comptage + achats reçus après le comptage.
//  - jour du comptage d'un produit = jour de son premier comptage encore valable (un produit compté lundi au rayon
//    et jeudi en réserve est recalé depuis lundi : c'est le choix prudent, le stock n'est jamais gonflé) ;
//  - ventes : tickets de caisse jour par jour ; un jour pas encore dans les tickets est pris dans un export Vente PLU
//    qui le couvre (réparti également sur les jours de l'export) ; sinon il manque et la clôture le dit ;
//  - achats : lignes des factures lues, à la date de la facture ;
//  - avant le jour du comptage : rien ; le jour même : la moitié ; après : tout ; après le jour d'arrêt : rien ;
//  - jamais de quantité négative : 0, et le produit part dans les écarts.
import { lignesActives, decisionsActives, totaux, avancement, ecartsRecomptage, loinDeLaReference, oublis, aCompter, FIN } from './inv-calcul.js';

/** Jour local (AAAA-MM-JJ) d'un horodatage. */
export const jourDe = t => { const d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const ms = d => new Date(d + 'T12:00').getTime();
export const decaler = (d, n) => jourDe(ms(d) + n * 864e5);
export function joursDu(du, au) { const r = []; for (let d = du; d <= au && r.length < 400; d = decaler(d, 1)) r.push(d); return r; }
export const poids = (d, D) => (d < D ? 0 : d === D ? 0.5 : 1);

/** Jour de comptage de chaque produit : son premier comptage valable (ou la décision « garder » s'il n'a que ça). */
export function joursComptage(toutes) {
  const J = {};
  for (const l of lignesActives(toutes)) { const d = jourDe(l.t); if (!J[l.e] || d < J[l.e]) J[l.e] = d; }
  for (const d of decisionsActives(toutes)) if (d.dec !== 'recompter' && !J[d.e]) J[d.e] = jourDe(d.t);
  return J;
}

/** D'où viennent les ventes de chaque jour de [du, au] : tickets, export (le plus court qui couvre le jour) ou rien. */
export function sourcesVentes(du, au, { dernierTicket = '', exports = [] } = {}) {
  const src = {}, manque = [];
  const ex = exports.filter(p => p && p.du && p.au && p.q).map(p => ({ ...p, n: joursDu(p.du, p.au).length })).sort((a, b) => a.n - b.n);
  for (const d of joursDu(du, au)) {
    if (dernierTicket && d <= dernierTicket) { src[d] = { type: 'tickets' }; continue; }
    const p = ex.find(x => x.du <= d && d <= x.au);
    if (p) src[d] = { type: 'export', p }; else { src[d] = { type: 'manque' }; manque.push(d); }
  }
  return { src, manque };
}

/** La clôture recalée. `ventesJours` = { AAAA-MM-JJ: { e: [quantité, CA] } } (tickets), `achats` = [{ date, nom, lignes: [[e, q]] }].
 *  Renvoie les lignes du fichier (avec le détail compté / vendu / reçu / importé), les inconnus et les jours qui manquent. */
export function recaler({ toutes, produits, arret, ventesJours = {}, dernierTicket = '', exports = [], achats = [] }) {
  const T = totaux(toutes), J = joursComptage(toutes);
  const premier = Object.values(J).sort()[0] || arret;
  const { src, manque } = sourcesVentes(premier, arret, { dernierTicket, exports });
  const lignes = [], inconnus = [];
  const achatsPar = {};
  for (const f of achats) {
    if (!f || !f.date || f.date > arret) continue;
    for (const [e, q] of f.lignes || []) (achatsPar[e] = achatsPar[e] || []).push({ date: f.date, q: Number(q) || 0, nom: f.nom || '' });
  }
  for (const [e, compte] of Object.entries(T)) {
    if (e === FIN) continue;
    const D = J[e] || premier;
    if (!produits[e]) { inconnus.push({ e, q: compte, date: D }); continue; }
    let vendu = 0;
    for (const d of joursDu(D, arret)) {
      const w = poids(d, D), s = src[d]; if (!w || !s) continue;
      if (s.type === 'tickets') { const v = ventesJours[d] && ventesJours[d][e]; if (v) vendu += w * (Array.isArray(v) ? v[0] : v); }
      else if (s.type === 'export') { const q = s.p.q[e]; if (q) vendu += w * q / s.p.n; }
    }
    let recu = 0; const factures = [];
    for (const a of achatsPar[e] || []) { const w = poids(a.date, D); if (w && a.q) { recu += w * a.q; factures.push(a); } }
    vendu = Math.round(vendu * 100) / 100; recu = Math.round(recu * 100) / 100;
    const brut = compte - vendu + recu, importe = Math.max(0, Math.round(brut));
    lignes.push({ e, compte, date: D, vendu, recu, factures, importe, aZero: brut < -0.5 });
  }
  lignes.sort((a, b) => a.e.localeCompare(b.e));
  return { lignes, inconnus, manque, sources: src, premier, arret };
}

/** Lignes du fichier de comptage pour StorePOS : code-barres en texte | quantité, une ligne par code, aucun doublon. */
export function lignesFichier(lignes) {
  const vus = new Map();
  for (const l of lignes) vus.set(String(l.e), (vus.get(String(l.e)) || 0) + l.importe);
  return [...vus.entries()].map(([e, q]) => [e, q]);
}

/** Valeur d'achat d'un stock { e: quantité } au prix d'achat du catalogue (rien d'inventé : sans prix d'achat, compté à part). */
export function valeurAchat(T, produits) {
  let valeur = 0, sansPrix = 0;
  for (const [e, q] of Object.entries(T)) { const pa = produits[e]?.pa0; if (typeof pa === 'number' && pa > 0) valeur += q * pa; else if (q > 0) sansPrix++; }
  return { valeur: Math.round(valeur * 100) / 100, sansPrix };
}

/** Rapport d'étape : où en est l'inventaire maintenant, et ce qui a changé depuis `depuis` (horodatage, en général la veille). */
export function rapportEtape({ toutes, zones, produits, ref = {}, vendus24 = [], depuis }) {
  const avant = toutes.filter(l => String(l.t) < new Date(depuis).toISOString());
  const etat = L => {
    const T = totaux(L), A = avancement(L, zones), sous = zones.filter(z => z.parent);
    const finies = sous.filter(z => A[z.id] && A[z.id].finie), restantes = sous.filter(z => !(A[z.id] && A[z.id].finie));
    const ecarts = ecartsRecomptage(L).map(r => ({ cle: r.z + '|' + r.e, e: r.e, z: r.z, quoi: 'recomptage' }))
      .concat(loinDeLaReference(L, ref).filter(x => !x.enCours).map(x => ({ cle: '*|' + x.e, e: x.e, z: '', quoi: x.sens === 'peu' ? 'très en dessous' : 'très au-dessus', q: x.q, ref: x.ref })));
    return { T, finies, restantes, comptes: Object.keys(T).length, ...valeurAchat(T, produits), ecarts, oublis: oublis(L, vendus24, ref, produits) };
  };
  const m = etat(toutes), h = etat(avant), cles = new Set(h.ecarts.map(x => x.cle)), dejaOubli = new Set(h.oublis.map(x => x.e));
  return {
    ...m,
    attendus: Object.values(produits).filter(aCompter).length,
    progression: { comptes: m.comptes - h.comptes, valeur: Math.round((m.valeur - h.valeur) * 100) / 100, finies: m.finies.length - h.finies.length, lignes: toutes.length - avant.length },
    nouveauxEcarts: m.ecarts.filter(x => !cles.has(x.cle)),
    oublisEnMoins: [...dejaOubli].filter(e => !m.oublis.some(x => x.e === e)).length,
    nouveauxOublis: m.oublis.filter(x => !dejaOubli.has(x.e)).length
  };
}

/** Identifiant de sous-zone lu dans un QR (adresse du site avec « #zone=… ») ; jamais de clé ni d'adresse /exec dedans. */
export function zoneDuQr(texte) {
  const m = /[#&]zone=([A-Za-z0-9-]{1,20})(?:$|&)/.exec(String(texte || '').trim());
  return m ? m[1] : '';
}
