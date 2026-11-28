// Suivi de l'objectif (semaine 49, partie 6) : calculs purs, sans écran ni réseau (testables seuls).
// Objectif du gérant : valoriser le fonds de commerce à 300 000 € en moins de 24 mois en augmentant le chiffre d'affaires.
// L'appli ne calcule AUCUNE valeur du fonds (pas de coefficient inventé) : elle montre le chiffre d'affaires réel et une projection
// de fin d'année présentée comme telle. Source : le CA officiel de chaque clôture (CA_JOUR), jour par jour. Les lignes de tickets
// ne suffisent pas : quelques lignes sans code-barres (environ 0,4 % du CA en 2023) n'y sont pas comptées.
import { dec, ANOMALIES } from './rapport-calcul.js';

export const OBJECTIF = { valeur: 300000, mois: 24 };
export const DEBUT = '20220728'; // premier jour de StorePOS
export const REPERES = { 2023: 314184, 2024: 364545, 2025: 408036 }; // CA officiels annoncés par le gérant (contrôle)
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const r2 = x => Math.round(x * 100) / 100;
const pct = (a, b) => b > 0 ? Math.round((a / b - 1) * 1000) / 10 : null; // une décimale
const finMois = m => { const y = +m.slice(0, 4), n = +m.slice(4, 6); return `${m}${String(new Date(Date.UTC(y, n, 0)).getUTCDate()).padStart(2, '0')}`; };
/** Même jour du calendrier l'an dernier (le 29 février devient le 28). */
export const anDernier = d => { const y = +d.slice(0, 4) - 1, md = d.slice(4) === '0229' ? '0228' : d.slice(4); return `${y}${md}`; };

/** CA par jour (AAAAMMJJ → €) depuis les lignes CA_JOUR [date, CA, …] (une ligne par jour de clôture). */
export function caParJour(...listes) {
  const J = {};
  for (const L of listes) for (const x of L || []) if (x && /^\d{8}$/.test(x[0]) && !(x[0] in J)) J[x[0]] = x[1];
  return J;
}
const somme = (J, du, au) => { let s = 0; for (const [j, v] of Object.entries(J)) if (j >= du && j <= au) s += v; return r2(s); };

/**
 * Tout le suivi. J = CA officiel par jour (caParJour) ; au = dernier jour complet « AAAAMMJJ ».
 * Renvoie { glissant, annees, mensuel, projection }.
 */
export function suivi(J, au, depuis = 2023) {
  // 12 mois glissants contre les 12 mois d'avant
  const g = somme(J, dec(au, -364), au), gAvant = somme(J, dec(au, -729), dec(au, -365));
  const debutDonnees = Object.keys(J).sort()[0] || au;
  const glissant = { du: dec(au, -364), au, ca: g, avant: gAvant, ecart: dec(au, -729) >= debutDonnees ? pct(g, gAvant) : null };
  // années civiles
  const an = +au.slice(0, 4), annees = [];
  for (let y = depuis; y <= an; y++) {
    const fin = y === an ? au : `${y}1231`, ca = somme(J, `${y}0101`, fin);
    const n1 = y === an ? somme(J, `${y - 1}0101`, anDernier(au)) : somme(J, `${y - 1}0101`, `${y - 1}1231`);
    annees.push({ annee: y, ca, partiel: y === an && au.slice(4) !== '1231', jusqua: fin, n1, ecart: `${y - 1}0101` >= debutDonnees && n1 > 0 ? pct(ca, n1) : null, repere: REPERES[y] ?? null });
  }
  // mois par mois
  const mensuel = [];
  for (let y = depuis; y <= an; y++) for (let m = 1; m <= 12; m++) {
    const k = `${y}${String(m).padStart(2, '0')}`; if (k > au.slice(0, 6)) break;
    const fin = finMois(k) > au ? au : finMois(k), ca = somme(J, `${k}01`, fin);
    const kN1 = `${y - 1}${k.slice(4)}`, finN1 = fin === au ? anDernier(au) : finMois(kN1);
    const n1 = somme(J, `${kN1}01`, finN1), anomalie = [...ANOMALIES].some(d => d.startsWith(k) || d.startsWith(kN1));
    mensuel.push({ mois: k, ca, partiel: fin !== finMois(k), jusqua: fin, n1: n1 || null, ecart: n1 > 0 && !anomalie && `${kN1}01` >= debutDonnees ? pct(ca, n1) : null });
  }
  return { glissant, annees, mensuel, projection: projection(J, au) };
}

/**
 * Projection de fin d'année au rythme actuel : CA depuis le 1er janvier + CA des mêmes jours restants l'an dernier
 * × la progression constatée depuis le 1er janvier. Ce n'est pas une promesse : c'est « si la fin d'année progresse comme le début ».
 * On donne aussi le cas « comme l'an dernier » (sans progression) pour comparer.
 */
export function projection(J, au) {
  const y = au.slice(0, 4); if (au.slice(4) === '1231') return null;
  const ytd = somme(J, `${y}0101`, au), ytdN1 = somme(J, `${+y - 1}0101`, anDernier(au));
  const resteN1 = somme(J, dec(anDernier(au), 1), `${+y - 1}1231`), anN1 = somme(J, `${+y - 1}0101`, `${+y - 1}1231`);
  if (!(ytdN1 > 0) || !(resteN1 > 0)) return null;
  const taux = ytd / ytdN1;
  return { annee: +y, au, ytd, ytdN1, progression: pct(ytd, ytdN1), resteN1, commeAnDernier: r2(ytd + resteN1), auRythme: r2(ytd + resteN1 * taux), anN1, ecartAnN1: pct(ytd + resteN1 * taux, anN1) };
}
