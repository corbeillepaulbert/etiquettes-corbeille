// Aide intégrée (session 15 du dimanche) : fiches très courtes pour l'équipe, en français, arabe, persan (dari / farsi) et anglais.
// Seule l'Aide est traduite : l'interface de PILOT reste en français. Les noms des boutons restent en français dans les fiches
// traduites (« Scanner un produit »), avec la traduction à côté, pour que la personne les reconnaisse à l'écran.
// Textes : v2/aide/<langue>.json (un fichier par langue, facile à corriger). Structure et captures : v2/aide/fiches.json.
// L'Aide s'ouvre par-dessus l'écran en cours (rien n'est perdu de ce qu'on tapait) et ne lit aucune donnée du magasin.
import { lire, ecrire } from './donnees.js';
import { icone } from './icones.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const LANGUES = ['fr', 'ar', 'fa', 'en'];
const NOMS = { fr: 'Français', ar: 'العربية', fa: 'فارسی / دری', en: 'English' }; // chaque langue écrite dans sa langue
const NOMS_FR = { fr: 'français', ar: 'arabe', fa: 'persan (dari / farsi)', en: 'anglais' };
const BASE = new URL('../aide/', import.meta.url).href;

let CTX = null;      // fourni par app.js : contexte du téléphone (caisse, invité, inventaire…), personne, messages, toast
let STRUCT = null;   // fiches.json
const TEXTES = {};   // langue -> contenu du fichier
let LANGUE = 'fr';
let couche = null;   // l'Aide ouverte (par-dessus l'écran)
let vue = { ecran: '', fiche: '', signaler: false, decouverte: -1 };

/** Branché une fois par app.js. */
export async function installerAide(ctx) {
  CTX = ctx;
  LANGUE = (await lire('aideLangue', 'fr')) || 'fr';
  if (!LANGUES.includes(LANGUE)) LANGUE = 'fr';
  VUE = !!(await lire('decouverteVue', false));
}
let VUE = null; // « Découvrir PILOT » déjà vu (ou « Plus tard ») sur ce téléphone
export const doitProposerDecouverte = () => VUE === false;
async function charger(l) {
  if (!STRUCT) STRUCT = await (await fetch(BASE + 'fiches.json')).json();
  if (!TEXTES[l]) TEXTES[l] = await (await fetch(BASE + l + '.json')).json();
  if (!TEXTES.fr) TEXTES.fr = await (await fetch(BASE + 'fr.json')).json();
  return TEXTES[l];
}
/** Langue de l'Aide : celle de la personne choisie sur ce téléphone, sinon celle de ce téléphone. */
function langueActuelle() { const p = CTX && CTX.langueDeLaPersonne && CTX.langueDeLaPersonne(); return LANGUES.includes(p) ? p : LANGUE; }
async function choisirLangue(l) {
  if (!LANGUES.includes(l)) return;
  LANGUE = l; await ecrire('aideLangue', l);
  if (CTX && CTX.fixerLangueDeLaPersonne) { try { await CTX.fixerLangueDeLaPersonne(l); } catch (x) { console.warn('[V2/Aide] langue de la personne :', x.message); } }
}

// ---------- quelles fiches pour ce téléphone ----------
/** Le public du téléphone : 'inventaire', 'invite', 'caisse' ou 'tous'. On ne montre que ce que ce téléphone sait faire. */
const publicDuTelephone = () => (CTX && CTX.public && CTX.public()) || 'tous';
function fichesVisibles() {
  const pub = publicDuTelephone();
  return STRUCT.fiches.filter(f => pub === 'tous' || (f.public || []).includes(pub));
}
const fichesDeLEcran = ecran => fichesVisibles().filter(f => (f.ecrans || []).some(e => e === ecran || (e.endsWith('*') && ecran.startsWith(e.slice(0, -1)))));

// ---------- textes ----------
const numero = (n, l) => (l === 'fa' ? new Intl.NumberFormat('fa-IR').format(n) : String(n));
/** « [[Nom du bouton|traduction]] » → le nom du bouton en français, isolé (sens de lecture), et sa traduction à côté. */
export function enrichir(t) {
  return esc(t).replace(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g, (m, fr, tr) => `<bdi class="aide-bouton" dir="ltr" lang="fr">« ${fr} »</bdi>${tr ? ` <span class="aide-trad">(${tr})</span>` : ''}`)
    // « {{texte affiché|traduction}} » : un texte de l'écran (pas un bouton), gardé en français lui aussi
    .replace(/\{\{([^|}]+)(?:\|([^}]+))?\}\}/g, (m, fr, tr) => `<bdi class="aide-ecran" dir="ltr" lang="fr">« ${fr} »</bdi>${tr ? ` <span class="aide-trad">(${tr})</span>` : ''}`);
}
const T = (l, cle) => (TEXTES[l] && TEXTES[l].ui && TEXTES[l].ui[cle]) || (TEXTES.fr.ui[cle]) || cle;
const ficheTexte = (l, id) => (TEXTES[l] && TEXTES[l].fiches && TEXTES[l].fiches[id]) || TEXTES.fr.fiches[id];

