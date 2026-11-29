// Étude des pertes sur les fruits et légumes (semaine 49, partie 8) : calculs seuls, sans écran ni réseau (testables à part).
// C'est une ESTIMATION : achats lus sur les factures Agrifresh et Metro (moteur de la V1 + prix-unitaire.js), ventes des tickets
// de caisse (action ventesJours), rapprochés produit par produit. Perte estimée = acheté − vendu, valorisée au prix d'achat
// moyen des factures de la période. Rien n'est deviné : une ligne de facture sans fiche sûre, ou dont l'unité ne se compare pas
// à celle de la caisse (pièces, colis), est listée à part et n'entre pas dans les totaux.

export const SEMAINES = 12;
/** Perte de plus de 70 % : le produit est presque pas vendu sous sa fiche ; vendu 15 % de plus qu'acheté : des achats manquent. */
export const SEUILS = { peuVendu: 70, plusVendu: -15 };
/** Touches génériques de la caisse (« FRUITS DIVERS AU KILO », « FRUIT PIECE DIVERS »…) : jamais rapprochées d'une facture. */
export const estDivers = o => /DIVERS/i.test(o.lib || '');
/** Produits secs vendus en vrac au rayon fruits et légumes (pas périssables) : hors étude. */
const SECS = /CAJOU|PISTACHE|AMANDE|NOISETTE|\bNOIX\b|\bRIZ\b|DATTE|CACAHUETE/i;
const estFLDep = o => /FRUIT|LEG/i.test(o.dep || '');
/** Fiche de fruit ou légume frais (même règle que la V1 pour le rayon, sans les secs ni les touches « divers »). */
export const estFLFrais = o => !!o && estFLDep(o) && !SECS.test(o.lib || '') && !estDivers(o);
/** Taille du sac écrite dans le nom de la fiche : « SAC 5KG OIGNON » → 5. */
export function kgDuNom(lib) { const m = String(lib || '').toUpperCase().match(/(\d+(?:[.,]\d+)?)\s?KG\b/); const n = m ? parseFloat(m[1].replace(',', '.')) : 0; return n > 0 && n <= 50 ? n : 0; }

// ---------------------------------------------------------------- dates
const ut = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
const compact = t => { const x = new Date(t); return `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}${String(x.getUTCDate()).padStart(2, '0')}`; };
export const decaler = (d, n) => compact(ut(d) + n * 864e5);
export const lundi = d => decaler(d, -((new Date(ut(d)).getUTCDay() + 6) % 7));
const sansTiret = d => String(d || '').replace(/-/g, '');
/** Période de l'étude : les 12 semaines (du lundi) qui finissent au dernier jour complet des tickets. */
export function periode(au, semaines = SEMAINES) { const a = sansTiret(au); return { du: decaler(lundi(a), -7 * (semaines - 1)), au: a }; }

// ---------------------------------------------------------------- factures
/** Nature d'un fichier de FACTURES ACHAT, d'après son nom : facture, avoir ou à ignorer (bon de livraison, relevé, proforma). */
export function nature(nom) {
  const u = String(nom || '').toUpperCase();
  if (/RELEVE|PROFORMA|CATALOGUE|TARIF/.test(u)) return '';
  if (/AVOIR/.test(u)) return 'avoir';
  if (/_BL_|BON_DE_LIVRAISON|BON DE LIVRAISON/.test(u)) return ''; // la facture Agrifresh reprend le bon : on ne compte que la facture
  return /FACTURE/.test(u) ? 'facture' : '';
}
/** Numéro de la pièce (pour ne pas compter deux fois une facture rangée dans deux dossiers, ou son duplicata). */
export function numero(nom) {
  const u = String(nom || '');
  const m = u.match(/\d-\d-\d{3}-\d{4}-\d{6}/) || u.match(/_N_(\d{3,})/) || u.match(/N[°o]\s?(\d{4,})/i);
  return m ? (m[1] || m[0]) : '';
}

/** Sections d'une facture Metro : « *** FRUITS ET LEGUMES Total » ferme la section des fruits et légumes. */
export function lignesFruitsMetro(texte) {
  const L = String(texte || '').split(/\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean), fl = [];
  let tampon = [];
  for (const l of L) {
    if (/^\*{3}/.test(l)) { if (/FRUITS ET LEGUMES/i.test(l)) fl.push(...tampon); tampon = []; continue; }
    tampon.push(l);
  }
  return fl;
}

