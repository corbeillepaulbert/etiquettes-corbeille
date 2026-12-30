// Produits créés en caisse (30/12/2026) : calculs purs, sans écran ni réseau (testables seuls).
// Deux sources, parce qu'aucune ne suffit seule :
//  - les tickets : la première vente d'un code (index-produits.json) ; elle peut arriver des semaines après la création, ou jamais ;
//  - les listes de produits StorePOS, comparées entre elles : un code présent dans une liste et absent de la précédente.
// La famille « CREATION CAISSE » n'est PAS un indice : la plupart des fiches l'ont, et les imports de PILOT la mettent aussi.
// Une fiche créée à la main au back-office ne se distingue pas d'une création de caisse : l'écran permet de l'écarter.
import { generique } from './rapport-calcul.js';

export const DEBUT = '2026-11-15'; // début du suivi (demande du gérant du 30/12/2026)
/** Une liste sert à dire qu'un code « manquait » seulement si elle est complète : au moins 80 % de la plus grande liste connue. */
const PART_COMPLETE = 0.8;

/** Même produit quelle que soit l'écriture du code : complété par des zéros à 13 chiffres dans un fichier, sans zéros dans un autre. */
export const cleCode = c => String(c ?? '').trim().replace(/^0+/, '');
const iso = j => { const s = String(j || ''); return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
const jourLocal = d => { const x = new Date(d); return isNaN(x) ? '' : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/** Date d'une liste de produits : celle écrite dans son nom (« 17_11_26 », « 29 11 26 », « 2026-12-30 »), sinon la date du fichier.
 *  Un nom daté dans le futur par rapport au fichier est une faute de frappe : la date du fichier l'emporte. */
export function dateListe(nom, maj) {
  const fichier = jourLocal(maj || Date.now()), s = String(nom || '');
  const a = /(?<!\d)(20\d{2})[-_. ](\d{1,2})[-_. ](\d{1,2})(?!\d)/.exec(s), b = /(?<!\d)(\d{1,2})[-_. ](\d{1,2})[-_. ](20\d{2}|\d{2})(?!\d)/.exec(s);
  const jour = (an, m, j) => { const d = new Date(Date.UTC(an, m - 1, j)); return d.getUTCMonth() === m - 1 && d.getUTCDate() === j ? d.toISOString().slice(0, 10) : ''; };
  const lu = (b && jour(b[3].length === 2 ? 2000 + +b[3] : +b[3], +b[2], +b[1])) || (a && jour(+a[1], +a[2], +a[3])) || '';
  if (!lu) return fichier;
  const limite = jourLocal(Date.parse(fichier + 'T12:00') + 2 * 864e5);
  return lu > limite ? fichier : lu;
}

// ---------- registre des listes (partagé dans le Drive) ----------
// { l: [{ d, nom, id, n, p }], f: { 'AAAA-MM-JJ': [codes vus pour la première fois dans une liste de ce jour] } }
// p = liste reprise de la mémoire d'un téléphone : elle dit ce qui existait, jamais ce qui manquait.
export const registreVide = () => ({ l: [], f: {} });
export function premiersDe(R) { const m = new Map(); for (const [d, L] of Object.entries((R && R.f) || {})) for (const c of L) if (!m.has(c) || d < m.get(c)) m.set(c, d); return m; }
function ranger(l, m) { const f = {}; for (const [c, d] of m) (f[d] = f[d] || []).push(c); for (const d of Object.keys(f)) f[d].sort(); return { l, f: Object.fromEntries(Object.entries(f).sort()) }; }
const idListe = x => x.id || `${x.nom}|${x.d}`;
const parDate = (a, b) => a.d.localeCompare(b.d) || idListe(a).localeCompare(idListe(b));
/** Ajoute une liste. L'ordre d'arrivée ne compte pas : chaque code garde la date de la plus ancienne liste qui le contient. */
export function ajouterListe(R, { d, nom, id = '', n, p, codes }) {
  const m = premiersDe(R);
  for (const c of codes) { const k = cleCode(c); if (k && (!m.has(k) || d < m.get(k))) m.set(k, d); }
  const x = { d, nom, ...(id ? { id } : {}), n: n ?? codes.length, ...(p ? { p: 1 } : {}) };
  return ranger([...R.l.filter(y => idListe(y) !== idListe(x)), x].sort(parDate), m);
}
export function fusionRegistre(a, b) {
  const l = new Map(); for (const x of [...((a && a.l) || []), ...((b && b.l) || [])]) l.set(idListe(x), x);
  const m = premiersDe(a); for (const [c, d] of premiersDe(b)) if (!m.has(c) || d < m.get(c)) m.set(c, d);
  return ranger([...l.values()].sort(parDate), m);
}
export function listesCompletes(R) {
  const L = ((R && R.l) || []).filter(x => !x.p), max = Math.max(0, ...L.map(x => x.n));
  return L.filter(x => x.n >= PART_COMPLETE * max).sort(parDate);
}

// ---------- statuts (partagés) ----------
/** { [code]: { t, par, etat: 'traite' | 'ecarte' | 'pilot' | '', v, nom } } : le plus récent gagne, code par code. */
export function fusionStatuts(a, b) {
  const out = { ...(a || {}) };
  for (const [k, x] of Object.entries(b || {})) { const y = out[k]; if (!y || x.t > y.t || (x.t === y.t && JSON.stringify(x) > JSON.stringify(y))) out[k] = x; }
  return Object.fromEntries(Object.entries(out).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0)));
}

