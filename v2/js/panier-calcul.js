// Panier et produits achetés ensemble (semaine 49, partie 7) : calculs seuls, sans écran (testés hors navigateur).
// Données : action statsMois du script (version 9 ; taille des paniers depuis la version 11) : pour chaque mois, tickets, CA,
// articles par ticket, tickets jour par jour, et pour les derniers mois les paires de produits du même ticket (500 par mois au plus)
// avec le nombre de tickets où chaque code-barres apparaît.
import { dec, generique } from './rapport-calcul.js';

const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const pct = (a, b) => (b > 0 && a != null ? Math.round((a / b - 1) * 1000) / 10 : null);
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const TAILLES = ['1', '2', '3 à 5', '6 à 10', 'plus de 10'];
const moisAvant = (m, n) => { let y = +m.slice(0, 4), k = +m.slice(4, 6) - n; while (k < 1) { k += 12; y--; } return `${y}${String(k).padStart(2, '0')}`; };
export { moisAvant };
const finMois = m => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(4, 6), 0)); return `${m}${String(d.getUTCDate()).padStart(2, '0')}`; };

/** Les mois à demander au script : celui du dernier jour complet et les `n` d'avant. */
export function moisVoulus(au, n = 25) { const m = au.slice(0, 6), L = []; for (let i = n; i >= 0; i--) L.push(moisAvant(m, i)); return L; }

/**
 * Mois par mois (jours après `au` écartés : jamais un jour incomplet). Un jour sans ticket = magasin fermé.
 * Renvoie [{ mois, tickets, ca, lignes, panier, articles, jours, parJour, petits (part des tickets de 1 ou 2 articles, %), tailles, partiel }].
 */
export function moisPanier(stats, au) {
  const out = [];
  for (const m of Object.keys(stats || {}).sort()) {
    const S = stats[m]; if (!S) continue;
    let t = 0, ca = 0, n = 0, jours = 0;
    if (S.parJour && Object.keys(S.parJour).length) {
      for (const [d, v] of Object.entries(S.parJour)) { if (d > au) continue; if (v[0] > 0) jours++; t += v[0]; ca += v[1]; n += v[2]; }
    } else { t = S.tickets || 0; ca = S.ca || 0; n = S.lignes || 0; }
    if (!t) continue;
    const partiel = finMois(m) > au;
    const tl = Array.isArray(S.tailles) && S.tailles.length === 5 && !partiel ? S.tailles : null;
    const tot = tl ? tl.reduce((a, x) => a + x, 0) : 0;
    out.push({ mois: m, tickets: t, ca: r2(ca), lignes: n, panier: r2(ca / t), articles: r2(n / t), jours, parJour: jours ? r1(t / jours) : null,
      petits: tot ? r1((tl[0] + tl[1]) / tot * 100) : null, tailles: tl, taillesCa: tl && Array.isArray(S.taillesCa) ? S.taillesCa : null, partiel });
  }
  return out;
}

const somme = L => { const t = L.reduce((a, x) => a + x.tickets, 0), ca = L.reduce((a, x) => a + x.ca, 0), n = L.reduce((a, x) => a + x.lignes, 0), j = L.reduce((a, x) => a + x.jours, 0);
  const tl = L.every(x => x.tailles) ? L.reduce((a, x) => a.map((v, i) => v + x.tailles[i]), [0, 0, 0, 0, 0]) : null, tt = tl ? tl.reduce((a, x) => a + x, 0) : 0;
  return { tickets: t, ca: r2(ca), panier: t ? r2(ca / t) : null, articles: t ? r2(n / t) : null, jours: j, parJour: j ? r1(t / j) : null, petits: tt ? r1((tl[0] + tl[1]) / tt * 100) : null, mois: L.length }; };

/** Deux périodes comparées : les 12 derniers mois complets contre les 12 d'avant ; sinon les 3 derniers contre les mêmes l'an dernier. */
export function comparaison(L) {
  const C = L.filter(x => !x.partiel);
  if (C.length >= 24) { const a = C.slice(-12), b = C.slice(-24, -12); return { type: '12', a: somme(a), b: somme(b), duA: a[0].mois, auA: a[11].mois, duB: b[0].mois, auB: b[11].mois }; }
  if (C.length >= 15) { const a = C.slice(-3), b = C.slice(-15, -12); return { type: '3', a: somme(a), b: somme(b), duA: a[0].mois, auA: a[2].mois, duB: b[0].mois, auB: b[2].mois }; }
  return null;
}
const signe = n => { const v = Math.round(Math.abs(n)); return v === 0 ? '0 %' : `${n >= 0 ? '+' : '−'}${v.toLocaleString('fr-FR')} %`; };

/**
 * La phrase qui dit d'où vient l'évolution du chiffre d'affaires, et pourquoi c'est utile de le savoir.
 * CA = nombre de clients (tickets) × panier moyen ; la part de chacun se lit sur les logarithmes (elles s'additionnent).
 */
