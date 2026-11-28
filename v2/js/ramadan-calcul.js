// Ramadan approfondi (semaine 49, partie 3) : calculs purs, sans écran, testables seuls.
// Source : ramadan-jours.json du script (version 9) : pour chaque Ramadan 2023 à 2026, du 42e jour avant le début
// jusqu'à 2 jours après l'Aïd, le CA et les tickets de chaque jour, et les quantités jour par jour de chaque produit.
// Règle des quantités inchangée (ramadan.js, prevoir) : moyenne pondérée des Ramadans, le plus récent compte le plus,
// sans tendance récente. Ici on ne fait que répartir ces quantités dans le temps (avant, début, milieu, fin).

export const AVANT = 21;            // on montre les 3 semaines d'avant
const BASE_DU = 42, BASE_AU = 22;   // jour « normal » : moyenne de J-42 à J-22 (3 semaines entières, avant tout effet du Ramadan)
const DERNIERS = 10;                // les 10 derniers jours avant l'Aïd
const ms = d => new Date(d + 'T12:00').getTime();
const iso = t => new Date(t).toISOString().slice(0, 10);
export const decaler = (d, n) => iso(ms(d) + n * 864e5);
export const ecart = (a, b) => Math.round((ms(a) - ms(b)) / 864e5);
const somme = a => a.reduce((s, x) => s + x, 0);
const moy = a => a.length ? somme(a) / a.length : 0;
const dIso = j => `${j.slice(0, 4)}-${j.slice(4, 6)}-${j.slice(6)}`;
export const jourSemaine = d => new Date(d + 'T12:00').getDay(); // 0 dimanche … 6 samedi

/** Repères d'un Ramadan : indices dans les tableaux du script. k = jour par rapport au début (k=0 : premier jour de jeûne). */
export function reperes(r) {
  const i0 = ecart(r.debut, r.du), iA = ecart(r.aid, r.du), n = iA - i0; // n jours de jeûne (29 ou 30)
  return { i0, iA, n };
}

/** Le magasin entier, un Ramadan : série de J-21 à l'Aïd, en euros et en « fois un jour normal », et les pics. */
export function magasinAnnee(r) {
  const { i0, iA, n } = reperes(r), J = r.jours;
  const ca = i => (J[i] && J[i][1]) || 0;
  const base = moy(J.slice(i0 - BASE_DU, i0 - BASE_AU + 1).map(x => x[1]));
  const serie = [];
  for (let i = i0 - AVANT; i <= iA; i++) serie.push({ k: i - i0, date: dIso(J[i][0]), ca: ca(i), tickets: J[i][2] || 0, idx: base ? ca(i) / base : 0 });
  const ram = serie.filter(x => x.k >= 0 && x.k < n), avant = serie.filter(x => x.k < 0);
  const pct = v => base ? Math.round((v / base - 1) * 100) : null;
  const we = ram.filter(x => [0, 6].includes(jourSemaine(x.date))), sem = ram.filter(x => ![0, 6].includes(jourSemaine(x.date)));
  // démarrage : premier jour avant le début à partir duquel chaque semaine glissante dépasse un jour normal de 10 %
  let demarre = 0;
  for (let k = -AVANT; k < 0; k++) {
    let ok = true;
    for (let j = k; j < 0; j++) { const w = serie.filter(x => x.k >= j && x.k < j + 7 && x.k < 0); if (w.length >= 3 && moy(w.map(x => x.ca)) < base * 1.10) { ok = false; break; } }
    if (ok) { demarre = k; break; }
  }
  const meilleur = ram.reduce((m, x) => x.ca > m.ca ? x : m, { ca: -1 });
  return {
    base, serie, n, demarre,
    pics: {
      troisSemaines: pct(moy(avant.map(x => x.ca))),
      semaineAvant: pct(moy(avant.filter(x => x.k >= -7).map(x => x.ca))),
      premiers: pct(moy(ram.filter(x => x.k < 3).map(x => x.ca))),
      ramadan: pct(moy(ram.map(x => x.ca))),
      weekend: pct(moy(we.map(x => x.ca))), semaine: pct(moy(sem.map(x => x.ca))),
      derniers: pct(moy(ram.filter(x => x.k >= n - DERNIERS).map(x => x.ca))),
      veille: pct(ca(iA - 1)), aid: pct(ca(iA))
    },
    meilleur: meilleur.ca >= 0 ? meilleur : null,
    caRamadan: somme(ram.map(x => x.ca)), ticketsRamadan: somme(ram.map(x => x.tickets))
  };
}

