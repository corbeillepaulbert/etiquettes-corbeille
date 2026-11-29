// Module Ventes (semaine 49, session 11) : on choisit une période (jour, semaine, mois, année ou du … au …), et on voit le
// chiffre d'affaires produit par produit, comme l'archive PLU de StorePOS, à la taille de l'iPhone 13 mini.
// Gérant seulement (jamais invité, inventoriste ni caisse ; derrière le PIN du responsable si l'option est active).
// Réseau : une seule requête « ventes » du script (version 8 ou plus) pour la période et la période comparée, puis tout est
// gardé dans IndexedDB (clé « ventesModule ») : une période déjà consultée reste lisible hors ligne. Rien n'est écrit dans le Drive.
// Calculs : ventes-module.js. Écran : ecranVentes (ecrans.js).
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes, caJoursNF } from './ventes.js';
import { ecranVentes, blocVentesPeriode } from './ecrans.js';
import { xlsx } from './moteur/import.js';
import { livrer } from './livrer.js';
import * as V from './ventes-module.js';

const PAGE = 50, MAX_CACHE = 30;
const fr = d => d.split('-').reverse().join('/');
let CACHE = null, CHOIX = null, FILTRES = { fl: true, texte: '', dep: '', fam: '', ray: '', four: '', sens: '' };
let PER = null, MONTRER = PAGE, OUVERTS = false, ENCOURS = null, FICHE = null, DERNIERE = null;

const defaut = () => ({ type: 'semaine', cmp: 'an', tri: 'ca', groupe: '' });
export async function chargerModuleVentes() { CACHE = await lire('ventesModule', {}); CHOIX = { ...defaut(), ...(await lire('ventesChoix', {})) }; }
const cle = (du, au) => `${du}|${au}`;
const auVentes = () => { const i = infoVentes(); return i && i.au ? i.au : null; };
const debutVentes = () => { const i = infoVentes(); return i && i.debut ? i.debut : V.DEBUT; };

/** Les deux périodes (choisie et comparée) depuis le cache, sinon en une seule requête « ventes ». */
async function obtenir(per, cmp) {
  CACHE = CACHE || (await lire('ventesModule', {}));
  const voulues = [['p', per], ...(cmp.avantTickets ? [] : [['c', cmp]])].filter(([, x]) => !CACHE[cle(x.du, x.au)]);
  let erreur = '', attente = false;
  if (voulues.length) {
    if (!navigator.onLine) erreur = 'horsligne';
    else if (!estAdmin()) erreur = "Il faut l'appareil du gérant, relié au Drive.";
    else {
      try {
        const r = await appel('ventes', { periodes: voulues.map(([k, x]) => ({ cle: k, du: x.du, au: x.au })) });
        if (!r || !r.ok) erreur = r && r.erreur ? `Drive : ${r.erreur}` : 'Le script doit être en version 8 ou plus (Réglages → Tester la connexion).';
        else {
          const ca = r.caJours || [], maintenant = Date.now();
          for (const [k, x] of voulues) {
            const P = r.periodes && r.periodes[k];
            if (!P) { attente = true; continue; }
            CACHE[cle(x.du, x.au)] = { du: x.du, au: x.au, q: P.q || {}, ca: P.ca || {}, caTot: P.caTot || 0, off: V.officiel(ca, x.du, x.au), recu: maintenant, vu: maintenant, auInfo: r.au };
          }
          const cles = Object.keys(CACHE).sort((a, b) => (CACHE[b].vu || 0) - (CACHE[a].vu || 0));
          for (const k of cles.slice(MAX_CACHE)) delete CACHE[k];
          await ecrire('ventesModule', CACHE);
        }
      } catch (x) { erreur = `Drive : ${x.message}`; }
    }
  }
  const a = CACHE[cle(per.du, per.au)] || null, b = cmp.avantTickets ? null : CACHE[cle(cmp.du, cmp.au)] || null;
  for (const x of [a, b]) if (x) x.vu = Date.now();
  return { a, b, erreur, attente };
}

const recents = () => Object.values(CACHE || {}).sort((x, y) => (y.vu || 0) - (x.vu || 0)).slice(0, 6)
  .map(x => ({ du: x.du, au: x.au, libelle: x.du === x.au ? `Le ${fr(x.du)}` : `Du ${fr(x.du)} au ${fr(x.au)}` }));

