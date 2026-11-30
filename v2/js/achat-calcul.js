// Mode Achat amélioré (semaine 49, session 10) : calculs purs, sans écran ni réseau (testables seuls).
// Quantité = le plus haut entre (a) le rythme des 4 dernières semaines et (b) les ventes des mêmes semaines à venir les années
// précédentes (mêmes dates en N-1, N-2, N-3 ; la plus haute des trois, comme pour le Ramadan), ramenés à la période jusqu'au
// prochain passage chez le fournisseur. Garde-fous : rupture (rythme d'avant), vraie baisse (pas de (b)), produit nouveau ((a) seul),
// date limite (plafond). Arrondi au carton quand la taille du lot est connue (factures lues). Rien n'est inventé : sans ventes, rien.

export const ANNEES = 3;            // 2025, 2024, 2023 pour un achat en 2026
export const SEMAINES_AVANCE = 4;   // les 4 prochaines semaines des années précédentes
export const RYTHMES = [1, 2, 3, 4]; // semaines entre deux passages chez un fournisseur

const ms = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const iso = t => new Date(t).toISOString().slice(0, 10);
/** Décale une date AAAA-MM-JJ de n jours. */
export const plus = (d, n) => iso(ms(d) + n * 864e5);
/** Même date, `n` années plus tôt (le 29 février devient le 28). */
export const anMoins = (d, n) => { const y = +d.slice(0, 4) - n, m = d.slice(5, 7); let j = d.slice(8, 10); if (m === '02' && j === '29') j = '28'; return `${y}-${m}-${j}`; };
const fr = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const frA = d => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const compact = d => d.replace(/-/g, '');
const nb = q => (Math.round(q * 10) / 10).toLocaleString('fr-FR');

/**
 * Périodes à demander au script (action « ventes », 20 au plus) : pour chacune des 3 années d'avant, les 4 semaines qui suivent
 * la date du jour (une période par semaine, pour couvrir 1 à 4 semaines), et les 4 dernières semaines de l'an dernier (vraie baisse).
 */
export function periodesAchat(aujourdhui, au) {
  const out = [];
  for (let y = 1; y <= ANNEES; y++) {
    const d0 = anMoins(aujourdhui, y);
    for (let w = 0; w < SEMAINES_AVANCE; w++) out.push({ cle: `A${y}s${w}`, du: plus(d0, 7 * w), au: plus(d0, 7 * w + 6) });
  }
  out.push({ cle: 'R1', du: anMoins(plus(au, -27), 1), au: anMoins(au, 1) });
  return out;
}

/** Le texte du rythme d'un fournisseur. */
export const texteRythme = s => s === 1 ? 'chaque semaine' : `toutes les ${s} semaines`;

/**
 * Le besoin d'un produit.
 *  v28 : vendus sur les 28 derniers jours (tickets) ; null si inconnu.
 *  annees : [{ annee, du, au, semaines: [q0, q1, q2, q3] | null, avant: bool (produit déjà vendu avant cette période), ramadan: bool }]
 *  r1 : vendus sur les mêmes 28 jours l'an dernier (null si inconnu).
 *  rupture : { depuis: 'AAAAMMJJ', silence, parJour (par jour calendaire, rythme d'avant) } | null.
 *  couv : jours couverts (rythme du fournisseur × 7). dluo : jours de date limite (null = sans plafond).
 *  nouveau : true si le produit n'a pas d'historique (première vente il y a moins d'un an).
 */
