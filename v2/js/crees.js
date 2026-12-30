// Produits créés en caisse (30/12/2026) : données et partage entre les téléphones. Calculs : crees-calcul.js ; écrans : crees-ecran.js.
// Deux documents dans APPLI V2 (actions « lire » et « ecrire » du script, comme les produits inconnus : Code.gs ne change pas) :
//  - « crees-listes »  : les codes de chaque liste de produits lue, avec la date de la première liste qui les contient ;
//  - « crees-statuts » : traité, écarté, ou créé par un fichier d'import de PILOT.
// Le résultat ne dépend donc jamais de l'histoire d'un seul téléphone : un téléphone neuf trouve la même liste.
import { etat, lire, ecrire, dateBase, siListe, siImport } from './donnees.js';
import { appel, estAdmin, listesDuDrive, lireExportDrive } from './drive.js';
import { indexCourant, majIndex } from './suivi.js';
import { infoVentes } from './ventes.js';
import { quiNom } from './qui.js';
import { modifsEnAttente, siCompletees } from './facture.js';
import { ficheApres } from './crees-import.js';
import { noterCompletees } from './refaire.js';
import * as C from './crees-calcul.js';

const DOC_LISTES = 'crees-listes', DOC_STATUTS = 'crees-statuts';
let R = C.registreVide(), S = {}, V = null, VUS = new Set(), OFF = {};
let revS = 0, dernierR = 0, cache = null;
export async function chargerCrees() {
  R = await lire('creesRegistre', C.registreVide()); S = await lire('creesStatuts', {}); V = await lire('creesVentes', null);
  VUS = new Set(await lire('creesVus', [])); OFF = await lire('creesOff', {}); cache = null;
}
const garderR = async (aEnvoyer = true) => { cache = null; await ecrire('creesRegistre', R); if (aEnvoyer) await ecrire('creesRegistreAEnvoyer', true); };
const garderS = async () => { cache = null; revS++; await ecrire('creesStatuts', S); await ecrire('creesStatutsAEnvoyer', true); };

// ---------- la liste ----------
const parCle = () => { const m = new Map(); for (const o of Object.values(etat.sansNom)) m.set(C.cleCode(o.e), o); for (const o of Object.values(etat.produits)) if (o.base || !m.has(C.cleCode(o.e))) m.set(C.cleCode(o.e), o); return m; };
/** Tous les produits créés en caisse : { faire, prets, traites, ecartes }. « Prêt » = complété, en attente dans le fichier d'import. */
export function listeCrees() {
  const sig = [etat.produits, etat.sansNom, indexCourant(), R, S];
  if (!cache || sig.some((x, i) => x !== cache.sig[i])) {
    const m = parCle(), P = o => o && o.base ? o : null;
    cache = { sig, tous: C.detecter({ registre: R, index: indexCourant(), statuts: S, fiche: k => P(m.get(k)) }) };
  }
  const M = modifsEnAttente(), g = { tous: cache.tous, faire: [], prets: [], traites: [], ecartes: [] };
  for (const x of cache.tous) (x.etat === 'traite' ? g.traites : x.etat === 'ecarte' ? g.ecartes : M[x.e] && M[x.e].cree ? g.prets : g.faire).push(x);
  return g;
}
export const nbCrees = () => listeCrees().faire.length;
/** Ceux que ce téléphone n'a pas encore montrés. */
export const nbNouveaux = () => listeCrees().faire.filter(x => !VUS.has(x.k)).length;
export async function marquerVus() { const n = VUS.size; for (const x of cache ? cache.tous : []) VUS.add(x.k); if (VUS.size !== n) await ecrire('creesVus', [...VUS]); }
export const estNouveau = x => !VUS.has(x.k);

/** Vendus et CA depuis le début du suivi, ou null si les tickets ne sont pas arrivés. */
export function ventesDe(x) { if (!V) return null; return { q: V.q[x.k] || 0, ca: V.ca[x.k] || 0, au: V.au }; }
/** État des listes de produits : la plus récente, la plus ancienne, et ce qu'on ne peut pas savoir. */
export function infoListes() {
  const L = C.listesCompletes(R), der = R.l.at(-1);
  return { derniere: [dateBase(), der ? der.d : ''].sort().at(-1) || '', premiere: L[0] ? L[0].d : '', n: L.length, pret: !!L.length && !!indexCourant() };
}

