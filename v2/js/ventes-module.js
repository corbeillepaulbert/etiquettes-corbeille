// Module Ventes (semaine 49, session 11) : calculs seuls, sans écran ni réseau (testables à part, dans Node).
// Une période (jour, semaine, mois, année ou « du … au … ») toujours arrêtée au dernier jour complet ; la période comparée
// (période d'avant, ou même période l'an dernier : mêmes jours de la semaine pour Jour et Semaine) ; produit par produit :
// quantité (kg pour les pesées, retours compris), chiffre d'affaires TTC, part du total, écart. Ni marge ni prix encaissé.
// Dates au format AAAA-MM-JJ (celui de l'action « ventes » du script).

export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const DEBUT = '2022-07-28'; // premier jour des tickets de caisse
export const ANOMALIES = new Set(['2022-12-12', '2022-12-20']); // remboursement CB de décembre 2022

// ---------------------------------------------------------------- dates (UTC, sans heure d'été)
const t = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const iso = x => new Date(x).toISOString().slice(0, 10);
export const decale = (d, n) => iso(t(d) + n * 864e5);
export const nbJours = (du, au) => Math.round((t(au) - t(du)) / 864e5) + 1;
const jourSemaine = d => new Date(t(d)).getUTCDay();
export const lundi = d => decale(d, -((jourSemaine(d) + 6) % 7));
const finMois = (a, m) => iso(Date.UTC(a, m, 0)); // m de 1 à 12
const min = (a, b) => (a < b ? a : b);
const max = (a, b) => (a > b ? a : b);
/** Même date l'an dernier (le 29 février devient le 28). */
const anMoins = d => { const a = +d.slice(0, 4) - 1, m = +d.slice(5, 7), j = +d.slice(8, 10); return min(`${a}-${d.slice(5, 7)}-${String(j).padStart(2, '0')}`, finMois(a, m)); };
const fr = d => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const jourLong = d => `${JOURS[jourSemaine(d)]} ${+d.slice(8, 10)}${d.slice(8, 10) === '01' ? 'er' : ''} ${MOIS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const jm = d => `${+d.slice(8, 10)}${d.slice(8, 10) === '01' ? 'er' : ''} ${MOIS[+d.slice(5, 7) - 1]}`;

export const TYPES = [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['libre', 'Du … au …']];

/** Période d'un type autour de la date `ref`, arrêtée au dernier jour complet `au`. Pour « libre » : `du` et `fin` choisis. */
export function periode(type, ref, au, { du = null, fin = null } = {}) {
  ref = min(ref || au, au);
  let d, f;
  if (type === 'jour') { d = f = ref; }
  else if (type === 'semaine') { d = lundi(ref); f = decale(d, 6); }
  else if (type === 'mois') { d = ref.slice(0, 8) + '01'; f = finMois(+ref.slice(0, 4), +ref.slice(5, 7)); }
  else if (type === 'annee') { d = ref.slice(0, 4) + '-01-01'; f = ref.slice(0, 4) + '-12-31'; }
  else { d = du || ref; f = fin || d; if (f < d) [d, f] = [f, d]; type = 'libre'; }
  const plein = f; // fin « naturelle » de la période (semaine, mois ou année entière)
  f = min(f, au); d = min(d, f);
  return { type, du: d, au: f, coupe: f < plein, entiere: f === plein, plein, libelle: libelle(type, d, f, plein), jusqua: f < plein && type !== 'libre' ? `jusqu'au ${JOURS[jourSemaine(f)]} ${jm(f)}` : '' };
}
function libelle(type, du, au, plein) {
  const coupe = au < plein ? ` (jusqu'au ${JOURS[jourSemaine(au)]} ${jm(au)})` : '';
  if (type === 'jour') return jourLong(du).replace(/^./, c => c.toUpperCase());
  if (type === 'semaine') return `Semaine du ${du.slice(5, 7) === plein.slice(5, 7) ? +du.slice(8, 10) + (du.slice(8, 10) === '01' ? 'er' : '') : jm(du)}${du.slice(0, 4) !== plein.slice(0, 4) ? ' ' + du.slice(0, 4) : ''} au ${jm(plein)} ${plein.slice(0, 4)}${coupe}`;
  if (type === 'mois') return `${MOIS[+du.slice(5, 7) - 1].replace(/^./, c => c.toUpperCase())} ${du.slice(0, 4)}${coupe}`;
  if (type === 'annee') return `Année ${du.slice(0, 4)}${coupe}`;
  return du === au ? `Le ${jourLong(du)}` : `Du ${fr(du)} au ${fr(au)}`;
}