// ---------- affichage ----------
function cadre(l, corps, bas = '') {
  const t = TEXTES[l];
  return `<div class="aide-boite" lang="${l}" dir="${t.dir || 'ltr'}">
    <div class="aide-barre">${icone('aide', 'cb-ico cb-ico--24')}<span class="aide-barre__titre">${esc(T(l, 'titre'))}</span>
      <button class="aide-barre__fermer" data-aide="fermer" aria-label="${esc(T(l, 'fermer'))}">${icone('x', 'cb-ico cb-ico--24')}</button></div>
    <div class="aide-langues" role="radiogroup" aria-label="Langue · ${esc(T(l, 'langue'))}">${LANGUES.map(x => `<button class="aide-langue${x === l ? ' aide-langue--actif' : ''}" data-aide="langue" data-l="${x}" role="radio" aria-checked="${x === l}" lang="${x}" dir="${x === 'ar' || x === 'fa' ? 'rtl' : 'ltr'}">${esc(NOMS[x])}</button>`).join('')}</div>
    <div class="aide-corps" data-aide-corps>
      ${l !== 'fr' ? `<div class="aide-relire">${icone('info', 'cb-ico cb-ico--24')}<span><bdi lang="fr" dir="ltr">Traduction à faire relire</bdi> · ${esc(T(l, 'relire'))}</span></div>` : ''}
      ${corps}
    </div>
    ${bas ? `<div class="aide-bas">${bas}</div>` : ''}
  </div>`;
}

function ligneFiche(l, f) {
  const t = ficheTexte(l, f.id);
  return `<button class="aide-ligne" data-aide="fiche" data-id="${esc(f.id)}"><span class="aide-ligne__titre">${enrichir(t.titre)}</span>${icone('chevron', 'cb-ico cb-ico--24 aide-chevron')}</button>`;
}
function ecranListe(l) {
  const ici = vue.ecran ? fichesDeLEcran(vue.ecran) : [];
  const toutes = fichesVisibles().filter(f => !ici.includes(f));
  return cadre(l, `
    <h1 class="aide-titre">${esc(T(l, 'titreListe'))}</h1>
    ${ici.length ? `<h2 class="aide-sous-titre">${esc(T(l, 'pourCetEcran'))}</h2><div class="aide-liste">${ici.map(f => ligneFiche(l, f)).join('')}</div>` : ''}
    ${toutes.length ? `<h2 class="aide-sous-titre">${esc(ici.length ? T(l, 'autres') : T(l, 'toutes'))}</h2><div class="aide-liste">${toutes.map(f => ligneFiche(l, f)).join('')}</div>` : ''}
    ${publicDuTelephone() === 'tous' || publicDuTelephone() === 'caisse' ? `<button class="aide-ligne aide-ligne--decouvrir" data-aide="decouvrir">${icone('cible', 'cb-ico cb-ico--24')}<span class="aide-ligne__titre">${enrichir(T(l, 'decouvrir'))}</span></button>` : ''}`);
}

function ecranFiche(l, id) {
  const f = STRUCT.fiches.find(x => x.id === id), t = ficheTexte(l, id);
  if (!f || !t) return ecranListe(l);
  const etapes = t.etapes.map((e, i) => `<li class="aide-etape">
      <div class="aide-etape__texte"><span class="aide-num" aria-hidden="true">${numero(i + 1, l)}</span><span>${enrichir(e)}</span></div>
      ${f.captures[i] ? `<img class="aide-capture" src="${BASE}captures/${esc(f.captures[i])}" alt="${esc(T(l, 'capture'))} ${numero(i + 1, l)}" loading="lazy" width="600" height="1298">` : ''}
    </li>`).join('');
  const signaler = l === 'fr' ? '' : vue.signaler
    ? `<div class="aide-signaler"><label class="fort" for="aide-erreur">${esc(T(l, 'quoiFaux'))}</label>
        <textarea class="champ" id="aide-erreur" rows="3" maxlength="500" dir="auto"></textarea>
        <button class="btn btn--principal" data-aide="envoyer-erreur"><bdi lang="fr" dir="ltr">Envoyer au responsable</bdi>&nbsp;· ${esc(T(l, 'envoyer'))}</button></div>`
    : `<button class="btn btn--secondaire aide-btn-signaler" data-aide="signaler"><bdi lang="fr" dir="ltr">Signaler une erreur de traduction</bdi> · ${esc(T(l, 'signaler'))}</button>`;
  return cadre(l, `
    <h1 class="aide-titre">${enrichir(t.titre)}</h1>
    <ol class="aide-etapes">${etapes}</ol>
    <div class="aide-reussi">${icone('check', 'cb-ico cb-ico--24')}<div><b>${esc(T(l, 'reussi'))}</b><span>${enrichir(t.reussi)}</span></div></div>
    ${t.astuce ? `<div class="aide-astuce">${icone('info', 'cb-ico cb-ico--24')}<span>${enrichir(t.astuce)}</span></div>` : ''}
    ${signaler}`,
  `<button class="btn btn--secondaire" data-aide="liste">${esc(T(l, 'retourFiches'))}</button>`);
}