export function besoin({ v28, annees = [], r1 = null, rupture = null, couv = 7, dluo = null, nouveau = false, lot = 0, kg = false }) {
  const raisons = [], detail = [];
  if (v28 == null && !annees.some(a => a.semaines)) return { qte: 0, choix: 'rien', raisons: [{ icone: 'courbe', html: 'Pas encore de ventes lues dans les tickets de caisse.' }], detail, aucun: true };
  const sem = Math.max(1, Math.round(couv / 7));
  // (a) le rythme récent, ou celui d'avant la rupture
  const parJourA = rupture ? rupture.parJour : (v28 || 0) / 28;
  const qa = parJourA * couv;
  // (b) les mêmes semaines, les années d'avant
  let qb = null, anneeB = null, raisonSansB = '';
  for (const a of annees) {
    const ok = a.semaines && a.avant !== false;
    const q = ok ? a.semaines.slice(0, sem).reduce((s, x) => s + (x || 0), 0) : null;
    detail.push({ annee: a.annee, du: a.du, au: plus(a.du, 7 * sem - 1), q, ramadan: !!a.ramadan, horsHistorique: !ok });
    if (q != null && (qb == null || q > qb)) { qb = q; anneeB = a; }
  }
  const baisse = !rupture && r1 != null && r1 >= 4 && (v28 || 0) < 0.5 * r1;
  if (nouveau || !detail.some(d => d.q != null)) { raisonSansB = 'produit nouveau : pas encore d\'historique, seul le rythme des 4 dernières semaines compte'; qb = null; }
  else if (baisse) { raisonSansB = `ventes en baisse : ${nb(v28 || 0)} sur les 4 dernières semaines contre ${nb(r1)} les mêmes semaines l'an dernier, les années d'avant ne comptent pas`; qb = null; }
  const prendB = qb != null && qb > qa;
  const brut = prendB ? qb : qa;
  const choix = prendB ? 'annee' : rupture ? 'rupture' : 'rythme';
  // plafond : la date limite
  let qte = brut > 0 ? Math.max(1, Math.ceil(brut - 0.25)) : 0, max = null, limite = false;
  if (dluo && brut > 0) { max = Math.max(0, Math.floor(brut / couv * dluo)); if (qte > max) { limite = true; qte = Math.max(max, 0); } }
  if (kg && brut > 0) qte = Math.round(Math.min(brut, max ?? Infinity) * 10) / 10; // vendu au poids : en kilos, pas arrondi à l'unité
  // arrondi au carton
  let carton = null;
  if (lot >= 2 && qte > 0 && !kg) {
    const n = Math.ceil(qte / lot), tot = n * lot, borne = max ?? Infinity;
    if (tot === qte) carton = { n, lot, tot, texte: `${n} carton${n > 1 ? 's' : ''} de ${lot} (${tot})` };
    else if (tot <= borne && tot <= Math.max(qte * 1.5, qte + 2)) carton = { n, lot, tot, texte: `${n} carton${n > 1 ? 's' : ''} de ${lot} (${tot})`, arrondi: `arrondi au carton : ${qte} → ${tot}` };
    else if (n > 1 && (n - 1) * lot >= 0.8 * qte) carton = { n: n - 1, lot, tot: (n - 1) * lot, texte: `${n - 1} carton${n > 2 ? 's' : ''} de ${lot} (${(n - 1) * lot})`, arrondi: `${n} cartons (${tot}) dépasseraient ${tot > borne ? 'la date limite' : 'nettement le besoin'} : ${(n - 1) * lot} au lieu de ${qte}` };
    else carton = { n: 0, lot, tot: qte, texte: '', alerte: `Un carton de ${lot} ferait ${tot} pour un besoin de ${qte}${tot > borne ? ' (au-delà de la date limite)' : ''} : prends à l'unité si tu peux.` };
    if (carton.n) qte = carton.tot;
  }
  // pourquoi ce chiffre
  const unites = x => kg ? `${nb(x)} kg` : nb(x);
  const quand = sem === 1 ? 'la semaine' : `les ${sem} semaines`;
  if (rupture) raisons.push({ icone: 'alerte', html: `<b>Rupture probable depuis le ${frA(`${rupture.depuis.slice(0, 4)}-${rupture.depuis.slice(4, 6)}-${rupture.depuis.slice(6, 8)}`)}</b> : rythme d'avant pris en compte (${unites(rupture.parJour * 7)} par semaine)` });
  else raisons.push({ icone: 'courbe', html: `Il en part <b>${unites(parJourA * 7)} par semaine</b> ces 4 dernières semaines` });
  if (detail.some(d => d.q != null) && !raisonSansB) {
    raisons.push({ icone: 'agenda', html: `Les mêmes semaines, les années d'avant (${quand} à venir) : ${detail.map(d => d.q == null ? `${d.annee} pas encore vendu` : `${d.annee} : <b>${unites(d.q)}</b>${d.ramadan ? ' (Ramadan)' : ''}`).join(' · ')}` });
  }
  if (raisonSansB) raisons.push({ icone: 'info', html: raisonSansB.replace(/^[^:]+/, m => `<b>${m}</b>`) });
  const phrase = prendB ? `${unites(qte)} : pris sur les mêmes semaines de ${anneeB.annee}${anneeB.ramadan ? ' (Ramadan)' : ''}`
    : rupture ? `${unites(qte)} : rythme d'avant la rupture`
    : `${unites(qte)} : pris sur le rythme des 4 dernières semaines`;
  if (limite) raisons.push({ icone: 'frais', html: `<b>Date limite ${dluo} jours</b> : pas plus de ${unites(max)}${dluo < couv ? ', à prendre plus souvent' : ''}` });
  if (carton && carton.texte) raisons.push({ icone: 'boite', html: `<b>${carton.texte}</b>${carton.arrondi ? ` · ${carton.arrondi}` : ''}` });
  return { qte, brut, qa, qb, choix, anneeB: anneeB ? anneeB.annee : null, detail, rupture, baisse, nouveau, sansB: raisonSansB, max, limite, carton, phrase, raisons, parJour: brut / couv, sem };
}