// ---------- statuts ----------
async function poser(cles, x) {
  const avant = Object.fromEntries(cles.map(k => [k, S[k]])), t = k => Math.max(Date.now(), ((S[k] || {}).t || 0) + 1), T = { ...S };
  for (const k of cles) T[k] = { t: t(k), par: quiNom(), ...(typeof x === 'function' ? x(k) : x) };
  S = T; await garderS(); envoyerBientot();
  return async () => { const U = { ...S }; for (const k of cles) { const { t: _, ...a } = avant[k] || { etat: '' }; U[k] = { ...a, t: t(k), par: quiNom() }; } S = U; await garderS(); envoyerBientot(); };
}
export const ecarter = x => poser([x.k], { etat: 'ecarte', nom: x.o ? x.o.lib : '' });
export const remettre = x => poser([x.k], { etat: '' });
/** Rien à changer sur la fiche : rangée dans Traités sans passer par le fichier d'import. */
export const dejaBon = x => poser([x.k], { etat: 'traite', nom: x.o.lib, v: { nomCaisse: x.o.lib } });
/** Fiches créées par un fichier d'import de PILOT (produits inconnus) : ce ne sont pas des créations de caisse. */
export const noterCreesParPilot = codes => poser(codes.map(C.cleCode), { etat: 'pilot' });

// Le fichier d'import est créé : produits « Traités », étiquettes « À refaire ».
siCompletees(async fiches => {
  const par = Object.fromEntries(Object.entries(fiches).map(([e, x]) => [C.cleCode(e), x]));
  const a = await poser(Object.keys(par), k => { const { m, avant } = par[k], { nomCaisse, dep, four, prix, pa } = m; return { etat: 'traite', nom: avant.lib, v: JSON.parse(JSON.stringify({ nomCaisse, dep, four, prix, pa })) }; });
  const b = await noterCompletees(Object.keys(fiches));
  return async () => { await b(); await a(); };
});
/** Une fiche complétée sur un autre téléphone (ou avant que StorePOS l'ait reçue) : le nouveau nom sert tout de suite ici aussi (étiquettes). */
async function appliquerTraites() {
  let P = null; const d = dateBase();
  for (const x of listeCrees().traites) {
    const v = x.statut.v; if (!v || !x.o || jour(x.statut.t) <= d) continue; // une liste plus récente que le traitement fait foi
    const f = ficheApres(x.o, { ...v, cree: 1 }); if (JSON.stringify(f) === JSON.stringify(x.o)) continue;
    P = P || { ...etat.produits }; P[x.o.e] = f; delete etat.sansNom[x.o.e];
  }
  if (P) { etat.produits = P; cache = null; await ecrire('produits', P); await ecrire('produitsSansNom', etat.sansNom); }
}
const jour = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** Traité, mais la liste de produits reçue ensuite garde l'ancien nom : le fichier n'a sans doute pas été importé. */
export const pasImporte = x => !!(x.o && x.statut && x.statut.v && x.statut.v.nomCaisse && jour(x.statut.t) < dateBase() && x.o.lib.trim().toUpperCase() !== x.statut.v.nomCaisse.toUpperCase());

// ---------- listes de produits ----------
siListe(async L => { R = C.ajouterListe(R, L); await garderR(); });
siImport(async ({ type }) => { if (type === 'base') { cache = null; setTimeout(() => appliquerTraites().catch(() => { }), 0); } });
/** La liste déjà chargée sur ce téléphone avant cette version : elle dit ce qui existait ce jour-là (jamais ce qui manquait). */
async function reprendreCatalogue() {
  const b = etat.meta.base; if (!b || await lire('creesRepris', false)) return;
  const codes = Object.values(etat.produits).filter(o => o.base).map(o => o.e), d = dateBase();
  if (codes.length && !R.l.some(x => x.d === d && !x.p)) { R = C.ajouterListe(R, { d, nom: b.nom, codes, p: 1 }); await garderR(); }
  const neufs = Object.values(etat.produits).filter(o => o.neuf).map(o => o.e); // fiches créées par PILOT avant cette version
  if (neufs.length) await noterCreesParPilot(neufs);
  await ecrire('creesRepris', true);
}