/** Période précédente (sens = -1) ou suivante (+1) du même type. null si elle sort des tickets ou dépasse le dernier jour complet. */
export function voisine(p, sens, au) {
  if (sens > 0 && p.au >= au) return null;
  let q;
  if (p.type === 'jour') q = periode('jour', decale(p.du, sens), au);
  else if (p.type === 'semaine') q = periode('semaine', decale(p.du, 7 * sens), au);
  else if (p.type === 'mois') { const a = +p.du.slice(0, 4), m = +p.du.slice(5, 7) + sens, A = a + Math.floor((m - 1) / 12), M = ((m - 1) % 12 + 12) % 12 + 1; q = periode('mois', `${A}-${String(M).padStart(2, '0')}-01`, au); }
  else if (p.type === 'annee') q = periode('annee', `${+p.du.slice(0, 4) + sens}-01-01`, au);
  else { const n = nbJours(p.du, p.au); q = periode('libre', null, au, { du: decale(p.du, n * sens), fin: decale(p.au, n * sens) }); }
  if (sens > 0 && (q.du > au || q.du <= p.du)) return null;
  if (sens < 0 && q.plein < DEBUT) return null;
  return q;
}

export const COMPARAISONS = [['avant', "Période d'avant"], ['an', "L'an dernier"]];
/** Période comparée, de même longueur : la période d'avant, ou la même l'an dernier (364 jours plus tôt pour Jour et Semaine). */
export function comparee(p, mode) {
  const n = nbJours(p.du, p.au);
  let du, au;
  if (mode === 'an') {
    if (p.type === 'jour' || p.type === 'semaine') { du = decale(p.du, -364); au = decale(p.au, -364); }
    else if (p.type === 'mois' && p.entiere) { du = anMoins(p.du); au = finMois(+du.slice(0, 4), +du.slice(5, 7)); }
    else { du = anMoins(p.du); au = anMoins(p.au); }
  } else if (p.type === 'jour') { du = au = decale(p.du, -1); }
  else if (p.type === 'semaine') { du = decale(p.du, -7); au = decale(p.au, -7); }
  else if (p.type === 'mois') {
    const a = +p.du.slice(0, 4), m = +p.du.slice(5, 7), A = m === 1 ? a - 1 : a, M = m === 1 ? 12 : m - 1, f = finMois(A, M);
    du = `${A}-${String(M).padStart(2, '0')}-01`; au = p.entiere ? f : min(decale(du, n - 1), f);
  } else if (p.type === 'annee') { du = `${+p.du.slice(0, 4) - 1}-01-01`; au = p.entiere ? `${+p.du.slice(0, 4) - 1}-12-31` : anMoins(p.au); }
  else { du = decale(p.du, -n); au = decale(p.au, -n); }
  const txt = mode === 'an'
    ? (p.type === 'jour' ? `${jourLong(du)}, même jour de la semaine il y a un an` : p.type === 'semaine' ? `mêmes jours il y a un an, du ${fr(du)} au ${fr(au)}` : `du ${fr(du)} au ${fr(au)}`)
    : (du === au ? jourLong(du) : `du ${fr(du)} au ${fr(au)}`);
  return { du, au, mode, libelle: txt, avantTickets: au < DEBUT };
}

// ---------------------------------------------------------------- chiffres de la période
/** CA officiel par jour (clôtures) : [AAAAMMJJ, ca, espèces, carte, autres, tickets] → { couvre, ca, tickets, jours, anomalie }. */
export function officiel(caJours, du, au) {
  const c = s => s.replace(/-/g, ''), d = c(du), a = c(au);
  const premier = caJours && caJours.length ? caJours[0][0] : null;
  // L'action « ventes » renvoie les 800 derniers jours : avant, les clôtures ne sont pas connues (CA des tickets à la place).
  const couvre = !!premier && (premier <= d || premier <= c(DEBUT));
  let ca = 0, tickets = 0, jours = 0, anomalie = false;
  for (const x of caJours || []) { if (x[0] < d || x[0] > a) continue; ca += x[1]; tickets += x[5]; jours++; if (ANOMALIES.has(`${x[0].slice(0, 4)}-${x[0].slice(4, 6)}-${x[0].slice(6)}`)) anomalie = true; }
  return { couvre, ca: Math.round(ca * 100) / 100, tickets, jours, anomalie };
}
const pct = (a, b) => (b > 0 ? (a / b - 1) * 100 : null);

/** En-tête : CA (officiel quand il existe), clients, panier moyen, produits différents vendus, écart avec la période comparée.
 *  `per` et `cmp` : réponses de l'action « ventes » ({ q, ca, caTot }) ; `offP` et `offC` : officiel() des deux périodes. */