/**
 * Lignes d'achat d'une facture lue par le moteur (après prix-unitaire.js), réduites à ce que l'étude utilise :
 * { des, e (fiche proposée par le moteur), cle (illustration), q, u ('kg' | 'p' | 'colis' | ''), mt (négatif pour un avoir) }.
 * Agrifresh : unité de la facture (k = kilo, p = pièce), quantité = montant ÷ prix unitaire.
 * Metro : seulement la section « FRUITS ET LEGUMES » ; kilos = montant ÷ « PRIX AU KG » de la ligne suivante, sinon des colis.
 */
export function lignesAchat(r, texte, { avoir = false, cle = () => '' } = {}) {
  const s = avoir ? -1 : 1, out = [];
  const arr = (n, k = 3) => Math.round(n * 10 ** k) / 10 ** k;
  if (r.sup === 'AGRIFRESH') {
    const T = String(texte || '').split(/\n/).map(l => l.replace(/\s+/g, ' ').trim());
    for (const x of r.lines || []) {
      if (x.fl === false) continue; // œufs
      let pu = x.raw, mt = x.mt, uv = x.uv;
      // le moteur ne lit pas les nombres négatifs d'un avoir (« k 1.50 -27.75 ») : on relit la fin de la ligne
      const l = T.find(t => x.des && t.includes(x.des)), m = l && l.match(/\s([kKpP])\s+(-?\d+[.,]\d{1,4})\s+(-?\d+[.,]\d{2})(?:\s+\d)?\s*$/);
      if (m && (!uv || avoir || /-/.test(m[3]))) { uv = m[1].toLowerCase(); pu = Math.abs(parseFloat(m[2].replace(',', '.'))); mt = Math.abs(parseFloat(m[3].replace(',', '.'))); }
      if (mt == null) continue;
      const q = pu > 0 && uv ? arr(mt / pu) : null, u = uv === 'k' ? 'kg' : uv === 'p' ? 'p' : '';
      out.push({ des: x.des, e: x.e || '', cle: cle(x.des) || x.ill || '', q: q == null ? null : s * q, u: q == null ? '' : u, mt: s * mt });
    }
    return out;
  }
  if (r.sup === 'METRO') {
    const fl = lignesFruitsMetro(texte);
    if (!fl.length) return out;
    for (const x of r.lines || []) {
      if (x.mt == null || !fl.some(l => l.includes(x.des))) continue;
      const kg = (x.cands || []).find(c => c.kg);
      const pu = x.puLu ?? x.pu;
      const q = kg && kg.pu > 0 ? arr(x.mt / kg.pu) : pu > 0 ? Math.round(x.mt / pu) : null;
      out.push({ des: x.des, e: x.e || '', cle: cle(x.des), q: q == null ? null : s * q, u: q == null ? '' : kg ? 'kg' : 'colis', mt: s * x.mt });
    }
  }
  return out;
}

// ---------------------------------------------------------------- rapprochement
/** Unité de vente en caisse : kilo (une quantité vendue n'est pas entière), sac de N kg (vendu à l'unité), ou pièce. */
export function uniteFiche(o, quantites = []) {
  if (quantites.some(q => Math.abs(q - Math.round(q)) > 1e-6)) return { u: 'kg' };
  const n = kgDuNom(o.lib); if (n) return { u: 'sac', kg: n };
  if (!quantites.length && /^2000000/.test(o.e) && !/PIECE|BOTTE|BOUQUET/i.test(o.lib || '')) return { u: 'kg' };
  return { u: 'p' };
}

/**
 * Fiche d'une ligne de facture, sans rien deviner : la fiche proposée par le moteur si elle a la même illustration que la ligne
 * (correspondance des affiches), sinon la seule fiche de cette illustration (ou la seule vendue sur la période). Plusieurs
 * fiches possibles ou aucune : pas de fiche (la ligne est listée à part, avec les fiches possibles).
 */