function ecranDecouverte(l) {
  const D = STRUCT.decouverte, i = Math.max(0, Math.min(vue.decouverte, D.length - 1)), t = TEXTES[l].decouverte[i] || TEXTES.fr.decouverte[i];
  return cadre(l, `
    <div class="aide-points" aria-hidden="true">${D.map((x, k) => `<span class="${k === i ? 'aide-point--actif' : ''}"></span>`).join('')}</div>
    <h1 class="aide-titre">${enrichir(t.titre)}</h1>
    <p class="aide-texte">${enrichir(t.texte)}</p>
    <img class="aide-capture aide-capture--grande" src="${BASE}captures/${esc(D[i])}" alt="${esc(T(l, 'capture'))} ${numero(i + 1, l)}" width="600" height="1298">`,
  `<button class="btn btn--principal" data-aide="${i < D.length - 1 ? 'suivant' : 'fin-decouverte'}">${esc(i < D.length - 1 ? T(l, 'suivant') : T(l, 'cestParti'))}</button>
   <button class="btn btn--discret" data-aide="fin-decouverte">${esc(T(l, 'passer'))}</button>`);
}

async function dessiner() {
  if (!couche) return;
  const l = langueActuelle();
  try { await charger(l); } catch (x) { couche.innerHTML = `<div class="aide-boite"><div class="aide-corps"><div class="bandeau bandeau--erreur"><span>L'aide n'est pas encore sur ce téléphone : ouvre PILOT une fois avec du réseau.</span></div><button class="btn btn--secondaire" data-aide="fermer">Fermer</button></div></div>`; return; }
  couche.innerHTML = vue.decouverte >= 0 ? ecranDecouverte(l) : vue.fiche ? ecranFiche(l, vue.fiche) : ecranListe(l);
  couche.querySelector('[data-aide-corps]').scrollTop = 0;
}

/** Ouvre l'Aide par-dessus l'écran affiché. `ecran` : nom de l'écran (fiches « Pour cet écran »), `fiche` : une fiche précise. */
export async function ouvrirAide({ ecran = '', fiche = '', decouverte = false } = {}) {
  vue = { ecran, fiche, signaler: false, decouverte: decouverte ? 0 : -1 };
  if (!couche) {
    couche = document.createElement('div'); couche.className = 'aide-plein cb'; couche.setAttribute('role', 'dialog'); couche.setAttribute('aria-modal', 'true'); couche.setAttribute('aria-label', 'Aide');
    couche.addEventListener('click', clic);
    document.body.appendChild(couche);
    document.addEventListener('keydown', clavier, true);
  }
  await dessiner();
  couche.querySelector('button')?.focus({ preventScroll: true });
}
export function fermerAide() {
  if (!couche) return;
  couche.remove(); couche = null; document.removeEventListener('keydown', clavier, true);
  if (vue.decouverte >= 0) marquerDecouverteVue();
}
export const aideOuverte = () => !!couche;
function clavier(e) { if (e.key === 'Escape' && couche) { e.preventDefault(); e.stopImmediatePropagation(); if (vue.fiche || vue.decouverte >= 0) { vue.fiche = ''; vue.decouverte = -1; dessiner(); } else fermerAide(); } }

async function clic(e) {
  const b = e.target.closest('[data-aide]'); if (!b) return;
  const a = b.dataset.aide;
  if (a === 'fermer') return fermerAide();
  if (a === 'langue') { await choisirLangue(b.dataset.l); vue.signaler = false; return dessiner(); }
  if (a === 'fiche') { vue.fiche = b.dataset.id; vue.signaler = false; return dessiner(); }
  if (a === 'liste') { vue.fiche = ''; vue.signaler = false; return dessiner(); }
  if (a === 'decouvrir') { vue.decouverte = 0; vue.fiche = ''; return dessiner(); }
  if (a === 'suivant') { vue.decouverte++; return dessiner(); }
  if (a === 'fin-decouverte') { await marquerDecouverteVue(); vue.decouverte = -1; if (vue.depuisAccueil) return fermerAide(); return dessiner(); }
  if (a === 'signaler') { vue.signaler = true; await dessiner(); const z = couche.querySelector('#aide-erreur'); if (z) { z.scrollIntoView({ block: 'center' }); z.focus({ preventScroll: true }); } return; }
  if (a === 'envoyer-erreur') return envoyerErreur(b);
}