/** Construit la vue et l'affiche. */
async function rendre(nav, { charger = true, garderScroll = false } = {}) {
  const au = auVentes();
  if (!au) {
    nav.afficher(`<div class="scr cb" data-ecran="ventes"><div class="scr__corps"><h1 class="titre-1">Ventes</h1><div class="carte"><div class="titre-2">Les ventes n'ont pas encore été lues dans les tickets de caisse.</div><div class="note" style="margin-top:8px">Il faut l'appareil du gérant relié au Drive, avec le script en version 8 ou plus.</div></div></div><div class="scr__bas"><button class="btn btn--secondaire" data-action="accueil">Retour</button></div></div>`, 'ventes');
    return;
  }
  if (!PER || PER.au > au) PER = V.periode(CHOIX.type, au, au, CHOIX.libre || {});
  const per = PER, cmp = V.comparee(per, CHOIX.cmp);
  const corps = document.querySelector('[data-ecran="ventes"] .scr__corps'), scroll = garderScroll && corps ? corps.scrollTop : 0;
  const base = {
    types: V.TYPES, comparaisons: V.COMPARAISONS, tris: V.TRIS, groupes: V.GROUPES, type: per.type, per, cmp, cmpMode: CHOIX.cmp, au, debut: debutVentes(), auFr: fr(au),
    libre: { du: per.type === 'libre' ? per.du : (CHOIX.libre?.du || V.decale(au, -6)), fin: per.type === 'libre' ? per.au : (CHOIX.libre?.fin || au) },
    precOk: !!V.voisine(per, -1, au), suivOk: !!V.voisine(per, 1, au), horsLigne: !navigator.onLine, tri: CHOIX.tri, groupe: CHOIX.groupe,
    filtres: FILTRES, filtresOuverts: OUVERTS, nbFiltres: ['texte', 'ray', 'fam', 'dep', 'four', 'sens'].filter(k => FILTRES[k]).length + (FILTRES.fl === false ? 1 : 0), chips: [], valeurs: {}
  };
  const k = cle(per.du, per.au);
  const dejaLa = CACHE && CACHE[k] && (cmp.avantTickets || CACHE[cle(cmp.du, cmp.au)]);
  if (!dejaLa && charger) nav.afficher(ecranVentes({ ...base, res: null, message: 'Je lis les tickets de caisse de la période…' }), 'ventes');
  const jeton = ENCOURS = {};
  const { a, b, erreur, attente } = await obtenir(per, cmp);
  if (jeton !== ENCOURS) return; // une autre période a été choisie entre-temps
  if (!a) {
    const msg = erreur === 'horsligne' ? "Hors ligne : cette période n'a pas encore été consultée." : attente ? 'Cette période est encore en préparation dans le Drive (une à deux heures la première fois).' : erreur || 'Les ventes de cette période ne sont pas arrivées.';
    nav.afficher(ecranVentes({ ...base, res: null, message: msg, detail: erreur === 'horsligne' ? 'Reviens en ligne, ou ouvre une période déjà consultée.' : '', recents: erreur === 'horsligne' ? recents() : [] }), 'ventes');
    return;
  }
  const res = V.resume(a, b, a.off, b && b.off);
  let L = V.lignes(a, b, etat.produits);
  const avecCmp = !!b;
  if (!avecCmp && /hausse|baisse/.test(CHOIX.tri)) CHOIX.tri = 'ca';
  for (const f of ['ray', 'fam', 'dep', 'four']) base.valeurs[f] = V.valeurs(L, f);
  const F = { ...FILTRES, sens: avecCmp ? FILTRES.sens : '' };
  const vus = V.trier(V.filtrer(L, F, CHOIX.tri), CHOIX.tri);
  DERNIERE = { per, cmp: b ? cmp : null, L, vus, caTot: a.caTot };
  const lesGroupes = CHOIX.groupe ? V.grouper(vus, CHOIX.groupe, a.caTot) : [];
  for (const f of ['ray', 'fam', 'dep', 'four']) if (FILTRES[f]) base.chips.push({ k: f, t: `${{ ray: 'Rayon', fam: 'Famille', dep: 'Département', four: 'Fournisseur' }[f]} : ${V.nomGroupe(f, FILTRES[f])}` });
  const cmpVide = cmp.avantTickets ? 'Pas de tickets de caisse avant le 28/07/2022 : pas de comparaison.' : !b ? (attente ? 'Période comparée encore en préparation dans le Drive.' : 'Période comparée pas disponible hors ligne.') : '';
  nav.afficher(ecranVentes({
    ...base, res, avecCmp, cmpVide, tri: CHOIX.tri, lignes: vus.slice(0, MONTRER), reste: Math.max(0, vus.length - MONTRER), nb: vus.filter(x => !x.absent).length,
    tot: V.totaux(vus), lesGroupes, message: '', auFr: fr(a.auInfo && a.auInfo > au ? a.auInfo : au)
  }), 'ventes');
  if (scroll) { const c = document.querySelector('[data-ecran="ventes"] .scr__corps'); if (c) c.scrollTop = scroll; }
}
const sauver = () => ecrire('ventesChoix', CHOIX);

/** Ouvrir le module (tuile de l'accueil, carte « Ventes à jour au … », navigation du grand écran). */
export async function ecranModuleVentes(nav) {
  if (!CHOIX) await chargerModuleVentes();
  FICHE = null;
  await rendre(nav, { garderScroll: false });
}

/** Le produit sur la période choisie, en tête de sa fiche (seulement si la fiche a été ouverte depuis le module). */
export function blocPeriodeFiche(p) {
  if (!FICHE || !p || FICHE !== p.e || !DERNIERE) return '';
  const x = DERNIERE.L.find(y => y.e === p.e); if (!x) return '';
  return blocVentesPeriode(x, DERNIERE.per, DERNIERE.cmp);
}