export function resume(per, cmp, offP, offC) {
  const off = offP && offP.couvre && (!cmp || (offC && offC.couvre)); // on compare toujours la même chose
  const caA = off ? offP.ca : per.caTot, caB = cmp ? (off ? offC.ca : cmp.caTot) : null;
  const vendus = Object.keys(per.q || {}).filter(e => (per.q[e] || 0) > 0).length;
  const vendusB = cmp ? Object.keys(cmp.q || {}).filter(e => (cmp.q[e] || 0) > 0).length : null;
  return {
    officiel: !!off, ca: caA, caTickets: per.caTot, sansCode: off ? Math.round((offP.ca - per.caTot) * 100) / 100 : null,
    clients: off ? offP.tickets : null, panier: off && offP.tickets ? caA / offP.tickets : null, jours: off ? offP.jours : null,
    vendus, caB, clientsB: off && cmp ? offC.tickets : null, panierB: off && cmp && offC.tickets ? caB / offC.tickets : null, vendusB,
    ecart: caB != null ? Math.round((caA - caB) * 100) / 100 : null, ecartPct: caB != null ? pct(caA, caB) : null,
    anomalie: !!(offP && offP.anomalie) || !!(offC && offC.anomalie)
  };
}

// ---------------------------------------------------------------- liste produit par produit
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
/** Fruits et légumes et pain (filtre « garder / masquer ») : même règle que le Conseil d'achat pour le rayon. */
export const estFLPain = o => !!o && (/FRUIT|LEG\b|LEG\.|BOULANG/i.test(o.dep || '') || /FRUITS|PAIN|LEGUME/i.test(`${o.fam || ''} ${o.sfam || ''}`));
/** Une ligne par code-barres vendu (ou vendu seulement dans la période comparée : `absent`). */
export function lignes(per, cmp, produits) {
  const codes = new Set([...Object.keys(per.ca || {}), ...Object.keys(per.q || {}), ...(cmp ? Object.keys(cmp.ca || {}) : [])]);
  const tot = per.caTot || 0, L = [];
  for (const e of codes) {
    const o = produits[e] || null, q = r3(per.q?.[e] || 0), ca = r2(per.ca?.[e] || 0);
    const qB = cmp ? r3(cmp.q?.[e] || 0) : null, caB = cmp ? r2(cmp.ca?.[e] || 0) : null;
    L.push({
      e, o, connu: !!o, lib: o ? o.lib : '', q, ca, part: tot ? ca / tot * 100 : 0, qB, caB,
      ecart: cmp ? r2(ca - caB) : null, ecartPct: cmp && caB > 0 ? pct(ca, caB) : null, nouveau: !!cmp && !(caB > 0) && ca > 0,
      absent: q === 0 && ca === 0, pese: Math.abs(q - Math.round(q)) > 0.0005 || (!!o && /FRUIT|LEG/i.test(o.dep || '') && /KG|KILO|VRAC/i.test(o.lib || '')),
      dep: o ? o.dep || '' : '', fam: o ? o.fam || '' : '', ray: o ? o.ray || '' : '', four: o ? o.four || '' : '', fl: estFLPain(o)
    });
  }
  return L;
}

export const TRIS = [['ca', "Chiffre d'affaires"], ['q', 'Quantité'], ['hausse', 'Plus forte hausse'], ['baisse', 'Plus forte baisse'], ['nom', 'Nom']];
const sansAccent = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
/** Filtres : dep, fam, ray, four (valeur exacte, '' = tous ; INCONNU = produits absents du catalogue), texte (nom ou code),
 *  fl (true = garder les fruits et légumes et le pain), sens ('hausse' | 'baisse' | ''). */
