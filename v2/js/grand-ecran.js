// PILOT en grand (session 14) : iPad et Mac. Sur iPhone, rien de ce fichier ne s'applique : tout dépend de estGrand().
// Seuils repris de tokens.css (--rupture-grand, --rupture-large, --hauteur-min-grand) : une media query ne lit pas de variable.
// - navigation latérale fixe à gauche (à la place des tuiles de l'accueil), champ de recherche toujours visible ;
// - tableau de bord à l'accueil, liste et fiche côte à côte (maître-détail), tableaux triables ;
// - clavier : « / » pour chercher, Échap pour fermer, flèches dans les listes, Entrée pour ouvrir.
import { logo } from './marque.js';
import { icone } from './icones.js';
import { etat, joursVentes } from './donnees.js';
import { joli, barreMode } from './ecrans.js';
import { euros, marge } from './calcul.js';
import { chercher } from './recherche.js';
import { classeDe, pastilleABC } from './abc.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GRAND = '(min-width: 700px) and (min-height: 560px)', LARGE = '(min-width: 1180px)';
const mq = window.matchMedia(GRAND);
export const estGrand = () => mq.matches;
export const estLarge = () => mq.matches && window.matchMedia(LARGE).matches;
const racine = document.documentElement;
racine.classList.toggle('grand', estGrand());
const app = document.getElementById('app');

// ---------- navigation latérale ----------
let CB = null; // { peutNaviguer, compteurs, ouvrirCode, chercher, changement, nomAppareil }
let nav = null, ecranActuel = '';
const ITEMS = [
  ['accueil', 'maison', 'Tableau de bord', ['accueil']],
  ['mode', 'magasin', 'Magasin', ['magasin'], { mode: 'magasin' }],
  ['mode', 'achat', 'Achat', ['achat'], { mode: 'achat' }],
  ['conseil', 'courbe', "Conseil d'achat", ['conseil']],
  ['liste', 'achat', "Ma liste d'achat", ['liste'], null, 'liste'],
  ['etiquettes', 'imprimer', 'Étiquettes', ['etiquettes', 'etiq-refaire', 'etiq-rayon', 'noms'], null, 'refaire'],
  ['a-traiter', 'facture', 'Factures à traiter', ['atraiter', 'facture'], null, 'aTraiter'],
  ['messages', 'message', 'Messages', ['messages'], null, 'messages'],
  ['rapport', 'classement', 'Rapport du matin', ['rapport']],
  ['ventes', 'courbe', 'Ventes', ['ventes']],
  ['mode', 'inventaire', 'Inventaire', ['inv-gerant', 'inventaire', 'inv-preparer'], { mode: 'inventaire' }],
  ['affiches', 'fruit', 'Fruits et légumes', ['affiches']],
  ['hebdo', 'semaine', 'Point de la semaine', ['hebdo']],
  ['crees', 'nouveau', 'Créés en caisse', ['crees', 'cree-fiche', 'inconnus'], null, 'crees'],
  ['aide', 'aide', 'Aide', []],
  ['reglages', 'reglages', 'Réglages', ['reglages']]
];

/** Clique une action de l'appli comme le ferait un de ses boutons : la navigation passe par le même chemin que l'écran. */
export function agir(action, data = {}) {
  const x = document.createElement('button'); x.hidden = true; x.dataset.action = action; Object.assign(x.dataset, data);
  app.appendChild(x); x.click(); x.remove();
}