export function ficheDe(l, P, vendus, cle) {
  const o = l.e && P[l.e];
  if (!l.cle) return { e: '', raison: 'nom non reconnu', cands: o && estFLFrais(o) ? [l.e] : [] };
  if (o && estFLFrais(o) && cle(o.lib) === l.cle) return { e: l.e };
  const c = Object.values(P).filter(x => estFLFrais(x) && cle(x.lib) === l.cle);
  if (c.length === 1) return { e: c[0].e };
  const v = c.filter(x => vendus.has(x.e));
  if (v.length === 1) return { e: v[0].e };
  if (!c.length) return { e: '', raison: 'aucune fiche de ce produit', cands: [] };
  return { e: '', raison: 'plusieurs fiches possibles', cands: (v.length ? v : c).map(x => x.e) };
}

/** Quantité de la facture ramenée à l'unité de la caisse ; null si elles ne se comparent pas. */
export function convertir(l, uf) {
  if (l.q == null) return null;
  if (l.u === 'kg' && uf.u === 'kg') return l.q;
  if (l.u === 'kg' && uf.u === 'sac') return l.q / uf.kg;
  if (l.u === 'p' && uf.u === 'p') return l.q;
  return null;
}

/**
 * L'étude. factures = [{ nom, date: 'AAAA-MM-JJ' ou AAAAMMJJ, sup, lignes: lignesAchat(...) }] (déjà sans doublons) ;
 * jours = { AAAAMMJJ: { e: [quantité, CA] } } (action ventesJours) ; P = produits ; cle = autoIll du moteur ; au = dernier jour complet.
 */
