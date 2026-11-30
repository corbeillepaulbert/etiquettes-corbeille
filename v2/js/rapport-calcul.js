// Rapport du matin (semaine 49, partie 4) : calculs purs, sans écran ni réseau (testables seuls).
// Entrées : CA_JOUR (une ligne par jour de clôture), ventes jour par jour des 35 derniers jours (tickets, action ventesJours),
// index des produits (première et dernière vente). Rien n'est estimé : un jour sans clôture est un jour de fermeture (0 vente),
// un chiffre impossible à comparer n'est pas comparé.

export const JOURS_DETAIL = 35; // 7 derniers jours + les 4 semaines d'avant (et les 28 jours des ruptures)
export const ANOMALIES = new Set(['20221212', '20221220']); // remboursement CB de décembre 2022 : hors comparaisons

const ms = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
/** Décale un jour « AAAAMMJJ » de n jours. */
export const dec = (d, n) => { const x = new Date(ms(d) + n * 864e5); return `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}${String(x.getUTCDate()).padStart(2, '0')}`; };
export const versIso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
export const versCompact = d => String(d).replace(/-/g, '');
const pct = (a, b) => b > 0 ? Math.round((a / b - 1) * 100) : null;
const r2 = x => Math.round(x * 100) / 100;
/** Touches génériques de la caisse (« EPICERIE TAUX REDUIT », « FRUITS DIVERS AU KILO ») : jamais analysées (décision du gérant). */
export const generique = o => !o || /DIVERS|TAUX (REDUIT|NORMAL|INTERM)/i.test(String(o.lib || '')) || /^DIVERS/i.test(String(o.dep || '').trim());

/** CA, clients et panier d'un ensemble de jours. Un jour sans clôture compte 0 (magasin fermé). `ok` = aucun jour anormal. */
function somme(par, jours) {
  let ca = 0, t = 0, ok = true, ouverts = 0;
  for (const k of jours) { if (ANOMALIES.has(k)) ok = false; const x = par[k]; if (x) { ca += x[1]; t += x[5] || 0; if ((x[5] || 0) > 0) ouverts++; } }
  return { ca: r2(ca), clients: t, panier: t ? r2(ca / t) : null, ok, ouverts };
}
const plage = (fin, n) => Array.from({ length: n }, (_, i) => dec(fin, -i));

/** Chiffres du dernier jour complet et des 7 derniers jours, avec leurs comparaisons. */
export function chiffresMagasin(caJours, au) {
  const par = {}; for (const x of caJours || []) par[x[0]] = x;
  const j = par[au]; if (!j) return null;
  const jour = { date: au, ca: r2(j[1]), clients: j[5] || 0, panier: j[5] ? r2(j[1] / j[5]) : null };
  // même jour de la semaine il y a un an (364 jours)
  const n1 = par[dec(au, -364)];
  jour.n1 = n1 && !ANOMALIES.has(n1[0]) ? { date: n1[0], ca: r2(n1[1]), clients: n1[5] || 0, ecart: pct(j[1], n1[1]), ecartClients: pct(j[5], n1[5]) } : null;
  // les 4 mêmes jours de la semaine d'avant : seulement ceux où le magasin était ouvert
  const avant = [7, 14, 21, 28].map(n => par[dec(au, -n)]).filter(x => x && !ANOMALIES.has(x[0]) && x[5] > 0);
  jour.s4 = avant.length ? { n: avant.length, ca: r2(avant.reduce((s, x) => s + x[1], 0) / avant.length), clients: Math.round(avant.reduce((s, x) => s + x[5], 0) / avant.length) } : null;
  if (jour.s4) { jour.s4.ecart = pct(jour.ca, jour.s4.ca); jour.s4.ecartClients = pct(jour.clients, jour.s4.clients); }
  // 7 derniers jours
  const s7 = somme(par, plage(au, 7)), s7n1 = somme(par, plage(dec(au, -364), 7));
  const s4 = [1, 2, 3, 4].map(i => somme(par, plage(dec(au, -7 * i), 7)));
  const semaine = { du: dec(au, -6), au, ...s7 };
  semaine.n1 = s7n1.ok && s7n1.ca > 0 ? { ca: s7n1.ca, clients: s7n1.clients, ecart: pct(s7.ca, s7n1.ca), ecartClients: pct(s7.clients, s7n1.clients) } : null;
  if (s4.every(s => s.ok && s.ca > 0)) {
    const ca = r2(s4.reduce((s, x) => s + x.ca, 0) / 4), cl = Math.round(s4.reduce((s, x) => s + x.clients, 0) / 4);
    semaine.s4 = { ca, clients: cl, ecart: pct(s7.ca, ca), ecartClients: pct(s7.clients, cl) };
  } else semaine.s4 = null;
  return { jour, semaine };
}