/** Années d'avant d'un produit, à partir des périodes reçues ({ A1s0: { q }, … }) et de l'index (première vente AAAAMMJJ). */
export function anneesProduit(e, periodes, aujourdhui, { premiere = null, ramadans = [] } = {}) {
  const out = [];
  for (let y = 1; y <= ANNEES; y++) {
    const P = [0, 1, 2, 3].map(w => periodes && periodes[`A${y}s${w}`]);
    if (P.some(p => !p)) { out.push({ annee: +aujourdhui.slice(0, 4) - y, du: anMoins(aujourdhui, y), semaines: null }); continue; }
    const du = P[0].du, fin = P[3].au;
    const avant = premiere ? premiere <= compact(du) : P.some(p => (p.q[e] || 0) > 0);
    const ramadan = ramadans.some(r => r.debut <= fin && r.aid > du);
    out.push({ annee: +du.slice(0, 4), du, semaines: P.map(p => p.q[e] || 0), avant, ramadan });
  }
  return out;
}

/** Ruptures probables pour l'achat : le rapport du matin (strict) et une version plus large (vendu au moins 6 jours sur 10). */
export function rupturesAchat(liste, ouverts28 = 24) {
  const R = {};
  for (const x of liste || []) if (!R[x.e]) R[x.e] = { e: x.e, depuis: x.depuis, silence: x.silence, parJour: x.parJour * ouverts28 / 28, kg: !!x.kg };
  return R;
}

/** Historique du prix d'achat : les 3 derniers achats lus sur les factures (date, fournisseur, prix unitaire). */
export function historiquePrix(e, factures) {
  const L = [];
  for (const f of factures || []) for (const l of f.lignes || []) if (l[0] === e && typeof l[2] === 'number') L.push({ date: f.date, sup: f.sup || '', pu: l[2], lot: l[3] || 0 });
  return L.sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
}
/** Dernière facture lue où le produit apparaît, et la taille du lot lue sur la plus récente qui en donne une. */
export function derniereFacture(e, factures) {
  let der = null, lot = 0, dLot = '';
  for (const f of factures || []) for (const l of f.lignes || []) if (l[0] === e) {
    if (!der || String(f.date) > der.date) der = { date: f.date, sup: f.sup || '' };
    if (l[3] >= 2 && String(f.date) > dLot) { lot = l[3]; dLot = String(f.date); }
  }
  return { der, lot };
}

/**
 * Ce que change un rythme plus long chez un fournisseur : unités en plus par passage et produits à date limite courte
 * (la date limite est plus courte que le nouveau rythme : à prendre plus souvent, ou chez un autre fournisseur).
 */
export function effetRythme(avant, apres) {
  const ua = avant.reduce((s, x) => s + (x.qte || 0), 0), ub = apres.reduce((s, x) => s + (x.qte || 0), 0);
  const courts = apres.filter(x => x.limite && x.dluo && x.dluo < x.couv);
  return { avant: Math.round(ua), apres: Math.round(ub), enPlus: Math.round(ub - ua), courts };
}
export { fr };
