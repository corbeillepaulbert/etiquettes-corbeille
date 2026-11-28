// Fiche produit enrichie, produits dormants, bilan des nouveaux produits (semaine 49, partie 5) : calculs purs, sans écran ni réseau.
// Entrées : tickets de caisse résumés par le script (ventesJours, ventesSemaines, heuresProduits version 10, indexProduits).
// Rien n'est estimé : un jour sans clôture est un jour de fermeture ; un chiffre qu'on ne peut pas comparer n'est pas comparé.
import { dec, versIso, generique, ANOMALIES } from './rapport-calcul.js';

export { dec, versIso, generique };
const ms = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
/** Jours de calendrier entre deux dates « AAAAMMJJ » (b − a). */
export const ecart = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
const r2 = x => Math.round(x * 100) / 100;
export const DEBUT_TICKETS = '20220701'; // premières lignes de tickets copiées des archives (juillet 2022)
export const JOURS_FICHE = 120; // détail jour par jour demandé pour une fiche (le maximum du script)
export const PERIODES = [7, 28, 90, 365];
const JOURS_SEMAINE = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const jourSem = d => new Date(ms(d)).getUTCDay();
const auPoids = q => Math.round(q * 1000) % 1000 !== 0;

// ---------------------------------------------------------------- fiche produit
/**
 * Chiffres de la fiche d'un produit.
 * F = { au, jours: { AAAAMMJJ: [q, ca] }, ouverts: [AAAAMMJJ…] (jours de clôture des 120 derniers jours),
 *       sem: { lundis: [AAAA-MM-JJ…], s: [[q, ca, qAnDernier]…] } | null, heures: { "09": [q, lignes] } | null, idx: [première, dernière, jours] | null }
 * q365 : ventes des 365 derniers jours (fiche, tickets) si connues.
 */
export function chiffresFiche(F, q365 = null) {
  const au = F.au, J = F.jours || {};
  let kg = false;
  for (const v of Object.values(J)) if (auPoids(v[0])) kg = true;
  const periode = n => {
    const du = dec(au, -(n - 1)); let q = 0, ca = 0;
    for (const [d, v] of Object.entries(J)) if (d >= du && d <= au) { q += v[0]; ca += v[1]; }
    return { n, q: r2(q), ca: r2(ca) };
  };
  const per = PERIODES.slice(0, 3).map(periode);
  // 365 jours : la fiche (tickets des 365 derniers jours) ; sinon les 52 semaines
  let an = null;
  if (q365 != null) an = { n: 365, q: r2(q365), ca: null };
  else if (F.sem) an = { n: 365, q: r2(F.sem.s.reduce((a, w) => a + w[0], 0)), ca: r2(F.sem.s.reduce((a, w) => a + w[1], 0)), approx: true };
  if (an) per.push(an);
  // dernière et première vente
  let der = F.idx ? F.idx[1] : null;
  for (const [d, v] of Object.entries(J)) if (v[0] > 0 && (!der || d > der)) der = d;
  const prem = F.idx ? F.idx[0] : null;
  return { au, kg, periodes: per, meilleurJour: meilleurJour(J, F.ouverts || [], au), meilleureHeure: meilleureHeure(F.heures),
    derniere: der, silence: der ? ecart(der, au) : null, premiere: prem, depuisDebut: prem ? prem < dec(DEBUT_TICKETS, 31) : false,
    joursVente: F.idx ? F.idx[2] : null, courbe: courbe(F.sem) };
}

/** Meilleur jour de la semaine : moyenne vendue par jour d'ouverture de chaque jour de la semaine (120 derniers jours). */
export function meilleurJour(J, ouverts, au) {
  const tot = Array(7).fill(0), n = Array(7).fill(0);
  for (const d of ouverts) { if (ANOMALIES.has(d) || d > au) continue; const w = jourSem(d); n[w]++; tot[w] += (J[d] ? J[d][0] : 0); }
  const somme = tot.reduce((a, b) => a + b, 0), vendus = Object.values(J).filter(v => v[0] > 0).length;
  if (somme < 6 || vendus < 4) return null; // trop peu de ventes pour dire quel jour est le meilleur
  const moy = tot.map((t, i) => n[i] ? t / n[i] : 0), ouvertsJours = n.filter(x => x).length;
  const w = moy.indexOf(Math.max(...moy)), autres = moy.reduce((a, m, i) => a + (i !== w && n[i] ? m : 0), 0) / Math.max(1, ouvertsJours - 1);
  if (!(moy[w] > autres * 1.15)) return { egal: true }; // pas de jour qui sort du lot
  return { jour: JOURS_SEMAINE[w], moyenne: r2(moy[w]), autres: r2(autres), part: Math.round(tot[w] / somme * 100) };
}