// ---------- détection ----------
/** Codes jamais concernés : codes internes et pesées (2…), codes de moins de 8 chiffres, touches génériques. */
export function exclu(k, lib) {
  if (!/^\d{8,14}$/.test(k) || /^2\d{12}$/.test(k)) return true;
  return lib ? generique({ lib }) : false; // le nom seulement : une vraie création peut être rangée au département DIVERS
}
/**
 * Les produits créés en caisse depuis `debut`. fiche(k) → la fiche StorePOS connue de ce téléphone, ou null.
 * Date : `le` = jour de la première vente, seulement quand le code manquait dans la liste d'avant ; sinon `entre` = [liste sans, liste avec].
 */
export function detecter({ registre, index, statuts = {}, fiche = () => null, debut = DEBUT }) {
  const L = listesCompletes(registre), base = L[0]; if (!base) return [];
  const premiers = premiersDe(registre), vente = new Map(), code = new Map();
  for (const [e, x] of Object.entries(index || {})) { if (!x) continue; const k = cleCode(e), v = iso(x[0]); if (!vente.has(k) || v < vente.get(k)) { vente.set(k, v); code.set(k, e); } }
  const out = [], cles = new Set(premiers.keys()); for (const [k, v] of vente) if (v >= debut) cles.add(k);
  for (const k of cles) {
    const F = premiers.get(k) || '', S = vente.get(k) || '';
    if (F ? F <= base.d || F < debut : S < debut) continue;
    const st = statuts[k]; if (st && st.etat === 'pilot') continue; // fiche créée par un fichier d'import de PILOT
    const o = fiche(k), lib = o ? o.lib : (st && st.nom); if (exclu(k, lib)) continue;
    const avant = L.filter(x => (F ? x.d < F : x.d <= S)).at(-1) || null;
    let le = '', entre = null;
    if (S && avant && S >= avant.d && (!F || S <= F)) le = S;
    else if (F && avant) entre = [avant.d, F];
    out.push({ k, e: (o && o.e) || code.get(k) || k.padStart(13, '0'), o, le, entre, premiere: S, listee: F, tri: le || (entre && entre[1]) || S || F, etat: (st && st.etat) || '', statut: st || null });
  }
  return out.sort((a, b) => b.tri.localeCompare(a.tri) || (b.premiere || '').localeCompare(a.premiere || '') || a.k.localeCompare(b.k));
}
const court = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
export function texteDate(x) {
  if (x.le) return `Créé le ${court(x.le)}`;
  if (x.entre) return `Créé entre le ${court(x.entre[0])} et le ${court(x.entre[1])}`;
  return x.premiere ? `Vendu pour la première fois le ${court(x.premiere)}` : 'Date de création inconnue';
}