export function etude({ factures, jours, P, cle, au, semaines = SEMAINES }) {
  const { du, au: fin } = periode(au, semaines);
  const lundis = Array.from({ length: semaines }, (_, i) => decaler(du, 7 * i));
  const semaineDe = d => { const i = Math.floor((ut(d) - ut(du)) / (7 * 864e5)); return i >= 0 && i < semaines ? i : -1; };
  // ventes des fruits et légumes frais, et des touches « divers »
  const V = {}, divers = { ca: 0, kg: 0, pieces: 0, noms: new Set() };
  for (const [j, J] of Object.entries(jours || {})) {
    const d = sansTiret(j); if (d < du || d > fin) continue;
    for (const [e, v] of Object.entries(J)) {
      const o = P[e]; if (!o) continue;
      const q = Array.isArray(v) ? +v[0] : +v, ca = Array.isArray(v) ? +v[1] || 0 : 0;
      if (estDivers(o) && (estFLDep(o) || /FRUIT|LEG/i.test(o.lib))) { divers.ca += ca; divers.noms.add(o.lib); if (Math.abs(q - Math.round(q)) > 1e-6 || /KILO/i.test(o.lib)) divers.kg += q; else divers.pieces += q; continue; }
      if (!estFLFrais(o)) continue;
      const x = V[e] || (V[e] = { q: 0, ca: 0, jours: [], sem: Array(semaines).fill(0) });
      x.q += q; x.ca += ca; x.jours.push(q); const s = semaineDe(d); if (s >= 0) x.sem[s] += q;
    }
  }
  const vendus = new Set(Object.keys(V));
  // achats
  const A = {}, sansFiche = [], pasComparable = [], illisibles = [];
  let nFact = 0, nAvoirs = 0; const fournisseurs = {};
  for (const f of factures || []) {
    const d = sansTiret(f.date); if (d < du || d > fin) continue;
    nFact++; if (f.avoir) nAvoirs++; fournisseurs[f.sup] = (fournisseurs[f.sup] || 0) + 1;
    for (const l of f.lignes || []) {
      const base = { des: l.des, sup: f.sup, date: d, q: l.q, u: l.u, mt: l.mt };
      if (l.q == null) { illisibles.push(base); continue; }
      const fi = ficheDe(l, P, vendus, cle);
      if (!fi.e) { sansFiche.push({ ...base, raison: fi.raison, cands: fi.cands }); continue; }
      const o = P[fi.e], uf = uniteFiche(o, V[fi.e] ? V[fi.e].jours : []), q = convertir(l, uf);
      if (q == null) { pasComparable.push({ ...base, e: fi.e, uFiche: uf.u }); continue; }
      const x = A[fi.e] || (A[fi.e] = { q: 0, mt: 0, n: 0, sem: Array(semaines).fill(0), semMt: Array(semaines).fill(0), des: new Set(), sup: new Set(), uf });
      x.q += q; x.mt += l.mt; x.n++; x.des.add(l.des); x.sup.add(f.sup);
      const s = semaineDe(d); if (s >= 0) { x.sem[s] += q; x.semMt[s] += l.mt; }
    }
  }
  // produit par produit
  const r2 = n => Math.round(n * 100) / 100, r1 = n => Math.round(n * 10) / 10;
  const produits = [];
  for (const [e, a] of Object.entries(A)) {
    const v = V[e] || { q: 0, ca: 0, sem: Array(semaines).fill(0) };
    const pa = a.q > 0 ? a.mt / a.q : null, perte = a.q - v.q;
    produits.push({ e, lib: P[e].lib, unite: a.uf.u, kgSac: a.uf.kg || 0, achete: r1(a.q), vendu: r1(v.q), perte: r1(perte), pct: a.q > 0 ? Math.round(perte / a.q * 100) : null,
      pa: pa == null ? null : r2(pa), paExact: pa, achatEur: r2(a.mt), perteEur: pa == null ? null : r2(a.mt - v.q * pa), ca: r2(v.ca), lignes: a.n, fournisseurs: [...a.sup], noms: [...a.des].slice(0, 4),
      sem: a.sem.map((q, i) => ({ achete: q, vendu: v.sem[i], achatEur: a.semMt[i] })) });
  }
  produits.sort((x, y) => (y.perteEur ?? -1e9) - (x.perteEur ?? -1e9));
  // trois groupes : comparable (dans les totaux), presque pas vendu sous sa fiche (sans doute passé sur une touche « divers »
  // ou sous une autre fiche), vendu nettement plus qu'acheté (achats pas tous lus : autre fournisseur, facture absente).
  for (const p of produits) p.groupe = p.pct == null || p.pa == null ? 'plusVendu' : p.pct > SEUILS.peuVendu ? 'peuVendu' : p.pct < SEUILS.plusVendu ? 'plusVendu' : 'ok';
  const ok = produits.filter(p => p.groupe === 'ok');
  const top = ok.filter(p => p.perteEur > 0).slice(0, 10);
  const peuVendu = produits.filter(p => p.groupe === 'peuVendu');
  const plusVendu = produits.filter(p => p.groupe === 'plusVendu').sort((x, y) => x.perteEur - y.perteEur);
  const sansAchat = Object.entries(V).filter(([e]) => !A[e]).map(([e, v]) => ({ e, lib: P[e].lib, vendu: r1(v.q), ca: r2(v.ca), unite: uniteFiche(P[e], v.jours).u })).sort((x, y) => y.ca - x.ca);
  // semaine par semaine (produits rapprochés seulement), ventes valorisées au prix d'achat moyen du produit
  const sem = lundis.map((L, i) => {
    let achat = 0, vendu = 0;
    for (const p of ok) { achat += p.sem[i].achatEur; vendu += p.sem[i].vendu * p.paExact; }
    const fin7 = decaler(L, 6);
    return { lundi: L, achatEur: r2(achat), venduEur: r2(vendu), perteEur: r2(achat - vendu), pct: achat > 0 ? Math.round((achat - vendu) / achat * 100) : null, partielle: fin7 > fin };
  });
  const tot = ok.reduce((t, p) => { t.achat += p.achatEur; t.vendu += p.achatEur - p.perteEur; return t; }, { achat: 0, vendu: 0 });
  const sommeP = L => r2(L.reduce((t, p) => t + (p.perteEur || 0), 0));
  const totaux = { achatEur: r2(tot.achat), venduEur: r2(tot.vendu), perteEur: r2(tot.achat - tot.vendu), pct: tot.achat > 0 ? Math.round((tot.achat - tot.vendu) / tot.achat * 100) : null,
    caVendu: r2(ok.reduce((t, p) => t + p.ca, 0)), nProduits: ok.length, peuVenduEur: sommeP(peuVendu), plusVenduEur: sommeP(plusVendu) };
  const somme = L => r2(L.reduce((t, x) => t + (x.mt || 0), 0));
  return { du, au: fin, semaines: sem, produits, top, peuVendu, plusVendu, sansAchat, totaux,
    sansFiche, pasComparable, illisibles, horsEtude: { sansFiche: somme(sansFiche), pasComparable: somme(pasComparable), illisibles: somme(illisibles) },
    divers: { ca: r2(divers.ca), kg: r1(divers.kg), pieces: Math.round(divers.pieces), noms: [...divers.noms] },
    factures: { n: nFact, avoirs: nAvoirs, fournisseurs } };
}
