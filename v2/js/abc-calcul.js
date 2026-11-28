// Classement A/B/C/D des produits (semaine 49, partie 6) : calculs purs, sans écran ni réseau (testables seuls).
// Mieux qu'un classement par chiffre d'affaires : on combine le chiffre d'affaires des 90 derniers jours, la régularité
// (jours de vente sur les jours d'ouverture), la marge quand le prix d'achat du catalogue existe, puis la tendance.
// A = indispensables (jamais en rupture), B = bonnes ventes, C = petites ventes, D = à sortir (aucune vente depuis 90 jours).
// Rien n'est estimé : sans prix d'achat, la marge est dite inconnue et ne compte pas ; un jour sans clôture est un jour fermé.
import { dec, generique, joursOuverts } from './rapport-calcul.js';

export const JOURS_ABC = 90;
export const CLASSES = {
  A: { nom: 'Indispensables', court: 'A', texte: 'Vendus presque tous les jours et parmi les plus gros chiffres : ne jamais être en rupture.' },
  B: { nom: 'Bonnes ventes', court: 'B', texte: 'Vendus souvent, ou en forte hausse : à suivre normalement.' },
  C: { nom: 'Petites ventes', court: 'C', texte: 'Vendus de temps en temps : en racheter peu à la fois.' },
  D: { nom: 'À sortir', court: 'D', texte: 'Aucune vente depuis 90 jours : à ne plus racheter, à écouler.' }
};
// Poids du score (sur 1) : chiffre d'affaires, régularité, marge en euros. Sans prix d'achat, la marge est remplacée par le chiffre d'affaires.
const POIDS = { ca: 0.45, reg: 0.35, marge: 0.2 };
const SEUIL_A = 0.7, SEUIL_B = 0.5, REG_A = 0.4; // A : bon score et vendu au moins 2 jours sur 5 (calé sur les tickets de 2026 : environ 80 produits)
const r2 = x => Math.round(x * 100) / 100;
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const ent = x => Math.round(x).toLocaleString('fr-FR');
const auPoids = q => Math.round(q * 1000) % 1000 !== 0;

/** Rang centile (0 = le plus petit, 1 = le plus grand) de chaque valeur dans la liste. */
function centiles(L) {
  const s = L.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), out = Array(L.length);
  for (let k = 0; k < s.length;) { let j = k; while (j + 1 < s.length && s[j + 1][0] === s[k][0]) j++; const p = s.length > 1 ? ((k + j) / 2) / (s.length - 1) : 1; for (let t = k; t <= j; t++) out[s[t][1]] = p; k = j + 1; }
  return out;
}
/** Marge unitaire HT d'après le catalogue : prix de vente TTC ramené au HT moins le prix d'achat HT. null si un prix manque. */
export function margeUnitaire(o) {
  if (!o || !(o.prix > 0) || !(o.pa0 > 0)) return null;
  const tva = typeof o.tva === 'number' && o.tva >= 0 && o.tva < 30 ? o.tva : null; if (tva == null) return null;
  const ht = o.prix / (1 + tva / 100);
  return { euros: r2(ht - o.pa0), taux: Math.round((ht - o.pa0) / ht * 100) };
}

/**
 * Classement de tous les produits du catalogue.
 * jours = { AAAAMMJJ: { ean: [q, ca] } } sur les 90 derniers jours (action ventesJours) ; caJours = CA_JOUR (jours d'ouverture) ;
 * index = première et dernière vente ; categorie(o) = null pour ce qui n'entre pas dans le Conseil d'achat (fruits et légumes, pain…).
 * Renvoie { au, jo, classes: { ean: { c, raison, … } }, compte, sansMarge }.
 */