// ---------- noms ----------
const nu = s => String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/** 'vide' (rien), 'illisible' (« T », « 1 »), 'court' (un seul mot, ou ponctuation au milieu d'un mot), '' (rien à dire). */
export function etatNom(lib) {
  const s = String(lib ?? '').trim(), n = nu(s); if (!s) return 'vide';
  if (n.replace(/[^A-Z]/g, '').length < 3) return 'illisible';
  return n.split(' ').length < 2 || /[A-Z][,.;][A-Z]|\s[.,;]/i.test(s) ? 'court' : '';
}
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const q = [i]; let m = i;
    for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (q[j] < m) m = q[j]; }
    if (m > max) return max + 1; p = q;
  }
  return p[b.length];
}
const chiffres = s => (s.match(/\d+/g) || []).join('.');
/** Noms qui désignent sans doute le même produit (faute de frappe). « JUS 1L » et « JUS 2L » : deux produits. */
export function nomsProches(a, b) {
  const x = nu(a).replace(/ /g, ''), y = nu(b).replace(/ /g, ''), n = Math.min(x.length, y.length);
  if (n < 5 || chiffres(nu(a)) !== chiffres(nu(b))) return false;
  if (x === y) return true;
  return n >= 7 && distance(x, y, 2) <= (n >= 10 ? 2 : 1);
}
/** Doublons probables : seulement signalés, jamais fusionnés. Renvoie Map(code → [{ e, lib, cree }]). */
export function doublons(liste, produits = {}) {
  const out = new Map(), crees = liste.filter(x => x.o && x.o.lib), vus = new Set(crees.map(x => x.k)), put = (k, y) => { if (!out.has(k)) out.set(k, []); if (out.get(k).length < 4) out.get(k).push(y); };
  for (const x of crees) for (const y of crees) if (x.k !== y.k && nomsProches(x.o.lib, y.o.lib)) put(x.k, { e: y.o.e, lib: y.o.lib, cree: true });
  for (const o of Object.values(produits)) {
    if (!o.lib || /^2\d{12}$/.test(o.e) || vus.has(cleCode(o.e))) continue;
    for (const x of crees) if (nomsProches(x.o.lib, o.lib)) put(x.k, { e: o.e, lib: o.lib, cree: false });
  }
  return out;
}
/** Fiches voisines : même fabricant (9 premiers chiffres au moins), code le plus proche. Leur nom sert de modèle, rien n'est copié tout seul. */
export function voisines(k, produits, n = 2, sauf = new Set()) {
  const c = k.padStart(13, '0'), commun = e => { let i = 0; while (i < 13 && e[i] === c[i]) i++; return i; };
  if (/^0{5}/.test(c)) return [];
  return Object.values(produits).map(o => ({ o, p: String(o.e).padStart(13, '0') }))
    .filter(x => x.p !== c && x.p.length === 13 && !sauf.has(cleCode(x.o.e)) && commun(x.p) >= 9 && !etatNom(x.o.lib))
    .sort((a, b) => commun(b.p) - commun(a.p) || Math.abs(Number(a.p) - Number(c)) - Math.abs(Number(b.p) - Number(c))).slice(0, n).map(x => x.o);
}
/** Ce qui manque à une fiche. depConnu(dep) : le département a-t-il un code d'import ? */
export function manques(x, depConnu = () => true) {
  if (!x.o) return ['la fiche (liste de produits récente)'];
  const L = [], n = etatNom(x.o.lib);
  if (n) L.push(n === 'court' ? 'nom à revoir' : 'nom');
  if (!(x.o.pa0 > 0)) L.push("prix d'achat");
  if (!x.o.four) L.push('fournisseur');
  if (!depConnu(x.o.dep)) L.push('département');
  if (x.o.prix == null) L.push('prix de vente');
  return L;
}