/** Jours d'ouverture (une clôture avec au moins un ticket) entre deux dates incluses, du plus ancien au plus récent. */
export function joursOuverts(caJours, du, au) {
  return (caJours || []).filter(x => x[0] >= du && x[0] <= au && (x[5] || 0) > 0).map(x => x[0]).sort();
}

/** Ventes d'un produit sur une liste de jours : { q, ca, jours vendus }. `jours` = { AAAAMMJJ: { ean: [q, ca] } }. */
function cumul(jours, e, liste) {
  let q = 0, ca = 0, n = 0, kg = false;
  for (const d of liste) { const v = jours[d] && jours[d][e]; if (!v) continue; q += v[0]; ca += v[1]; if (v[0] > 0) n++; if (Math.round(v[0] * 1000) % 1000) kg = true; }
  return { q, ca, n, kg }; // kg : vendu au poids (une quantité non entière)
}

/**
 * Ruptures probables : vendu presque tous les jours d'ouverture des 28 derniers jours, plus vendu depuis 3 jours d'ouverture ou plus.
 * Un jour sans clôture (fermeture) n'est ni un jour vendu ni un jour manqué. Classées par CA perdu par jour d'ouverture.
 */
export function rupturesProbables({ jours, caJours, au, produits = {}, minSilence = 3, minPart = 0.8, minJours = 10, max = 12 }) {
  const O = joursOuverts(caJours, dec(au, -27), au); if (O.length < minJours + minSilence) return [];
  const codes = new Set(); for (const d of O) for (const e of Object.keys(jours[d] || {})) codes.add(e);
  const out = [];
  for (const e of codes) {
    let k = 0; for (let i = O.length - 1; i >= 0; i--) { const v = jours[O[i]] && jours[O[i]][e]; if (v && v[0] > 0) break; k++; }
    if (k < minSilence || generique(produits[e])) continue;
    const avant = O.slice(0, O.length - k); if (avant.length < minJours) continue;
    const c = cumul(jours, e, avant);
    if (c.n / avant.length < minPart || c.q <= 0) continue;
    const o = produits[e];
    out.push({ e, lib: o.lib, silence: k, depuis: avant[avant.length - 1], part: Math.round(c.n / avant.length * 100), parJour: r2(c.q / avant.length), caJour: r2(c.ca / avant.length), kg: c.kg });
  }
  return out.sort((a, b) => b.caJour - a.caJour).slice(0, max);
}

/**
 * Produits qui montent ou baissent : 7 derniers jours contre la moyenne par semaine des 4 semaines d'avant.
 * Pour éviter le bruit : au moins 6 ventes sur l'une des deux périodes, écart d'au moins 50 % et de 3 unités,
 * et un écart « sûr » (z ≥ 2,5 en loi de Poisson). Classés par écart en euros.
 */
