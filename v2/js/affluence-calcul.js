// Affluence par heure (semaine 49, partie 6) : calculs purs, sans écran ni réseau (testables seuls).
// Entrée : action « heures » du script (version 9) = { AAAAMMJJ: { "09": [CA TTC, tickets] } }, un ticket = un client.
// Moyenne par jour d'ouverture de chaque jour de la semaine : un jour sans ticket est un jour fermé, il ne compte pas.
import { dec, ANOMALIES } from './rapport-calcul.js';

export const SEMAINES = 8;
export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const ms = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
const jourSem = d => (new Date(ms(d)).getUTCDay() + 6) % 7; // 0 = lundi
const r1 = x => Math.round(x * 10) / 10;
const r2 = x => Math.round(x * 100) / 100;
const pct = (a, b) => b > 0 ? Math.round((a / b - 1) * 100) : null;

/** Les deux périodes demandées au script : les 8 dernières semaines et les mêmes 8 semaines il y a un an (364 jours avant). */
export function periodes(au, semaines = SEMAINES) {
  const du = dec(au, -(7 * semaines - 1));
  return { du, au, duN1: dec(du, -364), auN1: dec(au, -364) };
}

/**
 * Grille jour de la semaine × heure. H = heures du script, du/au = bornes « AAAAMMJJ ».
 * Renvoie { cellules[j][h] = { ca, cl } (moyennes par jour d'ouverture), heures: ["08"…], ouverts[j], parJour[j], parHeure[h], total }.
 */
export function grille(H, du, au) {
  const somme = Array.from({ length: 7 }, () => ({})), ouverts = Array(7).fill(0), totH = {};
  let ca = 0, cl = 0, n = 0;
  for (const [d, X] of Object.entries(H || {})) {
    if (d < du || d > au || ANOMALIES.has(d)) continue;
    const hs = Object.entries(X || {}); if (!hs.some(([, v]) => v[1] > 0)) continue;
    const j = jourSem(d); ouverts[j]++; n++;
    for (const [h, v] of hs) { const s = somme[j][h] || (somme[j][h] = [0, 0]); s[0] += v[0]; s[1] += v[1]; totH[h] = (totH[h] || 0) + v[1]; ca += v[0]; cl += v[1]; }
  }
  // heures gardées : au moins un client par semaine en moyenne (pas les tickets isolés d'une ouverture tardive)
  const semaines = Math.max(1, n / 7);
  const heures = Object.keys(totH).filter(h => totH[h] >= semaines).sort();
  const cellules = somme.map((S, j) => Object.fromEntries(heures.map(h => [h, ouverts[j] && S[h] ? { ca: r2(S[h][0] / ouverts[j]), cl: r1(S[h][1] / ouverts[j]) } : { ca: 0, cl: 0 }])));
  const parJour = somme.map((S, j) => { let a = 0, b = 0; for (const v of Object.values(S)) { a += v[0]; b += v[1]; } return ouverts[j] ? { ca: r2(a / ouverts[j]), cl: r1(b / ouverts[j]) } : null; });
  const parHeure = Object.fromEntries(heures.map(h => { let a = 0, b = 0; for (const S of somme) if (S[h]) { a += S[h][0]; b += S[h][1]; } return [h, n ? { ca: r2(a / n), cl: r1(b / n) } : { ca: 0, cl: 0 }]; }));
  return { du, au, heures, cellules, ouverts, jours: n, parJour, parHeure, total: { ca: r2(ca), cl, parJour: n ? r2(ca / n) : 0, clParJour: n ? r1(cl / n) : 0, panier: cl ? r2(ca / cl) : null } };
}

/** Intensité 0 à 3 d'une valeur par rapport au maximum de la grille (pour la couleur). */
export function niveau(v, max) { if (!(v > 0) || !(max > 0)) return 0; const x = v / max; return x > 0.75 ? 3 : x > 0.5 ? 2 : x > 0.25 ? 1 : 0; }
export function maximum(G, cle) { let m = 0; for (const C of G.cellules) for (const h of G.heures) m = Math.max(m, C[h][cle]); return m; }