/** Meilleure tranche horaire : les deux heures de suite où il se vend le plus (3 derniers mois, action heuresProduits). */
export function meilleureHeure(H) {
  if (!H) return null;
  const q = h => (H[String(h).padStart(2, '0')] || [0])[0];
  let total = 0; for (const v of Object.values(H)) total += v[0];
  if (total < 6) return null;
  let best = -1, bq = 0;
  for (let h = 6; h <= 22; h++) { const s = q(h) + q(h + 1); if (s > bq) { bq = s; best = h; } }
  return best < 0 ? null : { de: best, a: best + 2, part: Math.round(bq / total * 100), total: r2(total) };
}

/** 52 semaines : [{lundi, q, n1, partielle}] ; la dernière semaine s'arrête au dernier jour complet. */
export function courbe(S) {
  if (!S || !S.lundis || !S.s) return null;
  const L = S.lundis.slice(-52), s = S.s.slice(-52);
  return L.map((l, i) => ({ lundi: l, q: s[i][0], n1: s[i][2], partielle: i === L.length - 1 }));
}

/** Petite courbe des 52 semaines en SVG (formes seulement ; les textes restent en HTML). Barres : cette année ; ligne : l'an dernier. */
export function svgCourbe(C, { haut = 96 } = {}) {
  if (!C || !C.length) return '';
  const W = C.length * 6, max = Math.max(1e-9, ...C.map(x => Math.max(x.q, x.n1)));
  const y = v => r2(haut - Math.max(0, v) / max * (haut - 4));
  const barres = C.map((x, i) => x.q > 0 ? `<rect class="${x.partielle ? 'fv-b fv-b--partielle' : 'fv-b'}" x="${i * 6 + 1}" y="${y(x.q)}" width="4" height="${r2(haut - y(x.q))}"/>` : '').join('');
  const n1 = C.some(x => x.n1 > 0) ? `<polyline class="fv-n1" vector-effect="non-scaling-stroke" points="${C.map((x, i) => `${i * 6 + 3},${y(x.n1)}`).join(' ')}"/>` : '';
  return `<svg class="fv-graph" viewBox="0 0 ${W} ${haut}" preserveAspectRatio="none" style="height:${haut}px" role="img" aria-label="Ventes par semaine sur un an">${barres}${n1}</svg>`;
}

// ---------------------------------------------------------------- dormants
/**
 * Produits du catalogue sans vente depuis `depuis` jours (index des produits : dernière vente ; absent de l'index = jamais vendu).
 * Exclus : touches génériques, et ce qui n'entre pas dans le Conseil d'achat (`categorie` null : fruits et légumes, pain, services…).
 * Classés par argent immobilisé (prix d'achat × stock) quand le stock est connu, puis par ce qu'ils se vendaient avant.
 */
export function dormants({ index, produits, au, categorie = () => true, depuis = 60 }) {
  if (!index || !au) return [];
  const lim = dec(au, -depuis), out = [];
  for (const [e, o] of Object.entries(produits || {})) {
    if (!o || !o.base || generique(o) || !categorie(o)) continue;
    const x = index[e] || null, der = x ? x[1] : null;
    if (der && der > lim) continue;
    const stk = typeof o.stk === 'number' ? o.stk : null, pa = typeof o.pa0 === 'number' && o.pa0 > 0 ? o.pa0 : null;
    const valeur = stk > 0 && pa ? r2(stk * pa) : null;
    out.push({ e, lib: o.lib, four: o.four || '', fam: o.fam || '', derniere: der, silence: der ? ecart(der, au) : null, jamais: !x, joursVente: x ? x[2] : 0, premiere: x ? x[0] : null, stk, pa, valeur });
  }
  return out.sort((a, b) => (b.valeur ?? -1) - (a.valeur ?? -1) || b.joursVente - a.joursVente || String(b.derniere || '').localeCompare(String(a.derniere || '')));
}