export function mouvements({ jours, au, produits = {}, exclure = new Set(), max = 5 }) {
  const j7 = plage(au, 7), jB = Array.from({ length: 28 }, (_, i) => dec(au, -7 - i));
  const codes = new Set(); for (const d of [...j7, ...jB]) for (const e of Object.keys(jours[d] || {})) codes.add(e);
  const hausses = [], baisses = [];
  for (const e of codes) {
    if (exclure.has(e) || generique(produits[e])) continue;
    const a = cumul(jours, e, j7), b = cumul(jours, e, jB), base = b.q / 4, caBase = b.ca / 4;
    if (Math.max(a.q, base) < 6) continue;
    const ecart = a.q - base; if (Math.abs(ecart) < 3 || Math.abs(ecart) < 0.5 * Math.max(base, 1)) continue;
    const z = ecart / Math.sqrt(Math.max(base, 1)); if (Math.abs(z) < 2.5) continue;
    const x = { e, lib: produits[e].lib, q7: r2(a.q), base: r2(base), ca7: r2(a.ca), caBase: r2(caBase), euros: r2(a.ca - caBase), ratio: base > 0 ? r2(a.q / base) : null, ecart: pct(a.q, base), kg: a.kg || b.kg };
    (ecart > 0 ? hausses : baisses).push(x);
  }
  hausses.sort((a, b) => b.euros - a.euros); baisses.sort((a, b) => a.euros - b.euros);
  return { hausses: hausses.slice(0, max), baisses: baisses.slice(0, max) };
}

/** Nouveaux produits : première vente il y a moins de 30 jours (index des produits), avec leur rythme depuis. */
export function nouveautes({ index, jours, caJours, au, produits = {}, max = 8 }) {
  if (!index) return [];
  const lim = dec(au, -29), out = [];
  for (const [e, x] of Object.entries(index)) {
    if (!x || x[0] < lim || x[0] > au) continue;
    const o = produits[e]; if (generique(o)) continue;
    const O = joursOuverts(caJours, x[0], au), c = cumul(jours, e, O);
    let der = x[1]; for (const d of O) { const v = jours[d] && jours[d][e]; if (v && v[0] > 0 && d > der) der = d; }
    const cal = Math.round((ms(au) - ms(x[0])) / 864e5) + 1;
    out.push({ e, lib: o.lib, premiere: x[0], derniere: der, joursVendus: c.n || x[2], joursOuverts: O.length, q: r2(c.q), ca: r2(c.ca), parSemaine: r2(c.q / cal * 7), kg: c.kg, silence: O.filter(d => d > der).length });
  }
  return out.sort((a, b) => b.ca - a.ca || b.q - a.q).slice(0, max);
}

// ---------- même produit, nouveau code-barres (ex. « OEUFS FRAIS X30 » remplacé par « OEUFS PAR 30 ») ----------
const mots = lib => String(lib || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Z0-9]+/)
  .map(m => m.replace(/^X(\d+)$/, '$1')).filter(m => m.length >= 3 || /^\d+$/.test(m));
const colle = lib => mots(lib).filter(m => !/^\d/.test(m)).join('');
/** Deux libellés qui désignent probablement le même produit : 2 mots en commun, ou l'un contenu dans l'autre (« REDBULL », « RED BULL 25CL »). */
export function memeProduit(a, b) {
  const A = new Set(mots(a)), B = mots(b); let n = 0; for (const m of B) if (A.has(m)) n++;
  if (n >= 2) return true;
  const x = colle(a), y = colle(b); return x.length >= 6 && y.length >= 6 && (x.includes(y) || y.includes(x));
}
/** Une baisse forte qui correspond à une hausse ou à une nouveauté : on le dit, et ni l'une ni l'autre ne fait d'alerte. */
export function rapprocherCodes(r) {
  for (const b of r.baisses) {
    if (b.ratio != null && b.ratio > 0.3) continue;
    const h = [...r.hausses, ...r.nouveautes].find(x => !x.remplace && x.e !== b.e && memeProduit(b.lib, x.lib));
    if (h) { b.remplacePar = h.lib; h.remplace = b.lib; }
  }
  // une « rupture » dont un produit au nom proche monte ou vient d'arriver : sans doute un changement de code, pas une rupture
  r.remplaces = [];
  r.ruptures = r.ruptures.filter(x => {
    const h = [...r.hausses, ...r.nouveautes].find(y => y.e !== x.e && memeProduit(x.lib, y.lib));
    if (!h) return true;
    x.remplacePar = h.lib; h.remplace = h.remplace || x.lib; r.remplaces.push(x); return false;
  });
  return r;
}