export function installer(cb) {
  CB = cb;
  nav = document.createElement('nav'); nav.className = 'nav-lat cb'; nav.setAttribute('aria-label', 'Navigation');
  nav.innerHTML = `<div class="nav-lat__haut">${logo({ fond: 'nuit', classe: 'marque-logo' })}<div class="nav-lat__mots"><b class="nav-lat__nom">PILOT</b><span class="nav-lat__lieu">Corbeille Paul Bert</span><span class="nav-lat__app" data-nav-app></span></div></div>
    <label class="nav-lat__rech" title="Chercher un produit (touche /)">${icone('loupe', 'cb-ico cb-ico--24')}<input id="nav-rech" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Produit ou code-barres" aria-label="Chercher un produit par son nom ou son code-barres (touche /)"></label>
    <div class="nav-lat__items" data-nav-items></div>
    <div class="nav-lat__aide note">« / » chercher · Échap fermer · ↑ ↓ choisir · Entrée ouvrir</div>`;
  document.body.insertBefore(nav, app);
  nav.addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (!b) return; const d = JSON.parse(b.dataset.nav); agir(d.a, d.d || {}); });
  const champ = nav.querySelector('#nav-rech');
  // iPad portrait : la loupe seule ; elle ouvre la liste des produits avec son champ de recherche
  nav.querySelector('.nav-lat__rech').addEventListener('click', e => { if (estLarge()) return; e.preventDefault(); agir('mode', { mode: 'magasin' }); setTimeout(() => app.querySelector('#md-rech')?.focus(), 60); });
  champ.addEventListener('input', () => { const q = champ.value.trim(); if (q.length >= 2) CB.chercher(q); });
  champ.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const q = champ.value.trim().replace(/\s+/g, '');
    if (/^\d{8,14}$/.test(q)) { e.preventDefault(); champ.value = ''; CB.ouvrirCode(q); }
    else if (q.length >= 2) { e.preventDefault(); const r = document.querySelector('.md tr[data-e]'); if (r) r.click(); }
  });
  // Pendant une impression, la largeur de la feuille A4 (≈ 794 px) fait passer la règle « grand écran » : on n'y touche pas,
  // sinon l'écran imprimé (« Mon magasin en chiffres » depuis l'iPhone) était remplacé par l'accueil. On rattrape après.
  let impression = false;
  const basculer = () => { if (racine.classList.contains('grand') === estGrand()) return; racine.classList.toggle('grand', estGrand()); CB.changement(); };
  window.addEventListener('beforeprint', () => { impression = true; });
  window.addEventListener('afterprint', () => { impression = false; setTimeout(basculer, 0); });
  mq.addEventListener('change', () => { if (impression || window.matchMedia('print').matches) return; basculer(); });
  document.addEventListener('keydown', clavier);
  app.addEventListener('click', clicListe, true);
  app.addEventListener('input', e => { if (e.target.id === 'md-rech') { MD.q = e.target.value; MD.n = 150; redessinerListe(); } });
}

/** Appelé après chaque écran affiché : navigation à jour, aménagements de l'écran. */
export function apresAffichage(nom) {
  ecranActuel = nom; app.dataset.ecran = nom || '';
  if (!nav) return;
  const avec = estGrand() && CB.peutNaviguer();
  racine.classList.toggle('avec-nav', avec);
  if (!avec) return;
  const n = CB.compteurs();
  nav.querySelector('[data-nav-app]').textContent = CB.nomAppareil() || '';
  nav.querySelector('[data-nav-items]').innerHTML = ITEMS.filter(([a]) => a !== 'rapport' || n.rapport).map(([a, ic, t, ecrans, d, k]) => {
    const actif = nom === 'fiche' ? !!(d && d.mode === MD.mode) : ecrans.includes(nom);
    const c = k ? n[k] : 0;
    return `<button class="nav-lat__item" data-nav='${esc(JSON.stringify({ a, d }))}'${actif ? ' aria-current="page"' : ''} title="${esc(t)}">${icone(ic, 'cb-ico cb-ico--24')}<span class="nav-lat__txt">${esc(t)}</span>${c ? `<b class="nav-lat__compte" aria-label="${c}">${c}</b>` : ''}</button>`;
  }).join('');
  app.querySelectorAll('table[data-tri-cle]').forEach(t => { const x = TRIS[t.dataset.triCle], h = x && t.querySelector(`th[data-col="${x.i}"]`); if (h) trierTableau(h, x.sens); });
  if (nom === 'etiquettes') deuxColonnes('.planche-vue, .etiq-defile, [data-action="etiq-vue"], .carte:has([data-action="etiq-enregistrer"])', 'Aperçu de la planche');
  if (MD.actif && (nom === 'fiche' || nom === MD.mode)) restaurerListe();
}