/** Tous les Ramadans reçus, du plus ancien au plus récent, avec la moyenne simple des pics. */
export function magasin(RJ) {
  const annees = Object.keys(RJ || {}).sort();
  const A = annees.map(a => ({ annee: +a, ...magasinAnnee(RJ[a]) }));
  const cles = A.length ? Object.keys(A[0].pics) : [];
  const moyenne = {};
  for (const c of cles) { const v = A.map(x => x.pics[c]).filter(x => x != null); moyenne[c] = v.length ? Math.round(moy(v)) : null; }
  return { annees: A, moyenne, demarre: A.length ? Math.round(moy(A.map(x => x.demarre))) : 0 };
}

/** Un produit, un Ramadan : quantités par jour de J-21 à l'Aïd et parts de chaque moment. */
export function produitAnnee(r, e) {
  const q = r.produits && r.produits[e]; if (!q) return null;
  const { i0, iA, n } = reperes(r);
  const serie = []; for (let i = i0 - AVANT; i <= iA; i++) serie.push({ k: i - i0, date: dIso(r.jours[i][0]), q: q[i] || 0 });
  const tranche = (a, b) => somme(serie.filter(x => x.k >= a && x.k <= b).map(x => x.q));
  const qRam = tranche(0, n - 1);
  const t = {
    avantLoin: tranche(-AVANT, -8), avantPres: tranche(-7, -1),
    debut: tranche(0, 9), milieu: tranche(10, n - DERNIERS - 1), fin: tranche(n - DERNIERS, n - 1), veille: tranche(n - 1, n - 1)
  };
  const pic = serie.filter(x => x.k >= -AVANT && x.k < n).reduce((m, x) => x.q > m.q ? x : m, { q: 0 });
  let demarre = null; // premier jour d'avant où le produit se vend nettement plus qu'en temps normal (moyenne de J-42 à J-22)
  const base = moy(q.slice(i0 - BASE_DU, i0 - BASE_AU + 1));
  for (let k = -AVANT; k < 0; k++) { const w = serie.filter(x => x.k >= k && x.k < k + 7 && x.k < 0); if (w.length >= 4 && moy(w.map(x => x.q)) > Math.max(base * 1.3, base + 0.3)) { demarre = k; break; } }
  return { serie, n, qRam, qAvant: t.avantLoin + t.avantPres, t, pic: pic.q > 0 ? pic : null, base, demarre };
}

/** Un produit sur tous les Ramadans : détail par année et profil pondéré (le plus récent compte le plus). */
export function produit(RJ, e) {
  const annees = Object.keys(RJ || {}).sort();
  const A = []; annees.forEach((a, i) => { const p = produitAnnee(RJ[a], e); if (p) A.push({ annee: +a, w: i + 1, ...p }); });
  if (!A.length) return null;
  const W = somme(A.map(x => x.w)), pond = f => somme(A.map(x => x.w * f(x))) / W;
  const partRam = x => x.qRam > 0 ? x : null;
  const R = A.filter(partRam), WR = somme(R.map(x => x.w)) || 1, pondR = f => somme(R.map(x => x.w * f(x))) / WR;
  const parts = R.length ? { debut: pondR(x => x.t.debut / x.qRam), milieu: pondR(x => x.t.milieu / x.qRam), fin: pondR(x => x.t.fin / x.qRam), veille: pondR(x => x.t.veille / x.qRam) } : { debut: 10 / 30, milieu: 10 / 30, fin: 10 / 30, veille: 1 / 30 };
  const tot = parts.debut + parts.milieu + parts.fin || 1; parts.debut /= tot; parts.milieu /= tot; parts.fin /= tot;
  const avantLoin = pond(x => x.t.avantLoin), avantPres = pond(x => x.t.avantPres);
  return { annees: A, parts, avantLoin, avantPres, avant: avantLoin + avantPres };
}

/** Moments du Ramadan à venir, chacun livré la veille de son premier jour. Les semaines d'avant la dernière restent au rythme
 *  normal (Conseil d'achat) : la hausse commence en moyenne une semaine avant le début. */
export function moments(cal) {
  const n = ecart(cal.aid, cal.debut), d = cal.debut;
  return [
    { cle: 'avantPres', nom: 'Dernière semaine avant', du: decaler(d, -7), au: decaler(d, -1) },
    { cle: 'debut', nom: '10 premiers jours', du: d, au: decaler(d, 9) },
    { cle: 'milieu', nom: 'Milieu du mois', du: decaler(d, 10), au: decaler(d, n - DERNIERS - 1) },
    { cle: 'fin', nom: '10 derniers jours et veille de l\'Aïd', du: decaler(d, n - DERNIERS), au: decaler(d, n - 1) }
  ];
}