/** « de 17 h à 19 h » : regroupe les heures qui se suivent. */
function plages(hs) {
  const n = hs.map(Number).sort((a, b) => a - b), out = [];
  for (const h of n) { const p = out[out.length - 1]; if (p && h === p[1] + 1) p[1] = h; else out.push([h, h]); }
  return out.map(([a, b]) => a === b ? `de ${a} h à ${a + 1} h` : `de ${a} h à ${b + 1} h`);
}
/** Les cellules (jour, heure) les plus hautes ou les plus basses, regroupées par jour. Les creuses : sans la première et la dernière heure (heures entamées). */
export function extremes(G, cle = 'cl', n = 4) {
  const tout = [];
  G.cellules.forEach((C, j) => { if (!G.ouverts[j]) return; G.heures.forEach((h, i) => tout.push({ j, h, i, v: C[h][cle] })); });
  const pleines = tout.slice().sort((a, b) => b.v - a.v).slice(0, n);
  const milieu = tout.filter(x => x.i > 0 && x.i < G.heures.length - 1 && x.v > 0);
  const creuses = milieu.slice().sort((a, b) => a.v - b.v).slice(0, n);
  const phrase = L => { const par = {}; for (const x of L) (par[x.j] = par[x.j] || []).push(x.h); return Object.keys(par).map(Number).sort((a, b) => a - b).map(j => `le ${JOURS[j]} ${plages(par[j]).join(' et ')}`).join(', '); };
  return { pleines, creuses, textePleines: phrase(pleines), texteCreuses: phrase(creuses) };
}

const TRANCHES = [['le matin (avant midi)', h => h < 12], ['le midi (12 h – 14 h)', h => h >= 12 && h < 14], ['l\'après-midi (14 h – 18 h)', h => h >= 14 && h < 18], ['le soir (après 18 h)', h => h >= 18]];
/** Comparaison avec la même période l'an dernier : CA et clients par jour, panier, et par tranche horaire. */
export function comparer(G, N1) {
  if (!N1 || !N1.jours) return null;
  const t = G.total, u = N1.total;
  const tranches = TRANCHES.map(([nom, f]) => {
    const s = X => { let a = 0, b = 0; for (const [h, v] of Object.entries(X.parHeure)) if (f(+h)) { a += v.ca; b += v.cl; } return { ca: a, cl: b }; };
    const a = s(G), b = s(N1);
    return { nom, cl: r1(a.cl), clN1: r1(b.cl), ecartCl: pct(a.cl, b.cl), ca: r2(a.ca), caN1: r2(b.ca), ecartCa: pct(a.ca, b.ca) };
  }).filter(x => x.cl > 0 || x.clN1 > 0);
  const parHeure = [...new Set([...G.heures, ...N1.heures])].sort().map(h => ({ h, cl: G.parHeure[h]?.cl || 0, clN1: N1.parHeure[h]?.cl || 0, ecart: pct(G.parHeure[h]?.cl || 0, N1.parHeure[h]?.cl || 0) }));
  return {
    caJour: t.parJour, caJourN1: u.parJour, ecartCa: pct(t.parJour, u.parJour),
    clJour: t.clParJour, clJourN1: u.clParJour, ecartCl: pct(t.clParJour, u.clParJour),
    panier: t.panier, panierN1: u.panier, ecartPanier: pct(t.panier, u.panier), tranches, parHeure
  };
}
/** Une phrase sur la tranche qui gagne et celle qui perd le plus de clients. */
export function phraseN1(c) {
  if (!c) return '';
  const T = c.tranches.filter(x => x.ecartCl != null && x.clN1 >= 3);
  if (!T.length) return '';
  const haut = T.slice().sort((a, b) => b.ecartCl - a.ecartCl)[0], bas = T.slice().sort((a, b) => a.ecartCl - b.ecartCl)[0];
  const f = x => `${x.ecartCl >= 0 ? '+' : ''}${x.ecartCl} % de clients ${x.nom}`;
  return haut === bas ? `Sur un an : ${f(haut)}.` : `Sur un an : ${f(haut)}, ${f(bas)}.`;
}