export function explication(cmp) {
  if (!cmp) return null;
  const { a, b } = cmp, eCA = pct(a.ca, b.ca), eT = pct(a.tickets, b.tickets), eP = pct(a.panier, b.panier);
  const per = cmp.type === '12' ? 'sur les 12 derniers mois, comparés aux 12 d\'avant' : 'sur les 3 derniers mois, comparés aux mêmes mois l\'an dernier';
  const lT = Math.log(a.tickets / b.tickets), lP = Math.log(a.panier / b.panier), lCA = lT + lP;
  let moteur, phrase;
  const cl = `${eT >= 0 ? 'plus' : 'moins'} de clients (${signe(eT)})`, pa = `un panier ${eP >= 0 ? 'plus gros' : 'plus petit'} (${signe(eP)})`;
  if (Math.abs(eCA) < 2) { moteur = 'stable'; phrase = `Ton chiffre d'affaires est stable ${per} (${signe(eCA)}) : ${cl}, ${pa}.`; }
  else {
    const haut = eCA > 0, verbe = haut ? 'monte' : 'baisse';
    const avec = l => Math.abs(l) < 0.005 || Math.sign(l) === Math.sign(lCA); // une part qui bouge de moins de 0,5 % ne compte pas « contre »
    if (avec(lT) && avec(lP)) {
      const part = lT / lCA;
      if (part >= 0.65) { moteur = 'clients'; phrase = `Ton chiffre d'affaires ${verbe} ${per} (${signe(eCA)}), surtout parce que tu as ${cl}. Le panier bouge peu (${signe(eP)}).`; }
      else if (part <= 0.35) { moteur = 'panier'; phrase = `Ton chiffre d'affaires ${verbe} ${per} (${signe(eCA)}), surtout parce que chaque client achète ${haut ? 'plus' : 'moins'} : panier ${signe(eP)}. Le nombre de clients bouge peu (${signe(eT)}).`; }
      else { moteur = 'les deux'; phrase = `Ton chiffre d'affaires ${verbe} ${per} (${signe(eCA)}), autant par ${cl} que par ${pa}.`; }
    } else if (Math.sign(lT) === Math.sign(lCA)) { moteur = 'clients'; phrase = `Ton chiffre d'affaires ${verbe} ${per} (${signe(eCA)}), à cause du nombre de clients (${signe(eT)}), alors que le panier va dans l'autre sens (${signe(eP)}).`; }
    else { moteur = 'panier'; phrase = `Ton chiffre d'affaires ${verbe} ${per} (${signe(eCA)}), à cause du panier (${signe(eP)}), alors que le nombre de clients va dans l'autre sens (${signe(eT)}).`; }
  }
  const utile = moteur === 'clients'
    ? (eT >= 0 ? 'Ce qui marche : faire venir du monde. La marge de progrès : faire prendre un article de plus à chaque client (produits achetés ensemble, mises en avant).' : 'À surveiller : il vient moins de monde. Regarde l\'affluence par heure et ce qui a changé (horaires, vitrine, concurrence).')
    : moteur === 'panier'
    ? (eP >= 0 ? 'Ce qui marche : tes rayons et tes mises en avant font acheter plus. La marge de progrès : faire venir de nouveaux clients.' : 'À surveiller : chaque client achète moins. Regarde les produits achetés ensemble et les ruptures.')
    : 'Savoir d\'où vient le chiffre te dit où agir : plus de clients, c\'est faire venir du monde ; un plus gros panier, c\'est mieux placer et associer les produits.';
  return { eCA, eT, eP, moteur, phrase, utile };
}

// ---------------------------------------------------------------- produits achetés ensemble
/** Rayon d'un produit pour le filtre (les familles du Conseil d'achat, plus les fruits et légumes) ; null = hors analyse. */
export function rayonDe(o, categorie) {
  if (!o) return null;
  const c = categorie ? categorie(o) : null; if (c) return c.nom;
  return /FRUIT|LEG/i.test(`${o.dep || ''} ${o.fam || ''}`) ? 'Fruits et légumes' : null;
}
/** Les évidences mises de côté : pain, sacs de caisse, touches « divers », et ce qui n'est pas un produit (services, consigne…). */
export function evidence(o, categorie) {
  if (!o) return 'inconnu';
  if (generique(o)) return 'divers';
  if (/BOULANG/i.test(o.dep || '')) return 'pain';
  const lib = String(o.lib || '').toUpperCase();
  if (/^SACS?\b/.test(lib) && !/POUBELLE|CONGEL|KG|ZIP/.test(lib)) return 'sac';
  if (!rayonDe(o, categorie)) return 'hors';
  return '';
}
const sur = p => (p >= 0.095 ? `${Math.round(p * 10)} fois sur 10` : `${Math.max(1, Math.round(p * 100))} fois sur 100`);
export { sur };