/**
 * Commandes d'un produit pour le Ramadan à venir. prevu : quantité du mois (règle de ramadan.js) ; P : produit() ; dluo en jours.
 * Chaque livraison couvre les moments suivants tant que le dernier jour couvert reste dans la date limite. Date limite longue :
 * une seule commande. Date limite courte : réassorts juste avant chaque moment.
 */
export function commandesProduit(prevu, P, cal, dluo) {
  const M = moments(cal);
  const q = { avantPres: P ? P.avantPres : 0 };
  const parts = P ? P.parts : { debut: 1 / 3, milieu: 1 / 3, fin: 1 / 3 };
  q.debut = prevu * parts.debut; q.milieu = prevu * parts.milieu; q.fin = prevu * parts.fin;
  const livr = []; let i = 0;
  while (i < M.length) {
    const jour = decaler(M[i].du, -1); let j = i, qte = q[M[i].cle];
    while (j + 1 < M.length && ecart(M[j + 1].au, jour) < dluo) { j++; qte += q[M[j].cle]; }
    const arrondi = Math.ceil(qte - 0.25); // 0,2 de reste ne fait pas acheter une unité de plus
    if (arrondi > 0) livr.push({ jour, qte: arrondi, du: M[i].du, au: M[j].au, moments: M.slice(i, j + 1).map(m => m.cle) });
    i = j + 1;
  }
  return livr;
}

/** Regroupe les commandes par fournisseur, avec le budget au prix d'achat du catalogue (jamais estimé). */
export function calendrierCommandes(L, cal) {
  const F = {};
  for (const y of L) {
    const nom = String(y.o.four || '').trim() || '';
    const f = F[nom] || (F[nom] = { nom, lignes: [], jours: {}, budget: 0, sansPrix: 0 });
    const pa = typeof y.o.pa0 === 'number' && y.o.pa0 > 0 ? y.o.pa0 : null;
    f.lignes.push({ ...y, pa });
    if (!pa) f.sansPrix++;
    for (const l of y.commandes) {
      const J = f.jours[l.jour] || (f.jours[l.jour] = { jour: l.jour, n: 0, budget: 0, sansPrix: 0 });
      J.n++; if (pa) { J.budget += l.qte * pa; f.budget += l.qte * pa; } else J.sansPrix++;
    }
  }
  return Object.values(F).sort((a, b) => (a.nom ? 0 : 1) - (b.nom ? 0 : 1) || b.budget - a.budget || a.nom.localeCompare(b.nom));
}

/** Aide de vente : pour chaque produit vendu pendant un Ramadan, la quantité de chaque année et la plus haute. R : [{annee, periode}]. */
export function aideVente(R, produits) {
  const codes = new Set(); for (const r of R) for (const [e, q] of Object.entries(r.periode.q)) if (q > 0) codes.add(e);
  const out = [];
  for (const e of codes) {
    const o = produits[e]; if (!o) continue;
    const par = R.map(r => ({ annee: r.annee, q: Math.round((r.periode.q[e] || 0) * 1000) / 1000 }));
    const max = par.reduce((m, x) => x.q > m.q ? x : m, { q: 0, annee: null });
    out.push({ o, par, max });
  }
  return out.sort((a, b) => String(a.o.four || '~').localeCompare(String(b.o.four || '~')) || b.max.q - a.max.q);
}

/** Produits vendus pour la première fois après l'Aïd du dernier Ramadan, qui ressemblent aux produits du Ramadan. */
export function nouveauxATester({ index, produits, L, depuis, mots, categorie }) {
  if (!index) return [];
  const fam = o => `${o.fam || ''}|${o.sfam || ''}`;
  const familles = {}; for (const y of L) familles[fam(y.o)] = (familles[fam(y.o)] || 0) + 1;
  const vendus = {}; for (const o of Object.values(produits)) if (o.q > 0) vendus[fam(o)] = (vendus[fam(o)] || 0) + 1;
  const ramadan = f => (familles[f] || 0) >= 3 && familles[f] / (vendus[f] || 1) >= 0.25; // famille où au moins 1 produit vendu sur 4 est un produit du Ramadan
  const ex = {}; for (const y of L) (ex[fam(y.o)] = ex[fam(y.o)] || []).push(y.o);
  const lim = depuis.replace(/-/g, '');
  const out = [];
  for (const [e, x] of Object.entries(index)) {
    if (!x || x[0] <= lim) continue;
    const o = produits[e]; if (!o || !categorie(o)) continue;
    const mot = mots.test(String(o.lib).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
    if (x[2] < 3) continue; // vendu au moins 3 jours
    if (!mot && !ramadan(fam(o))) continue;
    out.push({ o, premiere: dIso(x[0]), derniere: dIso(x[1]), jours: x[2], mot, comme: (ex[fam(o)] || []).slice(0, 2) });
  }
  return out.sort((a, b) => b.jours - a.jours);
}