export const INCONNU = '\u0000inconnu', SANS = '\u0000vide';
export function filtrer(L, f = {}, tri = 'ca') {
  const txt = sansAccent(f.texte).trim(), mots = txt ? txt.split(/\s+/) : [];
  const veutAbsents = tri === 'baisse' || f.sens === 'baisse';
  return L.filter(x => {
    if (x.absent && !veutAbsents) return false;
    for (const k of ['dep', 'fam', 'ray', 'four']) {
      if (!f[k]) continue;
      if (f[k] === INCONNU ? x.connu : !x.connu || (x[k] || SANS) !== f[k]) return false;
    }
    if (f.fl === false && x.fl) return false;
    if (f.sens === 'hausse' && !(x.ecart > 0)) return false;
    if (f.sens === 'baisse' && !(x.ecart < 0)) return false;
    if (mots.length) { const h = sansAccent(`${x.lib} ${x.e}`); if (!mots.every(m => h.includes(m))) return false; }
    return true;
  });
}
const nomTri = x => sansAccent(x.lib || '~' + x.e);
export function trier(L, tri = 'ca') {
  const c = {
    ca: (a, b) => b.ca - a.ca || b.q - a.q,
    q: (a, b) => b.q - a.q || b.ca - a.ca,
    hausse: (a, b) => (b.ecart ?? -Infinity) - (a.ecart ?? -Infinity) || b.ca - a.ca,
    baisse: (a, b) => (a.ecart ?? Infinity) - (b.ecart ?? Infinity) || b.caB - a.caB,
    nom: (a, b) => (b.connu - a.connu) || nomTri(a).localeCompare(nomTri(b), 'fr')
  }[tri] || ((a, b) => b.ca - a.ca);
  return [...L].sort((a, b) => c(a, b) || (a.e < b.e ? -1 : 1));
}

export const GROUPES = [['', 'Produits'], ['dep', 'Départements'], ['fam', 'Familles'], ['four', 'Fournisseurs']];
const VIDE = { dep: 'Sans département', fam: 'Sans famille', four: 'Sans fournisseur', ray: 'Sans rayon' };
export const nomGroupe = (par, v) => (v === INCONNU ? 'Produits inconnus du catalogue' : v === SANS || !v ? VIDE[par] : v);
/** Total de chaque groupe (CA, part, écart, nombre de produits vendus), du plus gros au plus petit. */
export function grouper(L, par, caTot) {
  const G = new Map();
  for (const x of L) {
    const k = x.connu ? x[par] || SANS : INCONNU;
    const g = G.get(k) || { cle: k, nom: nomGroupe(par, k), n: 0, ca: 0, caB: 0, q: 0 };
    if (!x.absent) g.n++;
    g.ca += x.ca; g.caB += x.caB || 0; g.q += x.q; G.set(k, g);
  }
  const avecCmp = L.some(x => x.caB != null);
  return [...G.values()].map(g => ({ ...g, ca: r2(g.ca), caB: avecCmp ? r2(g.caB) : null, part: caTot ? g.ca / caTot * 100 : 0, ecart: avecCmp ? r2(g.ca - g.caB) : null, ecartPct: avecCmp && g.caB > 0 ? pct(g.ca, g.caB) : null }))
    .filter(g => g.n || g.ca || g.caB).sort((a, b) => b.ca - a.ca || (a.nom < b.nom ? -1 : 1));
}
/** Valeurs proposées dans un filtre (rayon, famille, département, fournisseur), avec le nombre de produits vendus. */
export function valeurs(L, k) {
  const C = new Map();
  for (const x of L) { if (x.absent) continue; const v = x.connu ? x[k] || SANS : INCONNU; C.set(v, (C.get(v) || 0) + 1); }
  return [...C.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ v, nom: nomGroupe(k, v), n }));
}
export const totaux = L => ({ n: L.filter(x => !x.absent).length, ca: r2(L.reduce((a, x) => a + x.ca, 0)), caB: r2(L.reduce((a, x) => a + (x.caB || 0), 0)) });

// ---------------------------------------------------------------- export Excel (même logique que l'archive PLU de StorePOS)
/** Lignes du fichier : code (texte), désignation, quantité, CA TTC, part ; puis la période comparée et l'écart si elle existe. */
export function tableauExcel(L, { caTot, cmp = false } = {}) {
  const tete = ['Code', 'Désignation', 'Quantité', 'CA TTC', 'Part (%)', ...(cmp ? ['Quantité comparée', 'CA comparé', 'Écart (€)', 'Écart (%)'] : [])];
  const rows = [tete];
  for (const x of L) rows.push([x.e, x.connu ? x.lib : 'Produit inconnu du catalogue', x.q, x.ca, caTot ? r2(x.ca / caTot * 100) : '', ...(cmp ? [x.qB ?? '', x.caB ?? '', x.ecart ?? '', x.ecartPct != null ? r2(x.ecartPct) : ''] : [])]);
  const T = totaux(L);
  rows.push(['', `Total (${T.n} produits)`, '', T.ca, caTot ? r2(T.ca / caTot * 100) : '', ...(cmp ? ['', T.caB, r2(T.ca - T.caB), T.caB > 0 ? r2((T.ca / T.caB - 1) * 100) : ''] : [])]);
  return rows;
}
export const nomFichier = p => `VENTES ${fr(p.du).replace(/\//g, '-')} AU ${fr(p.au).replace(/\//g, '-')}.xlsx`;