export async function actionVentes(a, b, nav, { ouvrirFiche } = {}) {
  if (a === 'accueil' || a === 'mode' || a === 'ouvrir-fiche') { FICHE = null; return false; }
  if (a === 'ventes') { if (!CHOIX) await chargerModuleVentes(); FICHE = null; await rendre(nav, { garderScroll: false }); return true; }
  if (!a.startsWith('ven-')) return false;
  if (!CHOIX) await chargerModuleVentes();
  const au = auVentes(); if (!au) { await rendre(nav); return true; }
  const neuf = async () => { MONTRER = PAGE; await sauver(); await rendre(nav); };
  if (a === 'ven-type') {
    CHOIX.type = b.dataset.t;
    if (CHOIX.type !== 'libre') PER = V.periode(CHOIX.type, PER ? PER.du : au, au);
    else { CHOIX.libre = CHOIX.libre || { du: V.decale(au, -6), fin: au }; PER = V.periode('libre', null, au, CHOIX.libre); }
    return neuf(), true;
  }
  if (a === 'ven-libre') {
    const d = document.getElementById('ven-du')?.value, f = document.getElementById('ven-au')?.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || !/^\d{4}-\d{2}-\d{2}$/.test(f || '')) { nav.toast('Choisis les deux dates'); return true; }
    CHOIX.libre = { du: d < f ? d : f, fin: d < f ? f : d }; PER = V.periode('libre', null, au, CHOIX.libre);
    if (PER.du < debutVentes()) nav.toast(`Les tickets commencent le ${fr(debutVentes())}`);
    return neuf(), true;
  }
  if (a === 'ven-prec' || a === 'ven-suiv') { const q = V.voisine(PER, a === 'ven-prec' ? -1 : 1, au); if (q) { PER = q; if (q.type === 'libre') CHOIX.libre = { du: q.du, fin: q.au }; } return neuf(), true; }
  if (a === 'ven-ouvrir') { CHOIX.type = 'libre'; CHOIX.libre = { du: b.dataset.du, fin: b.dataset.au }; PER = V.periode('libre', null, au, CHOIX.libre); return neuf(), true; }
  if (a === 'ven-cmp') { CHOIX.cmp = b.dataset.c; return neuf(), true; }
  if (a === 'ven-tri') { CHOIX.tri = b.dataset.t; return neuf(), true; }
  if (a === 'ven-groupe') { CHOIX.groupe = b.dataset.g; return neuf(), true; }
  if (a === 'ven-ouvrir-groupe') { FILTRES[b.dataset.g] = b.dataset.v; CHOIX.groupe = ''; return neuf(), true; }
  if (a === 'ven-retirer') { FILTRES[b.dataset.k] = ''; return neuf(), true; }
  if (a === 'ven-filtres') { OUVERTS = !OUVERTS; await rendre(nav, { garderScroll: true }); return true; }
  if (a === 'ven-fl') { FILTRES.fl = FILTRES.fl === false; return neuf(), true; }
  if (a === 'ven-sens') { FILTRES.sens = FILTRES.sens === b.dataset.s ? '' : b.dataset.s; return neuf(), true; }
  if (a === 'ven-effacer') { FILTRES = { fl: true, texte: '', dep: '', fam: '', ray: '', four: '', sens: '' }; return neuf(), true; }
  if (a === 'ven-plus') { MONTRER += PAGE; await rendre(nav, { garderScroll: true }); return true; }
  if (a === 'ven-fiche') {
    const e = b.dataset.e, p = etat.produits[e];
    if (!p) { nav.toast(`${e} : produit inconnu du catalogue, pas de fiche`); return true; }
    FICHE = e; if (ouvrirFiche) ouvrirFiche(p); return true;
  }
  if (a === 'ven-excel') {
    if (!DERNIERE) return true;
    const L = DERNIERE.vus; // la liste affichée (filtres compris), dans l'ordre du tri
    const rows = V.tableauExcel(L.filter(x => !x.absent || DERNIERE.cmp), { caTot: DERNIERE.caTot, cmp: !!DERNIERE.cmp });
    const fichier = new File([xlsx('Ventes', rows)], V.nomFichier(DERNIERE.per), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await livrer(fichier); nav.toast(`${fichier.name} : ${rows.length - 2} produit${rows.length - 2 > 1 ? 's' : ''}`);
    return true;
  }
  return false;
}

/** Recherche et listes déroulantes : pas de bouton, on réagit à la saisie. */
let tempo = null;
export function brancherVentes(app, nav) {
  app.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.venFiltre; if (!k) return;
    FILTRES[k] = e.target.value; MONTRER = PAGE; rendre(nav, { garderScroll: true });
  });
  app.addEventListener('input', e => {
    if (e.target.id !== 'ven-rech') return;
    clearTimeout(tempo);
    tempo = setTimeout(async () => {
      FILTRES.texte = e.target.value; MONTRER = PAGE;
      const pos = e.target.selectionStart;
      await rendre(nav, { garderScroll: true });
      const i = document.getElementById('ven-rech'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) { } }
    }, 250);
  });
}
// pour les tests : l'état courant
export const _etat = () => ({ PER, CHOIX, FILTRES, DERNIERE, caJours: caJoursNF().length });