/** « Signaler une erreur de traduction » : un message au responsable (messages entre téléphones), sinon une file sur ce téléphone. */
async function envoyerErreur(b) {
  const l = langueActuelle(), f = vue.fiche, detail = (couche.querySelector('#aide-erreur')?.value || '').trim().slice(0, 500);
  const titreFr = TEXTES.fr.fiches[f] ? TEXTES.fr.fiches[f].titre.replace(/\[\[([^|\]]+)(\|[^\]]+)?\]\]/g, '« $1 »').replace(/\{\{([^|}]+)(\|[^}]+)?\}\}/g, '« $1 »') : f;
  const texte = `Erreur de traduction (${NOMS_FR[l]}) · fiche « ${titreFr} » : ${detail || 'sans détail'}`;
  b.disabled = true;
  let defaire = null, message = '';
  try {
    if (CTX && CTX.envoyerAuResponsable) { const r = await CTX.envoyerAuResponsable(texte); if (r) { defaire = r.defaire; message = `Message envoyé à ${r.a}`; } }
  } catch (x) { console.warn('[V2/Aide] message :', x.message); }
  if (!defaire) { // pas relié au Drive (invité, inventaire, téléphone neuf) : file gardée sur ce téléphone
    const F = await lire('aideErreurs', []), item = { t: new Date().toISOString(), texte };
    await ecrire('aideErreurs', [...F, item]);
    defaire = async () => { const G = await lire('aideErreurs', []); await ecrire('aideErreurs', G.filter(x => x.t !== item.t || x.texte !== item.texte)); };
    message = 'Noté sur ce téléphone : montre-le au responsable';
  }
  vue.signaler = false; await dessiner();
  if (CTX && CTX.toast) CTX.toast(message, defaire);
}

// ---------- « Découvrir PILOT en 1 minute » ----------
async function marquerDecouverteVue() { VUE = true; document.querySelectorAll('[data-aide-carte]').forEach(x => x.remove()); await ecrire('decouverteVue', true); } // l'accueil a pu se redessiner derrière l'Aide
/** Proposée à la première ouverture d'un téléphone où personne n'a choisi son prénom ; « Plus tard » ne la remontre plus (rejouable depuis l'Aide). */
export function carteDecouverte() {
  return `<div class="carte aide-carte" data-aide-carte><div class="aide-carte__haut">${icone('cible', 'cb-ico cb-ico--24')}<div><div class="titre-3">Nouveau sur PILOT ?</div><div class="note">Scanner, étiquettes, prix : 3 écrans pour commencer.</div></div></div>
    <button class="btn btn--principal" data-action="aide-decouvrir">Découvrir PILOT en 1 minute</button>
    <button class="btn btn--discret" data-action="aide-plus-tard">Plus tard</button></div>`;
}

/** Actions de l'appli liées à l'Aide (passent dans tous les modes : l'Aide ne lit aucune donnée du magasin). */
export async function actionAide(a, b, nav, ecran) {
  if (a === 'aide') { await ouvrirAide({ ecran: b.dataset.ecran || ecran || '' }); return true; }
  if (a === 'aide-decouvrir') { b.closest('[data-aide-carte]')?.remove(); await ouvrirAide({ decouverte: true }); vue.depuisAccueil = true; return true; }
  if (a === 'aide-plus-tard') { await marquerDecouverteVue(); b.closest('[data-aide-carte]')?.remove(); return true; }
  return false;
}

/** Bouton « ? » ajouté à chaque écran affiché : dans la barre du haut (avant la croix), ou à côté du titre de l'accueil. */
export function boutonAide(racine, ecran) {
  if (!racine || racine.querySelector('[data-action="aide"]')) return;
  const barre = racine.querySelector('.scr > .mode');
  const b = document.createElement('button');
  b.dataset.action = 'aide'; b.dataset.ecran = ecran || ''; b.setAttribute('aria-label', 'Aide');
  if (barre) { b.className = 'mode__aide'; b.textContent = '?'; const f = barre.querySelector('.mode__fermer'); barre.insertBefore(b, f || null); return; }
  const titre = racine.querySelector('.scr .accueil__haut'), qui = racine.querySelector('.scr .acc-qui'), marque = racine.querySelector('.scr .marque-tete');
  const haut = titre && (!titre.querySelector('.compteur') || !qui) ? titre : marque || qui || titre; // à côté de « Bonjour » ; s'il y a déjà « N à traiter », en haut à droite
  if (haut) { b.className = 'aide-rond'; b.innerHTML = '<span aria-hidden="true">?</span>Aide'; haut.appendChild(b); }
}