// ---------------------------------------------------------------- bilan des nouveaux produits
const groupe = o => String(o.fam || '').trim() && !/cr[eé]ation/i.test(o.fam) ? `F:${o.fam.trim().toUpperCase()}` : `D:${String(o.dep || '').trim().toUpperCase()}`;
const mediane = L => { const s = L.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/** Ventes habituelles sur 30 jours des produits installés de chaque famille (vendus depuis plus d'un an, encore vendus dans les 60 derniers jours). */
export function referencesFamilles({ index, produits, au, categorie = () => true }) {
  const vieux = dec(au, -365), recent = dec(au, -60), G = {};
  for (const [e, o] of Object.entries(produits || {})) {
    if (!o || !o.base || generique(o) || !categorie(o)) continue;
    const x = index[e]; if (!x || x[0] > vieux || x[1] < recent || !(o.q > 0)) continue;
    for (const k of [groupe(o), `D:${String(o.dep || '').trim().toUpperCase()}`]) (G[k] || (G[k] = [])).push(o.q * 30 / 365);
  }
  return G;
}
/**
 * Produits dont la première vente date de 30 à 90 jours : ventes de leurs 30 premiers jours, comparées aux produits installés
 * de la même famille (médiane sur 30 jours ; le département si la famille a moins de 3 produits installés).
 * jours = { AAAAMMJJ: { ean: [q, ca] } } sur les 120 derniers jours.
 */
export function bilanNouveaux({ index, jours, produits, au, categorie = () => true, min = 30, max = 90 }) {
  if (!index || !jours || !au) return [];
  const G = referencesFamilles({ index, produits, au, categorie }), out = [];
  const du = dec(au, -max), jusqua = dec(au, -min), d30 = dec(au, -29);
  for (const [e, o] of Object.entries(produits || {})) {
    if (!o || generique(o) || !categorie(o)) continue;
    const x = index[e]; if (!x || x[0] < du || x[0] > jusqua) continue;
    const fin = dec(x[0], 29); let q = 0, ca = 0, n = 0, qr = 0, kg = false;
    for (const [d, J] of Object.entries(jours)) {
      const v = J[e]; if (!v) continue;
      if (auPoids(v[0])) kg = true;
      if (d >= x[0] && d <= fin) { q += v[0]; ca += v[1]; if (v[0] > 0) n++; }
      if (d >= d30 && d <= au) qr += v[0];
    }
    const nomDep = String(o.dep || '').replace(/\b(ls\s+)?taux\s+(r[eé]duit|normal|interm\w*)\b/i, '').trim();
    let k = groupe(o), ref = G[k], refNom = k.startsWith('F:') ? String(o.fam).trim() : nomDep;
    if (!ref || ref.length < 3) { ref = G[`D:${String(o.dep || '').trim().toUpperCase()}`]; refNom = nomDep; }
    const med = ref && ref.length >= 3 ? r2(mediane(ref)) : null, ratio = med > 0 ? q / med : null;
    const verdict = ratio == null ? 'inconnu' : ratio >= 1.5 ? 'fort' : ratio >= 0.7 ? 'moyen' : ratio >= 0.3 ? 'lent' : 'faible';
    out.push({ e, lib: o.lib, fam: refNom, premiere: x[0], age: ecart(x[0], au), q30: r2(q), ca30: r2(ca), jours30: n, recent: r2(qr), kg,
      ref: med, nRef: ref ? ref.length : 0, ratio: ratio == null ? null : r2(ratio), verdict, derniere: x[1], silence: ecart(x[1], au) });
  }
  const ordre = { faible: 0, lent: 1, inconnu: 2, moyen: 3, fort: 4 };
  return out.sort((a, b) => ordre[a.verdict] - ordre[b.verdict] || (a.ratio ?? 9) - (b.ratio ?? 9) || a.q30 - b.q30);
}