/** Alertes de tête (3 au plus), en français simple, toutes tirées des chiffres ci-dessus. */
export function alertes(r, nomCourt = s => s) {
  const A = [];
  if (r.ruptures && r.ruptures.length) {
    const p = r.ruptures[0];
    A.push({ ton: 'erreur', texte: `${r.ruptures.length} rupture${r.ruptures.length > 1 ? 's' : ''} probable${r.ruptures.length > 1 ? 's' : ''}, dont ${nomCourt(p.lib)} : plus vendu depuis ${p.silence} jours d'ouverture.` });
  }
  const s = r.magasin && r.magasin.semaine;
  if (s && s.s4 && s.s4.ecart != null && Math.abs(s.s4.ecart) >= 10) {
    A.push({ ton: s.s4.ecart < 0 ? 'alerte' : 'succes', texte: `7 derniers jours ${s.s4.ecart < 0 ? 'en baisse' : 'en hausse'} : ${s.s4.ecart > 0 ? '+' : ''}${s.s4.ecart}\u00a0% par rapport aux 4 semaines d'avant.` });
  } else if (s && s.n1 && s.n1.ecart != null && Math.abs(s.n1.ecart) >= 15) {
    A.push({ ton: s.n1.ecart < 0 ? 'alerte' : 'succes', texte: `7 derniers jours ${s.n1.ecart < 0 ? 'en baisse' : 'en hausse'} : ${s.n1.ecart > 0 ? '+' : ''}${s.n1.ecart}\u00a0% sur un an.` });
  }
  const h = r.hausses && r.hausses.find(x => x.ratio != null && x.ratio >= 2 && !x.remplace);
  if (h && A.length < 3) A.push({ ton: 'succes', texte: `${nomCourt(h.lib)} se vend ${h.ratio >= 3 ? Math.floor(h.ratio) + ' fois' : 'deux fois'} plus que d'habitude cette semaine.` });
  const n = r.nouveautes && r.nouveautes.find(x => x.silence >= 3 && x.joursVendus >= 3);
  if (n && A.length < 3) A.push({ ton: 'alerte', texte: `Nouveauté ${nomCourt(n.lib)} : plus vendue depuis ${n.silence} jours d'ouverture.` });
  return A.slice(0, 3);
}

/** Le rapport complet. `jours` peut être null (tickets du détail pas encore prêts) : on garde alors les chiffres du magasin. */
export function calculerRapport({ caJours, jours, index, produits, au }) {
  const magasin = chiffresMagasin(caJours, au);
  const r = { au, magasin, ruptures: [], remplaces: [], hausses: [], baisses: [], nouveautes: [], detail: !!jours };
  if (jours) {
    r.ruptures = rupturesProbables({ jours, caJours, au, produits });
    // mode Achat (session 10) : version plus large (vendu au moins 6 jours d'ouverture sur 10, puis plus rien depuis 4 jours d'ouverture)
    r.rupturesAchat = rupturesProbables({ jours, caJours, au, produits, minSilence: 4, minPart: 0.6, max: 2000 });
    r.ouverts28 = joursOuverts(caJours, dec(au, -27), au).length;
    const exclure = new Set(r.ruptures.map(x => x.e));
    if (index) for (const [e, x] of Object.entries(index)) if (x && x[0] > dec(au, -35)) exclure.add(e); // trop récents pour comparer
    Object.assign(r, mouvements({ jours, au, produits, exclure }));
    r.nouveautes = nouveautes({ index, jours, caJours, au, produits });
    rapprocherCodes(r);
  }
  return r;
}

/** La ligne de l'accueil : « 2 ruptures probables, 3 nouveautés ». */
export function resumeLigne(r) {
  if (!r || !r.detail) return '';
  const p = [];
  if (r.ruptures.length) p.push(`${r.ruptures.length} rupture${r.ruptures.length > 1 ? 's' : ''} probable${r.ruptures.length > 1 ? 's' : ''}`);
  if (r.nouveautes.length) p.push(`${r.nouveautes.length} nouveauté${r.nouveautes.length > 1 ? 's' : ''}`);
  if (!p.length && (r.hausses.length || r.baisses.length)) p.push(`${r.hausses.length} produit${r.hausses.length > 1 ? 's' : ''} en hausse, ${r.baisses.length} en baisse`);
  return p.join(', ') || 'Rien à signaler';
}