export function classer({ jours, joursN1 = null, caJours, au, produits, index = null, categorie = () => true }) {
  const O = joursOuverts(caJours, dec(au, -(JOURS_ABC - 1)), au), jo = O.length;
  // les mêmes 90 jours il y a un an (364 jours avant : mêmes jours de la semaine), pour une tendance qui ne confond pas saison et baisse
  const O1 = joursN1 ? joursOuverts(caJours, dec(au, -(JOURS_ABC - 1) - 364), dec(au, -364)) : [];
  const d30 = dec(au, -29), out = {}, vendus = [];
  for (const [e, o] of Object.entries(produits || {})) {
    if (!o || !o.base || generique(o)) continue;
    let q = 0, ca = 0, jv = 0, q30 = 0, kg = false;
    for (const d of O) { const v = jours[d] && jours[d][e]; if (!v) continue; q += v[0]; ca += v[1]; if (v[0] > 0) jv++; if (d >= d30) q30 += v[0]; if (auPoids(v[0])) kg = true; }
    const x = index ? index[e] : null;
    if (x && x[0] > dec(au, -30)) { out[e] = { c: null, nouveau: true, raison: `Nouveau : première vente le ${fr(x[0])}, classé après 30 jours de vente.` }; continue; }
    if (!(q > 0)) {
      if (!categorie(o)) continue; // fruits et légumes, pain, services : pas « à sortir » pour autant (saisons)
      const der = x ? x[1] : null;
      out[e] = { c: 'D', ca90: 0, q90: 0, jv: 0, jo, der: der || '', raison: der ? `À sortir : aucune vente depuis le ${fr(der)}.` : 'À sortir : jamais vendu depuis le début des tickets (juillet 2022).' };
      continue;
    }
    const q60 = q - q30;
    let qN1 = null; if (O1.length >= 60) { qN1 = 0; for (const d of O1) { const v = joursN1[d] && joursN1[d][e]; if (v) qN1 += v[0]; } }
    // tendance : sur un an quand l'an dernier a assez de ventes, sinon les 30 derniers jours contre les 60 d'avant
    const an = qN1 != null && qN1 >= 5, tend = an ? r2(q / qN1) : q60 > 0 ? r2((q30 / 30) / (q60 / 60)) : null;
    const m = margeUnitaire(o);
    vendus.push({ e, o, q: r2(q), ca: r2(ca), jv, q30: r2(q30), q60: r2(q60), qN1: qN1 == null ? null : r2(qN1), tendAn: an, tend, m, mE: m ? r2(m.euros * q) : null, kg });
  }
  // rangs
  const pCA = centiles(vendus.map(v => v.ca)), avecM = vendus.filter(v => v.mE != null), pM = centiles(avecM.map(v => v.mE));
  const pMarge = new Map(avecM.map((v, i) => [v.e, pM[i]]));
  const parCA = vendus.slice().sort((a, b) => b.ca - a.ca); parCA.forEach((v, i) => { v.rang = i + 1; });
  for (const [i, v] of vendus.entries()) {
    const reg = jo ? v.jv / jo : 0, pm = pMarge.has(v.e) ? pMarge.get(v.e) : pCA[i];
    const score = r2(POIDS.ca * pCA[i] + POIDS.reg * reg + POIDS.marge * pm);
    let c = score >= SEUIL_A && reg >= REG_A ? 'A' : score >= SEUIL_B ? 'B' : 'C', note = '';
    // la tendance corrige : un indispensable qui s'effondre redescend, une petite vente qui décolle remonte
    if (c === 'A' && v.tend != null && v.tend < 0.5 && (v.tendAn ? v.qN1 : v.q60) >= 10) { c = 'B'; note = 'baisse'; }
    else if (c === 'C' && v.tend != null && v.tend >= 2 && (v.tendAn ? v.q : v.q30) >= 6) { c = 'B'; note = 'hausse'; }
    out[v.e] = { c, score, ca90: v.ca, q90: v.q, jv: v.jv, jo, rang: v.rang, tend: v.tend, tendAn: v.tendAn, qN1: v.qN1, marge: v.m ? v.m.taux : null, margeE: v.mE, kg: v.kg, raison: raison(c, v, jo, note) };
  }
  const compte = { A: 0, B: 0, C: 0, D: 0 };
  for (const x of Object.values(out)) if (x.c) compte[x.c]++;
  return { au, jo, classes: out, compte, sansMarge: vendus.length - avecM.length, vendus: vendus.length };
}

function tendTexte(t, an) {
  if (t == null) return '';
  const p = Math.round((t - 1) * 100), sur = an ? 'sur un an' : 'sur 30 jours';
  return Math.abs(p) < 20 ? `stable ${sur}` : p > 0 ? `en hausse (+${p} % ${sur})` : `en baisse (${p} % ${sur})`;
}
/** Une ligne : pourquoi ce produit est dans sa classe. */
function raison(c, v, jo, note) {
  const reg = `vendu ${v.jv} jour${v.jv > 1 ? 's' : ''} sur ${jo}`;
  const ca = `${ent(v.ca)} € en 90 jours (${v.rang}${v.rang === 1 ? 'er' : 'e'} du magasin)`;
  const marge = v.m ? `marge ${v.m.taux} %` : 'marge inconnue (pas de prix d\'achat)';
  const t = tendTexte(v.tend, v.tendAn);
  if (note === 'baisse') return `Indispensable d'habitude, mais ${t} : à surveiller · ${reg} · ${ca}.`;
  if (note === 'hausse') return `Petite vente qui décolle, ${t} · ${reg} · ${ca}.`;
  const tete = c === 'A' ? 'Indispensable' : c === 'B' ? 'Bonne vente' : 'Petite vente';
  return `${tete} : ${reg} · ${ca} · ${marge}${t ? ` · ${t}` : ''}.`;
}

/** Ordre d'affichage : A, B, C, D puis le score ; les D arrêtés le plus récemment d'abord (jamais vendus à la fin). */
export const ORDRE = { A: 0, B: 1, C: 2, D: 3 };
export function trier(classes) {
  return Object.entries(classes).filter(([, x]) => x.c).sort((a, b) => ORDRE[a[1].c] - ORDRE[b[1].c] || (b[1].score ?? 0) - (a[1].score ?? 0) || b[1].ca90 - a[1].ca90 || String(b[1].der || '').localeCompare(String(a[1].der || ''))).map(([e, x]) => ({ e, ...x }));
}