// ---------- partage ----------
/** Lit le document, fusionne, réécrit si besoin ; en cas de conflit, recommence sur la nouvelle version. */
async function partagerDoc(doc, fusion, prendre) {
  for (let essai = 0; essai < 4; essai++) {
    const d = await appel('lire', { doc }); if (!d || !d.ok) throw new Error('refusé');
    const f = fusion(d.valeur); await prendre(f);
    if (JSON.stringify(d.valeur) === JSON.stringify(f)) return;
    const w = await appel('ecrire', { doc, valeur: f, version: d.version });
    if (w && w.ok) return; if (!w || !w.conflit) throw new Error('refusé');
  }
  throw new Error('trop de changements en même temps');
}
let enCoursS = null;
export function synchroniserStatuts() {
  if (!estAdmin() || !navigator.onLine) return Promise.resolve(false);
  return enCoursS || (enCoursS = (async () => {
    let rev, avant = JSON.stringify(S);
    await partagerDoc(DOC_STATUTS, v => C.fusionStatuts(S, v), async f => { rev = revS; S = f; cache = null; await ecrire('creesStatuts', S); });
    if (rev === revS) await ecrire('creesStatutsAEnvoyer', false); else envoyerBientot(); // changé pendant l'envoi
    const change = avant !== JSON.stringify(S); if (change) await appliquerTraites();
    return change;
  })().finally(() => { enCoursS = null; }));
}
let minuteur = null;
function envoyerBientot() { clearTimeout(minuteur); minuteur = setTimeout(() => synchroniserStatuts().catch(() => { }), 800); }

/** À chaque synchronisation : listes du Drive pas encore comparées, registre commun, première vente, quantités vendues, statuts. */
let enCours = false;
export async function majCrees({ forcer = false } = {}) {
  if (!estAdmin() || !navigator.onLine || enCours) return false;
  enCours = true;
  try {
    await reprendreCatalogue();
    const connue = f => R.l.some(x => x.id === `${f.id}|${f.maj}`), inconnues = listesDuDrive().filter(f => !connue(f));
    if (forcer || inconnues.length || await lire('creesRegistreAEnvoyer', false) || Date.now() - dernierR > 30 * 60e3) {
      const partager = () => partagerDoc(DOC_LISTES, v => C.fusionRegistre(R, v), async f => { R = f; await garderR(false); });
      await partager(); // un autre téléphone a peut-être déjà lu ces listes
      const reste = listesDuDrive().filter(f => !connue(f));
      for (const f of reste) { try { await lireExportDrive(f, { comparer: true }); } catch (x) { console.warn(`[V2/Crees] ${f.nom} : ${x.message}`); } }
      if (reste.length) await partager();
      await ecrire('creesRegistreAEnvoyer', false); dernierR = Date.now();
    }
    await synchroniserStatuts();
    await majIndex();
    const i = infoVentes(), au = i && i.au;
    if (au && au >= C.DEBUT && (forcer || !V || V.au !== au || listeCrees().tous.some(x => !(x.k in V.q)))) {
      const r = await appel('ventes', { periodes: [{ cle: 'crees', du: C.DEBUT, au }] }), p = r && r.ok && r.periodes && r.periodes.crees;
      if (p) {
        const v = { au, q: {}, ca: {} }; for (const x of listeCrees().tous) { v.q[x.k] = 0; v.ca[x.k] = 0; }
        for (const [e, q] of Object.entries(p.q)) { const k = C.cleCode(e); if (k in v.q) { v.q[k] += q; v.ca[k] += p.ca[e] || 0; } }
        V = v; await ecrire('creesVentes', V);
      }
    }
    const g = listeCrees(); console.info(`[V2/Crees] ${g.tous.length} produit(s) créé(s) en caisse depuis le ${C.DEBUT} · ${g.faire.length} à traiter · ${R.l.length} liste(s)`);
    return true;
  } finally { enCours = false; }
}

// ---------- OpenFoodFacts ----------
export const offDe = k => OFF[k] || null;
export async function garderOff(k, off) { OFF[k] = off; await ecrire('creesOff', OFF); }