/**
 * Les paires de plusieurs mois réunies. `courant` : part des tickets au-dessus de laquelle un produit est une évidence (0,10 = un ticket sur dix).
 * Renvoie { N, mois, paires: [{ a, b, n, pAB (B quand A), pBA, base (B dans un ticket quelconque), lift, rayonA, rayonB }], ecartes }.
 */
export function ensemble(stats, produits, { categorie = null, courant = 0.10, min = 6, liftMin = 2 } = {}) {
  const mois = Object.keys(stats || {}).filter(m => stats[m] && Array.isArray(stats[m].paires) && stats[m].eanTickets).sort();
  let N = 0; const nE = {}, nP = {};
  for (const m of mois) {
    const S = stats[m]; N += S.tickets || 0;
    for (const [e, k] of Object.entries(S.eanTickets)) nE[e] = (nE[e] || 0) + k;
    for (const [x, y, k] of S.paires) { const c = x < y ? `${x}|${y}` : `${y}|${x}`; nP[c] = (nP[c] || 0) + k; }
  }
  const ecartes = {}, raison = {};
  const motif = e => { if (e in raison) return raison[e]; const o = produits[e]; let r = evidence(o, categorie); if (!r && N && nE[e] / N > courant) r = 'courant'; raison[e] = r; if (r && o && r !== 'inconnu') (ecartes[r] || (ecartes[r] = new Set())).add(e); return r; };
  const out = [];
  for (const [c, n] of Object.entries(nP)) {
    if (n < min) continue;
    const [x, y] = c.split('|');
    if (motif(x) || motif(y)) continue;
    const nx = nE[x] || n, ny = nE[y] || n;
    // A = celui qui « appelle » l'autre : on lit « quand on achète A, B est dans le ticket … » dans le sens le plus fort
    const [a, b, na, nb] = n / nx >= n / ny ? [x, y, nx, ny] : [y, x, ny, nx];
    const pAB = n / na, pBA = n / nb, base = N ? nb / N : 0, lift = base ? pAB / base : 0;
    if (lift < liftMin) continue;
    out.push({ a, b, n, na, nb, pAB: Math.round(pAB * 1000) / 1000, pBA: Math.round(pBA * 1000) / 1000, base: Math.round(base * 10000) / 10000, lift: r1(lift),
      rayonA: rayonDe(produits[a], categorie), rayonB: rayonDe(produits[b], categorie) });
  }
  out.sort((p, q) => q.n - p.n || q.pAB - p.pAB);
  return { N, mois, paires: out, ecartes: Object.fromEntries(Object.entries(ecartes).map(([k, s]) => [k, [...s].sort((p, q) => (nE[q] || 0) - (nE[p] || 0))])), nE };
}
/** Tri : « souvent » (le plus de tickets ensemble) ou « surprise » (le plus au-dessus de l'habitude). */
export const trier = (L, tri) => (tri === 'surprise' ? [...L].sort((p, q) => q.lift - p.lift || q.n - p.n) : L);
/** Filtre par rayon : la paire est gardée si l'un des deux produits est dans le rayon. */
export const duRayon = (L, rayon) => (rayon ? L.filter(p => p.rayonA === rayon || p.rayonB === rayon) : L);

/** L'idée en une ligne. Pas de prix proposé : un lot se crée dans StorePOS, avec le prix que le gérant choisit. */
export function idee(p, nom, classe = () => null) {
  const A = nom(p.a), B = nom(p.b);
  if (p.pAB >= 0.3 && p.pBA >= 0.3) return `Ils vont ensemble : un lot ${A} + ${B} à tester (prix à choisir dans StorePOS).`;
  const cA = classe(p.a), cB = classe(p.b);
  if ((cA === 'A' || cA === 'B') && (cB === 'C' || cB === 'D' || !cB)) return `Mets ${B} en avant à côté de ${A} : ${A} se vend bien, ${B} peut en profiter.`;
  if (p.rayonA && p.rayonA === p.rayonB) return `Range ${B} juste à côté de ${A}.`;
  return `Mets un rappel de ${B} près de ${A} (bout de rayon ou caisse) : ils ne sont pas dans le même rayon.`;
}

/** « Souvent acheté avec » pour la fiche d'un produit : les 3 produits les plus souvent dans le même ticket. */
export function souventAvec(E, e, { max = 3, min = 4 } = {}) {
  if (!E || !E.nE[e]) return [];
  const L = [];
  for (const p of E.paires) {
    if (p.n < min) continue;
    if (p.a === e) L.push({ e: p.b, n: p.n, p: p.n / p.na }); else if (p.b === e) L.push({ e: p.a, n: p.n, p: p.n / p.nb });
  }
  return L.sort((x, y) => y.n - x.n).slice(0, max).map(x => ({ ...x, p: Math.round(x.p * 1000) / 1000, nE: E.nE[e] }));
}
export { dec };