/** Déplace les blocs choisis de l'écran dans une colonne de droite (ex. aperçu de la planche à droite de la liste). */
function deuxColonnes(selecteur, titre) {
  const corps = app.querySelector('.scr__corps'); if (!corps || corps.querySelector('.cote')) return;
  const droite = [...corps.querySelectorAll(selecteur)].filter(x => x.parentElement === corps);
  if (!droite.length) return;
  const cote = document.createElement('div'); cote.className = 'cote';
  const g = document.createElement('div'); g.className = 'cote__gauche';
  const d = document.createElement('div'); d.className = 'cote__droite'; d.setAttribute('aria-label', titre);
  [...corps.children].forEach(x => (droite.includes(x) ? d : g).appendChild(x));
  cote.append(g, d); corps.appendChild(cote);
}

// ---------- tableau de bord ----------
const panneau = (titre, ic, corps, pied = '', cls = '') => `<section class="tb-panneau carte ${cls}"><h2 class="tb-panneau__titre">${icone(ic, 'cb-ico cb-ico--24')}${titre}</h2>${corps}${pied ? `<div class="tb-panneau__pied">${pied}</div>` : ''}</section>`;
export function ecranTableauBord(d) {
  const L = d.liste || [];
  const msgs = (d.messages || []).map(m => `<button class="tb-ligne" data-action="messages"><b>${esc(m.deNom)}</b><span>${esc(m.texte || (m.lib ? joli(m.lib) : 'photo'))}</span></button>`).join('');
  return `<div class="scr cb tb-ecran"><div class="scr__corps">
    <div class="tb-tete"><div><h1 class="titre-1">${esc(d.bonjour)}</h1><div class="note">${esc(d.date)}</div></div>${d.aTraiter ? `<button class="compteur" data-action="a-traiter">${d.aTraiter} facture${d.aTraiter > 1 ? 's' : ''} à traiter</button>` : ''}</div>
    ${d.enTete}
    <div class="tb">
      ${panneau('Chiffres clés', 'euro', d.chiffres || '<div class="note">Les ventes du dernier jour s\'affichent ici dès que les tickets de caisse sont lus (script version 8).</div>', '', 'tb-chiffres')}
      ${panneau('Rapport du matin', 'classement', d.rapport || '<div class="note">Pas encore calculé : il se fait une fois par jour, après la lecture des tickets.</div>')}
      ${panneau(`Messages${d.nonLus ? ` <em class="msg-pastille">${d.nonLus}</em>` : ''}`, 'message', msgs || '<div class="note">Aucun message pas lu.</div>', '<button class="btn btn--secondaire" data-action="messages">Ouvrir les messages</button>')}
      ${panneau(`Ma liste d'achat${L.length ? ` (${L.length})` : ''}`, 'achat', L.length ? `<div class="tb-liste">${L.slice(0, 8).map(x => `<div class="tb-liste__l"><b>${x.qte}</b><span>${esc(joli(x.lib))}</span></div>`).join('')}${L.length > 8 ? `<div class="note">et ${L.length - 8} de plus</div>` : ''}</div>` : '<div class="note">Vide pour l\'instant.</div>', `<button class="btn btn--secondaire" data-action="liste">Voir la liste</button><button class="btn btn--discret" data-action="conseil">Conseil d'achat</button>`)}
      ${panneau('À faire', 'check', d.aFaire.filter(x => x[2]).map(([a, t, n]) => `<button class="tb-ligne" data-action="${a}"><b>${n}</b><span>${esc(t)}</span></button>`).join('') || '<div class="note">Rien en attente.</div>')}
      ${d.extra ? panneau('Raccourcis', 'cible', `<div class="tb-raccourcis">${d.extra}</div>`) : ''}
    </div>
    ${d.donnees ? `<div class="note">${d.donnees}</div>` : ''}
    <div class="tb-liens">${d.liens.map(([a, t]) => `<button class="lien" data-action="${a}">${t}</button>`).join('')}</div>
  </div></div>`;
}

// ---------- liste et fiche côte à côte (Magasin, Achat ; repris par le module Ventes) ----------
export const MD = { actif: false, mode: 'magasin', q: '', tri: 'q', sens: -1, n: 150, choisi: '', scroll: 0, focus: '' };
const COLONNES = [
  ['lib', 'Produit', o => joli(o.lib), 1],
  ['prix', 'Prix', o => o.prix, -1],
  ['q', 'Vendus', o => o.q || 0, -1],
  ['marge', 'Marge', o => marge(o), -1],
  ['abc', 'Classe', o => classeDe(o.e) || 'Z', 1]
];
function produitsTries() {
  const q = MD.q.trim();
  let L = q.length >= 2 ? chercher(q, etat.produits, 5000) : Object.values(etat.produits);
  const col = COLONNES.find(c => c[0] === MD.tri);
  if (col && !(q.length >= 2 && MD.tri === 'pertinence')) {
    const f = col[2];
    L = L.slice().sort((a, b) => { const x = f(a), y = f(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y, 'fr') : x - y) * MD.sens; });
  }
  return L;
}
function tableProduits() {
  const L = produitsTries(), vus = L.slice(0, MD.n), large = window.matchMedia('(min-width: 1400px)').matches; // liste assez large pour la marge et la classe
  const abc = vus.some(o => classeDe(o.e));
  const cols = COLONNES.filter(c => (large || ['lib', 'prix', 'q'].includes(c[0])) && (c[0] !== 'abc' || abc));
  const j = joursVentes(), titre = c => c[0] === 'q' ? (j >= 360 ? 'Vendus 12 mois' : `Vendus ${j} j`) : c[1];
  const cell = (c, o) => {
    if (c[0] === 'lib') return `<td class="md-nom"><b>${esc(joli(o.lib))}</b><span class="note">${esc(o.e)}${o.four ? ` · ${esc(o.four)}` : ''}</span></td>`;
    if (c[0] === 'prix') return `<td class="num">${o.prix != null ? euros(o.prix) : '<span class="note">Prix à définir</span>'}</td>`;
    if (c[0] === 'q') return `<td class="num">${o.q != null ? Math.round(o.q).toLocaleString('fr-FR') : '—'}</td>`;
    if (c[0] === 'marge') { const m = marge(o); return `<td class="num">${m != null ? m + ' %' : '—'}</td>`; }
    return `<td>${pastilleABC(o.e) || '—'}</td>`;
  };
  return `<table class="tab md-tab"><thead><tr>${cols.map(c => `<th${c[3] < 0 ? ' class="num"' : ''}><button class="tab-tri" data-md-tri="${c[0]}" aria-sort="${MD.tri === c[0] ? (MD.sens > 0 ? 'ascending' : 'descending') : 'none'}">${titre(c)}${MD.tri === c[0] ? (MD.sens > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead>
    <tbody>${vus.map(o => `<tr data-action="ouvrir-fiche" data-e="${esc(o.e)}" tabindex="0"${o.e === MD.choisi ? ' aria-selected="true"' : ''}>${cols.map(c => cell(c, o)).join('')}</tr>`).join('')}</tbody></table>
    ${!L.length ? `<div class="note" style="padding:16px">Aucun produit « ${esc(MD.q)} ». Tape un seul mot, ou colle le code-barres.</div>` : ''}
    ${L.length > MD.n ? `<button class="btn btn--discret md-plus" data-md-plus>Afficher ${Math.min(150, L.length - MD.n)} produits de plus (${L.length.toLocaleString('fr-FR')} en tout)</button>` : ''}`;
}
/** L'écran complet : liste à gauche, `detail` (une fiche ou l'écran d'accueil du mode) à droite. */
export function ecranMaitreDetail({ mode, choisi = '', detail }) {
  MD.actif = true; MD.mode = mode; MD.choisi = choisi;
  const n = Object.keys(etat.produits).length;
  return `<div class="scr cb md-ecran">${barreMode(mode, choisi ? '' : 'Produits', true)}
    <div class="md">
      <section class="md__liste" aria-label="Produits">
        <div class="md__outils"><input id="md-rech" class="champ" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Chercher par nom ou code-barres" aria-label="Chercher un produit" value="${esc(MD.q)}"${n ? '' : ' disabled'}></div>
        <div class="md__liste-corps" data-md-corps>${n ? tableProduits() : '<div class="note" style="padding:16px">Aucun produit chargé.</div>'}</div>
      </section>
      <section class="md__detail" aria-label="${choisi ? 'Fiche du produit' : mode === 'achat' ? 'Achat' : 'Magasin'}">${detail}</section>
    </div></div>`;
}
function redessinerListe() { const c = app.querySelector('[data-md-corps]'); if (c) { c.innerHTML = tableProduits(); c.scrollTop = 0; } }
function restaurerListe() {
  const c = app.querySelector('[data-md-corps]'); if (!c) return;
  c.scrollTop = MD.scroll;
  const r = MD.focus && c.querySelector(`tr[data-e="${CSS.escape(MD.focus)}"]`);
  if (r) { r.focus({ preventScroll: true }); const rr = r.getBoundingClientRect(), cr = c.getBoundingClientRect(); if (rr.top < cr.top + 48 || rr.bottom > cr.bottom) r.scrollIntoView({ block: 'nearest' }); }
}
export const rechercher = q => { MD.q = q; MD.n = 150; MD.scroll = 0; MD.focus = ''; };
function clicListe(e) {
  const t = e.target.closest('[data-md-tri]');
  if (t) { e.stopPropagation(); const k = t.dataset.mdTri; if (MD.tri === k) MD.sens = -MD.sens; else { MD.tri = k; MD.sens = COLONNES.find(c => c[0] === k)[3]; } redessinerListe(); return; }
  if (e.target.closest('[data-md-plus]')) { e.stopPropagation(); const c = app.querySelector('[data-md-corps]'), s = c.scrollTop; MD.n += 150; c.innerHTML = tableProduits(); c.scrollTop = s; return; }
  const r = e.target.closest('.md tr[data-e]');
  if (r) { MD.scroll = app.querySelector('[data-md-corps]').scrollTop; MD.focus = r.dataset.e; }
  const th = e.target.closest('.tab-triable th[data-col]');
  if (th) { e.stopPropagation(); trierTableau(th); }
}

// ---------- tableaux triables (Conseil d'achat, liste d'achat) ----------
/** En-têtes : <th data-col="i" data-type="num|txt">. Chaque cellule peut porter data-v (valeur de tri). */
const TRIS = {}; // tri choisi par tableau (data-tri-cle), gardé quand l'écran se redessine (synchronisation, ajout)
export function trierTableau(th, sensImpose = 0) {
  const tab = th.closest('table'), i = +th.dataset.col, num = th.dataset.type === 'num';
  const sens = sensImpose || (th.getAttribute('aria-sort') === 'ascending' ? -1 : 1);
  if (tab.dataset.triCle) TRIS[tab.dataset.triCle] = { i, sens };
  tab.querySelectorAll('th[data-col]').forEach(x => { x.setAttribute('aria-sort', 'none'); x.querySelector('.tab-fleche')?.remove(); });
  th.setAttribute('aria-sort', sens > 0 ? 'ascending' : 'descending');
  th.querySelector('button')?.insertAdjacentHTML('beforeend', `<span class="tab-fleche">${sens > 0 ? ' ▲' : ' ▼'}</span>`);
  const val = tr => { const td = tr.children[i]; const v = td?.dataset.v ?? td?.textContent.trim() ?? ''; return num ? parseFloat(v) || 0 : v; };
  const corps = tab.tBodies[0];
  [...corps.rows].sort((a, b) => { const x = val(a), y = val(b); return (num ? x - y : String(x).localeCompare(String(y), 'fr')) * sens; }).forEach(tr => corps.appendChild(tr));
}
/** Un en-tête triable. */
export const th = (i, texte, type = 'txt', cls = '') => `<th data-col="${i}" data-type="${type}" aria-sort="none"${cls ? ` class="${cls}"` : ''}><button class="tab-tri" type="button">${texte}</button></th>`;

// ---------- clavier (Mac) ----------
const saisie = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
function lignes() {
  const corps = app.querySelector('.md__liste-corps') && (document.activeElement?.closest('.md__liste') || document.activeElement?.id === 'md-rech') ? app.querySelector('.md__liste-corps') : null;
  const zone = corps || app.querySelector('.scr__corps');
  if (!zone) return [];
  return [...zone.querySelectorAll(corps ? 'tr[data-e]' : 'button.ligne, .ligne--tap, button.tb-ligne, button.cons-txt, tr[tabindex], [data-action="ouvrir-fiche"]')].filter(x => x.offsetParent);
}
function clavier(e) {
  if (!estGrand() || e.metaKey || e.ctrlKey || e.altKey) return;
  const a = document.activeElement;
  if (e.key === '/' && !saisie(a)) {
    const champ = app.querySelector('#md-rech, #etiq-q, #rech') || (racine.classList.contains('avec-nav') ? document.getElementById('nav-rech') : null);
    if (champ && !champ.disabled && champ.offsetParent) { e.preventDefault(); champ.focus(); champ.select?.(); }
    else if (!estLarge() && racine.classList.contains('avec-nav')) { e.preventDefault(); nav.querySelector('.nav-lat__rech').click(); }
    return;
  }
  if (e.key === 'Escape') {
    const vis = document.getElementById('visionneuse'); if (vis) { e.preventDefault(); vis.querySelector('[data-vz="fermer"]')?.click(); return; }
    const feuille = document.querySelector('.toast-zone .feuille-saisie'); if (feuille) { e.preventDefault(); const f = feuille.querySelector('[data-fermer]'); if (f) f.click(); else feuille.closest('.toast-zone').remove(); return; }
    const scan = document.querySelector('.scan-plein'); if (scan) { e.preventDefault(); scan.querySelector('.mode__fermer, [data-t="fermer"]')?.click(); return; }
    if (saisie(a)) { if (a.value) { a.value = ''; a.dispatchEvent(new Event('input', { bubbles: true })); } else a.blur(); return; }
    if (MD.actif && ecranActuel === 'fiche') { agir('mode', { mode: MD.mode }); return; }
    const fermer = app.querySelector('.mode__fermer'); if (fermer) fermer.click();
    return;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (saisie(a) && a.id !== 'md-rech' && a.id !== 'nav-rech') return;
    const L = a && a.id === 'nav-rech' ? [...app.querySelectorAll('.md tr[data-e]')] : lignes(); if (!L.length) return;
    e.preventDefault();
    const i = L.indexOf(a.closest ? a.closest('tr, button, .ligne--tap') : null);
    const n = i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    L[n].focus(); L[n].scrollIntoView({ block: 'nearest' });
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && a && !saisie(a) && a.tagName !== 'BUTTON' && a.tagName !== 'A' && a.matches('[data-action], tr[data-e]')) { e.preventDefault(); a.click(); }
}
