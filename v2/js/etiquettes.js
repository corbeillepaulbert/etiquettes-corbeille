// Écran Étiquettes épicerie (lot 2a). Le dessin des étiquettes et le PDF viennent de moteur/etiquettes.js (repris de la V1).
import { etat, lire, ecrire, trouver, joursVentes, sauverReglages } from './donnees.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { configurer, nameOf, modelOf, isTop, cleanName, chk, labelStd, labelTop, pagesGondole, buildPdf, fitName } from './moteur/etiquettes.js';
import { ouvrirScanner } from './moteur/scan.js';
import { noterInconnu } from './inconnus.js';
import { telecharger } from './livrer.js';
import { chargerRefaire, noterImpression, aRefaire, ignorer } from './refaire.js';
import { estInvite } from './drive.js';
import { nbNomsARevoir } from './noms.js';
import { quiNom } from './qui.js';
import { pastille } from './synchro.js';
import { estGrand } from './grand-ecran.js';
import { pagesEtiquettes, dessinerPastille, pageLegende, LETTRES } from './etiquettes-abc.js';
import { classeDe, pastilleABC, classementABC } from './abc.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const E = { codes: [], noms: {}, force: {}, historique: [], pdf: null, vue: 'planche', page: 0, idx: 0 };
let CACHE = { cle: '', pages: null };
const estFL = o => /FRUIT|LEG/i.test(o.dep || ''); // même règle que la V1 : les F&L ont leurs affiches
const imprimable = e => /^\d+$/.test(e) && (e.length === 13 || e.length === 8) && chk(e);

export async function chargerEtiquettes() {
  E.codes = await lire('etiqSelection', []);
  E.noms = await lire('etiqNoms', {});
  E.force = await lire('etiqForce', {});
  E.historique = await lire('etiqHistorique', []);
  await chargerRefaire(() => ({ noms: E.noms, force: E.force, lettre: lettreActive() ? classeDe : null }));
}
/** Lot 10 : noms imprimés (repris de la V1 : un nom vide revient au nom de caisse nettoyé). */
export const nomImprime = o => { ctx(); return nameOf(o); };
export const nomPerso = e => E.noms[e];
export const surPlanche = () => E.codes.slice();
export async function fixerNom(e, v) {
  const avant = E.noms[e], o = etat.produits[e];
  v = String(v || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (!v || (o && v === cleanName(o.lib))) delete E.noms[e]; else E.noms[e] = v;
  E.pdf = null; await sauver();
  return async () => { if (avant === undefined) delete E.noms[e]; else E.noms[e] = avant; await sauver(); };
}
async function sauver() {
  await ecrire('etiqSelection', E.codes); await ecrire('etiqNoms', E.noms);
  await ecrire('etiqForce', E.force); await ecrire('etiqHistorique', E.historique);
}
/** Ajoute des produits épicerie à la planche en cours (depuis une facture validée). Retourne ceux qui ont été ajoutés. */
export async function ajouterEtiquettes(codes) {
  const nouveaux = codes.filter(e => !E.codes.includes(e) && etat.produits[e] && !estFL(etat.produits[e]) && imprimable(e));
  if (nouveaux.length) { E.codes.push(...nouveaux); await sauver(); }
  return nouveaux;
}
/** Semaine 49 (classement A/B/C) : étiquette « Top vente » choisie pour ces produits, ajoutés à la planche. Renvoie l'annulation. */
export const estTopVente = o => { ctx(); return modelOf(o) === 'top'; };
export async function passerTop(codes) {
  const avantF = { ...E.force }, avantC = E.codes.slice();
  for (const e of codes) E.force[e] = 'top';
  E.pdf = null; await sauver(); await ajouterEtiquettes(codes);
  return async () => { E.force = avantF; E.codes = avantC; E.pdf = null; await sauver(); };
}
export async function retirerEtiquettes(codes) { E.codes = E.codes.filter(e => !codes.includes(e)); await sauver(); }
/** Réglage partagé « Lettre A/B/C/D sur les étiquettes » : coché par défaut. */
export const lettreActive = () => etat.reglages.lettreABC !== false;
/** Lettre à imprimer (null si l'option est décochée ou si le produit n'est pas classé sur ce téléphone). */
const lettreDe = () => lettreActive() ? (o => classeDe(o.e)) : null;
const fabriquer = l => pagesEtiquettes(l, '', lettreDe());
function ctx() { configurer({ noms: E.noms, force: E.force, seuil: etat.reglages.seuilTop || 365, jours: joursVentes() }); }
const liste = () => E.codes.map(e => etat.produits[e]).filter(Boolean);

/** Ajoute un produit à la planche. Renvoie {ok, txt} comme le scan de la V1. */
function ajouter(code) {
  const p = trouver(code);
  if (!p) { noterInconnu(code, 'etiquettes'); return { ok: false, txt: `${esc(code)} : code inconnu en caisse` }; }
  if (estFL(p)) return { ok: false, txt: `${esc(joli(p.lib))} : fruit ou légume, il a son affiche` };
  if (E.codes.includes(p.e)) return { ok: false, txt: `${esc(joli(p.lib))} : déjà sur la planche` };
  E.codes.push(p.e);
  return { ok: true, txt: `${esc(joli(p.lib))} · ${p.prix != null ? euros(p.prix) : 'prix à définir'}` };
}

function alertes(l) {
  ctx();
  const w = [];
  const np = l.filter(o => o.prix == null).length;
  if (np) w.push(`${np} produit${np > 1 ? 's' : ''} sans prix : « PRIX À DÉFINIR » sera imprimé.`);
  const bad = l.filter(o => !imprimable(o.e)).length;
  if (bad) w.push(`${bad} code${bad > 1 ? 's' : ''}-barres non imprimable${bad > 1 ? 's' : ''} (code interne ou invalide).`);
  const c = document.createElement('canvas').getContext('2d');
  const longs = l.filter(o => fitName(c, nameOf(o).toUpperCase(), 497, 138).s < 40).length;
  if (longs) w.push(`${longs} nom${longs > 1 ? 's' : ''} trop long${longs > 1 ? 's' : ''} : touche la ligne pour le raccourcir.`);
  return w;
}

async function polices() {
  try { await document.fonts.load('900 40px InterE'); await document.fonts.load('700 20px InterE'); } catch (e) { }
}

/** Balayage gauche / droite sur l'aperçu (seuil 40 px, geste surtout horizontal). */
function glisser(el, fn) {
  let x0 = null, y0 = 0;
  el.addEventListener('touchstart', e => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  el.addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1); });
}

/** Dessine une étiquette à l'écran avec exactement les fonctions de l'impression. */
async function apercu(canvas, o) {
  await polices(); ctx();
  const k = 2; canvas.width = 529 * k; canvas.height = 280 * k;
  const x = canvas.getContext('2d'); x.scale(k, k);
  const m = modelOf(o); (m === 'top' ? labelTop : labelStd)(x, o);
  if (lettreActive()) dessinerPastille(x, classeDe(o.e), m);
}

/** La planche A4 de l'écran est dessinée par la fonction même qui fabrique le PDF : pagesGondole (V1) si la lettre est décochée,
 *  sinon pagesEtiquettes (mêmes pages, pastilles A/B/C/D par-dessus, etiquettes-abc.js). */
async function planche(canvas, l) {
  await polices(); ctx();
  const cle = JSON.stringify([E.codes, E.noms, E.force, lettreActive() ? l.map(o => classeDe(o.e)) : 0]);
  if (CACHE.cle !== cle) { CACHE = { cle, pages: await fabriquer(l) }; }
  const pg = CACHE.pages[Math.min(E.page, CACHE.pages.length - 1)]; if (!pg || !canvas.isConnected) return;
  canvas.width = 1050; canvas.height = Math.round(1050 * pg.h / pg.w);
  canvas.getContext('2d').drawImage(pg.c, 0, 0, canvas.width, canvas.height);
}

export function ecranEtiquettes(nav, message = '') {
  ctx();
  const l = liste();
  const pages = Math.ceil(l.length / 24);
  const w = alertes(l);
  const ligne = (o, i) => `<div class="ligne ligne--tap" data-action="etiq-modifier" data-i="${i}">
      <div class="ligne__txt"><div class="ligne__titre">${lettreActive() ? pastilleABC(o.e) + ' ' : ''}${esc(nameOf(o))}</div>
      <div class="ligne__detail">${o.prix != null ? euros(o.prix) : '<span style="color:var(--alerte)">Prix à définir</span>'}${modelOf(o) === 'top' ? ' · Top vente' : ''}${E.force[o.e] ? ' (choisi)' : ''}</div></div>
      ${icone('chevron', 'cb-ico cb-ico--24')}</div>`;
  const histo = E.historique.slice(0, 5).map((h, i) => `<div class="ligne"><div class="ligne__txt"><div class="ligne__titre">${h.n} étiquette${h.n > 1 ? 's' : ''}</div>
      <div class="ligne__detail">${new Date(h.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} à ${new Date(h.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${h.par ? ` · ${esc(h.par)}` : ''}</div></div>
      <button class="btn btn--secondaire" data-action="etiq-reprendre" data-i="${i}">Reprendre</button></div>`).join('');
  nav.afficher(`<div class="scr cb">${barreMode('magasin', 'Étiquettes', true)}
  <div class="scr__corps">
    <div class="accueil__haut"><h1 class="titre-1">Étiquettes</h1>${l.length ? `<span class="note">${l.length} · ${pages} planche${pages > 1 ? 's' : ''}</span>` : ''}</div>${pastille()}
    ${message ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>${message}</span></div>` : ''}
    ${carteRefaire()}
    ${!estInvite() && Object.keys(etat.produits).length ? (n => n ? `<button class="ligne" data-action="noms" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('etiquette')}</div><div class="ligne__txt"><div class="ligne__titre">Noms à revoir (${n})</div><div class="ligne__detail">Trop longs ou abrégés</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>` : '')(nbNomsARevoir()) : ''}
    ${E.pdf ? `<div class="carte" style="display:grid;gap:12px;box-shadow:inset 0 0 0 2px var(--corbeille)"><div class="titre-2">${E.pdf.legende ? 'Feuille « Où placer le produit » prête' : 'PDF prêt'}</div>
        <div class="note">${esc(E.pdf.nom)} · ${E.pdf.pages} page${E.pdf.pages > 1 ? 's' : ''} A4. Impression à 100 %, sans ajuster à la page.</div>
        ${E.pdf.legende ? '<button class="btn btn--discret" data-action="etiq-pdf-fermer">Fermer</button>' : ''}
        <div class="btns-pdf">${typeof navigator.share === 'function' ? `<button class="btn btn--principal" data-action="etiq-partager">${icone('imprimer')}Partager</button>` : ''}
          <button class="btn ${typeof navigator.share === 'function' ? 'btn--secondaire' : 'btn--principal'}" data-action="etiq-enregistrer">${icone('import')}Enregistrer le PDF</button></div></div>` : ''}
    ${l.length ? (E.vue === 'etiquette'
      ? `<div class="etiq-defile"><canvas class="apercu-etiq" data-apercu aria-label="Aperçu de l'étiquette"></canvas>
        <div class="etiq-nav"><button class="btn btn--secondaire" data-action="etiq-idx" data-d="-1" aria-label="Étiquette précédente" ${E.idx <= 0 ? 'disabled' : ''}>‹</button>
        <span class="note">${Math.min(E.idx + 1, l.length)} / ${l.length} · glisse pour passer à la suivante</span>
        <button class="btn btn--secondaire" data-action="etiq-idx" data-d="1" aria-label="Étiquette suivante" ${E.idx >= l.length - 1 ? 'disabled' : ''}>›</button></div></div>
      <button class="btn btn--secondaire" data-action="etiq-vue" data-v="planche">Voir la planche</button>`
      : `<div class="planche-vue"><canvas class="apercu-etiq apercu-planche" data-planche aria-label="Aperçu de la planche A4, 24 étiquettes"></canvas>
        ${pages > 1 ? `<div class="duo"><button class="btn btn--secondaire" data-action="etiq-page" data-d="-1" ${E.page <= 0 ? 'disabled' : ''}>Planche précédente</button><button class="btn btn--secondaire" data-action="etiq-page" data-d="1" ${E.page >= pages - 1 ? 'disabled' : ''}>Planche suivante</button></div>` : ''}
        <div class="note" data-planche-txt>Planche ${Math.min(E.page + 1, pages)} sur ${pages} · A4, 24 étiquettes</div></div>
      <button class="btn btn--secondaire" data-action="etiq-vue" data-v="etiquette">Voir l'étiquette</button>`) + `
      ${w.map(x => `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>${x}</span></div>`).join('')}
      <div class="accueil__haut"><h2 class="titre-3">Sur la planche</h2><button class="btn btn--discret" data-action="etiq-vider">Tout retirer</button></div>
      ${l.map(ligne).join('')}`
      : `<div class="carte"><div class="titre-2">La planche est vide.</div><div class="note" style="margin-top:8px">Scanne les produits à étiqueter, ou cherche-les par leur nom.</div></div>`}
    <div><label class="fort" for="etiq-q">Ajouter par le nom</label>
      <input class="champ" id="etiq-q" placeholder="ex. pois chiches" autocomplete="off" style="font-size:18px;margin-top:8px"></div>
    <div class="recherche-res" data-res></div>
    ${carteLettre()}
    ${histo ? `<h2 class="titre-3" style="margin-top:8px">Dernières planches</h2>${histo}` : ''}
  </div>
  <div class="scr__bas">
    ${l.length && estGrand() ? `<button class="btn btn--principal" data-action="etiq-imprimer">${icone('imprimer')}Imprimer (${l.length})</button><button class="btn btn--secondaire" data-action="etiq-pdf">${icone('import', 'cb-ico cb-ico--24')}Créer le PDF</button>` : ''}
    ${l.length && !estGrand() ? `<button class="btn btn--principal" data-action="etiq-pdf">${icone('imprimer')}Créer le PDF (${l.length})</button>` : ''}
    <button class="btn ${l.length ? 'btn--secondaire' : 'btn--principal'}" data-action="etiq-scanner">${icone('scan', l.length ? 'cb-ico cb-ico--24' : 'cb-ico')}Scanner pour étiqueter</button>
  </div></div>`, 'etiquettes');
  E.idx = Math.max(0, Math.min(E.idx, l.length - 1));
  const cv = document.querySelector('[data-apercu]'); if (cv && l[E.idx]) { apercu(cv, l[E.idx]); glisser(cv, d => { const n = E.idx + d; if (n >= 0 && n < l.length) { E.idx = n; ecranEtiquettes(nav); } }); }
  const cp = document.querySelector('[data-planche]'); if (cp) planche(cp, l);
  const q = document.getElementById('etiq-q');
  q.oninput = () => {
    const t = q.value.trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const res = document.querySelector('[data-res]');
    if (t.length < 2) { res.innerHTML = ''; return; }
    const sel = new Set(E.codes);
    const hits = Object.values(etat.produits).filter(o => !sel.has(o.e) && !estFL(o) && (String(o.lib).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(t) || o.e.includes(t)))
      .sort((a, b) => (b.q || 0) - (a.q || 0)).slice(0, 8);
    res.innerHTML = hits.length ? hits.map(o => `<button class="ligne" data-action="etiq-ajouter" data-e="${esc(o.e)}" style="text-align:left;border:0;font:inherit;width:100%">
        <div class="ligne__txt"><div class="ligne__titre">${esc(joli(o.lib))}</div><div class="ligne__detail">${o.prix != null ? euros(o.prix) : 'sans prix'}</div></div>${icone('nouveau', 'cb-ico cb-ico--24')}</button>`).join('')
      : '<div class="note">Aucun produit trouvé (les fruits et légumes ont leurs affiches).</div>';
  };
}

// ---------- lettre A/B/C/D (30/11/2026) ----------
function carteLettre() {
  if (estInvite()) return '';
  const on = lettreActive(), abc = classementABC();
  const lien = (action, ico, titre, detail) => `<button class="ligne" data-action="${action}" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone(ico)}</div><div class="ligne__txt"><div class="ligne__titre">${titre}</div><div class="ligne__detail">${detail}</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
  return `<div class="etiq-lettre" style="display:grid;gap:var(--espace-3)"><div class="carte" style="display:grid;gap:var(--espace-2)">
    <label class="msg-case"><input type="checkbox" data-action="etiq-lettre" ${on ? 'checked' : ''}>Lettre A/B/C/D sur les étiquettes</label>
    <div class="note">${on ? (abc ? 'La lettre dit où placer le produit : A en face des yeux, B tout en haut, C tout en bas, D à sortir du rayon.' : 'Le classement n’est pas encore calculé sur ce téléphone : aucune lettre ne sera imprimée.') : 'Décochée : les étiquettes sont exactement celles d’avant, sans lettre.'}</div></div>
    ${on && Object.keys(etat.produits).length ? lien('etiq-rayon', 'etiquette', 'Réimprimer tout un rayon', 'Trié par lettre : A, B, C, D') : ''}
    ${lien('etiq-legende', 'imprimer', 'Feuille « Où placer le produit »', 'A4 à afficher en réserve')}
  </div>`;
}

/** Rayons et familles du catalogue (épicerie étiquetable seulement). */
function groupesRayon() {
  const G = new Map();
  for (const o of Object.values(etat.produits)) {
    if (estFL(o) || !imprimable(o.e) || o.neuf) continue;
    for (const [t, v] of [['ray', o.ray], ['fam', o.fam]]) {
      const k = String(v || '').trim(); if (!k || /cr[eé]ation/i.test(k)) continue;
      const id = `${t}:${k}`; if (!G.has(id)) G.set(id, { id, t, nom: k, codes: [] }); G.get(id).codes.push(o.e);
    }
  }
  return [...G.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
/** Les produits d'un rayon groupés A, B, C, D, puis sans lettre ; à classe égale, par nom imprimé. */
export function trierRayon(codes) {
  ctx();
  const rang = e => { const c = classeDe(e); return c ? LETTRES.indexOf(c) : 4; };
  return codes.map(e => etat.produits[e]).filter(Boolean)
    .map(o => [o, rang(o.e), nameOf(o)]).sort((a, b) => a[1] - b[1] || a[2].localeCompare(b[2], 'fr')).map(x => x[0].e);
}
const compteLettres = codes => { const n = { A: 0, B: 0, C: 0, D: 0, sans: 0 }; for (const e of codes) n[classeDe(e) || 'sans']++; return n; };
let RAYON = null;
export function ecranRayon(nav) {
  const G = groupesRayon(), g = RAYON && G.find(x => x.id === RAYON);
  const bloc = (titre, L) => L.length ? `<h2 class="titre-3">${titre}</h2>${L.map(x => `<button class="ligne" data-action="etiq-rayon-choisir" data-k="${esc(x.id)}" style="border:0;font:inherit;text-align:left;width:100%">
      <div class="ligne__txt"><div class="ligne__titre">${esc(joli(x.nom))}</div><div class="ligne__detail">${x.codes.length} produit${x.codes.length > 1 ? 's' : ''}</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`).join('')}` : '';
  let corps;
  if (!g) {
    corps = `<div class="note">Choisis le rayon ou la famille du catalogue StorePOS. Les fruits et légumes ont leurs affiches.</div>
      ${!classementABC() ? '<div class="bandeau bandeau--alerte">' + icone('info', 'cb-ico cb-ico--24') + '<span>Le classement n’est pas encore calculé sur ce téléphone : les étiquettes sortiront sans lettre.</span></div>' : ''}
      ${bloc('Rayons', G.filter(x => x.t === 'ray'))}${bloc('Familles', G.filter(x => x.t === 'fam'))}
      ${G.length ? '' : '<div class="carte"><div class="note">Aucun rayon ni famille dans le catalogue : charge l’export produits.</div></div>'}`;
  } else {
    const n = compteLettres(g.codes), tot = g.codes.length, pl = Math.ceil(tot / 24);
    corps = `<div class="titre-2">${esc(joli(g.nom))}</div>
      <div class="carte abc-legende">${LETTRES.map(k => `<div class="abc-leg"><span class="abc abc--${k}">${k}</span><div><b>${n[k]} produit${n[k] > 1 ? 's' : ''}</b></div></div>`).join('')}
        <div class="abc-leg"><span class="abc abc--C">–</span><div><b>${n.sans} sans lettre</b><div class="note">Nouveaux ou pas encore classés : rien n’est imprimé.</div></div></div></div>
      <div class="note">${tot} étiquette${tot > 1 ? 's' : ''}, ${pl} planche${pl > 1 ? 's' : ''} A4, dans l’ordre A, B, C, D puis sans lettre. Les noms modifiés et les « Top vente » choisis sont gardés.</div>
      ${E.codes.length ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>La planche en cours (${E.codes.length}) sera remplacée. Tu pourras annuler pendant 6 secondes.</span></div>` : ''}`;
  }
  nav.afficher(`<div class="scr cb">${barreMode('magasin', 'Étiquettes', true)}
  <div class="scr__corps"><h1 class="titre-1">Réimprimer un rayon</h1>${corps}</div>
  <div class="scr__bas">${g ? `<button class="btn btn--principal" data-action="etiq-rayon-preparer">${icone('etiquette')}Préparer la planche (${g.codes.length})</button><button class="btn btn--secondaire" data-action="etiq-rayon">Choisir un autre rayon</button>` : ''}
    <button class="btn ${g ? 'btn--discret' : 'btn--principal'}" data-action="etiquettes">Retour à la planche</button></div></div>`, 'etiq-rayon');
}
async function preparerRayon(nav) {
  const g = groupesRayon().find(x => x.id === RAYON); if (!g) return ecranRayon(nav);
  const avant = E.codes.slice();
  E.codes = trierRayon(g.codes); E.page = 0; E.pdf = null; await sauver(); RAYON = null;
  ecranEtiquettes(nav);
  nav.toast(`${E.codes.length} étiquettes de « ${joli(g.nom)} » sur la planche, triées par lettre`, async () => { E.codes = avant; E.pdf = null; await sauver(); ecranEtiquettes(nav); });
}
async function basculerLettre(nav, b) {
  const avant = lettreActive(); // toujours une valeur écrite (true / false) : le réglage partagé n'est jamais « effacé »
  const set = async v => { etat.reglages.lettreABC = !!v; E.pdf = null; CACHE.cle = ''; await sauverReglages(); nav.sync && nav.sync(); };
  await set(!!b.checked); ecranEtiquettes(nav);
  nav.toast(b.checked ? 'Lettre A/B/C/D sur les étiquettes' : 'Étiquettes sans lettre, comme avant', async () => { await set(avant); ecranEtiquettes(nav); });
}
async function creerLegende(nav, b) {
  b.disabled = true; b.textContent = 'Fabrication de la feuille…';
  await polices();
  try {
    const blob = await buildPdf([pageLegende()]);
    E.pdf = { nom: 'OU-PLACER-LE-PRODUIT-A-B-C-D.pdf', pages: 1, blob, legende: true };
    ecranEtiquettes(nav); document.getElementById('app').scrollTop = 0;
  } catch (x) { ecranEtiquettes(nav, `La feuille n'a pas pu être fabriquée : ${esc(x.message)}`); }
}

// ---------- lot 9 : étiquettes à refaire ----------
function carteRefaire() {
  if (estInvite()) return '';
  const R = aRefaire(); if (!R.length) return '';
  const hors = R.filter(x => !E.codes.includes(x.e)).length;
  return `<div class="carte" style="display:grid;gap:12px;box-shadow:inset 0 0 0 2px var(--abricot)">
    <div class="titre-2">${R.length} étiquette${R.length > 1 ? 's' : ''} à refaire</div>
    <div class="note">Le rayon ne dit plus la même chose que la caisse : prix changé, nouvelle fiche, Top vente ou lettre A/B/C/D.</div>
    ${hors ? `<button class="btn btn--principal" data-action="etiq-refaire-tout">${icone('nouveau', 'cb-ico cb-ico--24')}Mettre ${hors > 1 ? `les ${hors}` : 'la'} sur la planche</button>` : '<div class="note fort">Elles sont toutes sur la planche.</div>'}
    <button class="btn btn--secondaire" data-action="etiq-refaire-voir">Voir pourquoi</button></div>`;
}
export function ecranRefaire(nav) {
  const R = aRefaire();
  nav.afficher(`<div class="scr cb">${barreMode('magasin', 'Étiquettes', true)}
  <div class="scr__corps">
    <h1 class="titre-1">À refaire</h1>
    ${R.length ? R.map(x => `<div class="ligne"><div class="ligne__txt"><div class="ligne__titre">${esc(nameOf(x.o))}</div><div class="ligne__detail">${esc(x.why)}</div></div>
      ${E.codes.includes(x.e) ? '<span class="note">sur la planche</span>' : `<button class="btn btn--secondaire" data-action="etiq-refaire-ajouter" data-e="${esc(x.e)}">Ajouter</button>`}
      <button class="btn btn--discret" data-action="etiq-refaire-ignorer" data-e="${esc(x.e)}">Ignorer</button></div>`).join('')
      : '<div class="carte"><div class="titre-2">Toutes les étiquettes sont à jour.</div></div>'}
    <div class="note">La liste se met à jour à chaque export produits. Une étiquette sort de la liste dès que son PDF est fabriqué.</div>
  </div>
  <div class="scr__bas"><button class="btn btn--principal" data-action="etiquettes">Retour à la planche</button></div></div>`, 'etiq-refaire');
}

function feuilleModifier(nav, i) {
  ctx();
  const o = liste()[i]; if (!o) return;
  const m = E.force[o.e] || '';
  const d = document.createElement('div');
  d.className = 'toast-zone cb'; d.style.cssText = 'top:auto;bottom:0;left:0;right:0';
  d.innerHTML = `<div class="feuille-saisie" style="position:relative">
    <div class="titre-3">Nom imprimé</div>
    <input class="champ" data-nom value="${esc(nameOf(o))}" style="text-transform:uppercase;font-size:20px">
    <div class="note">Nom en caisse : ${esc(o.lib)}</div>
    <div class="titre-3">Modèle</div>
    <div class="duo" style="grid-template-columns:1fr 1fr 1fr">${[['', 'Auto'], ['std', 'Standard'], ['top', 'Top vente']].map(([v, t]) => `<button class="btn ${m === v ? 'btn--achat' : 'btn--secondaire'}" data-modele="${v}" style="padding:0 8px;font-size:17px">${t}</button>`).join('')}</div>
    <button class="btn btn--principal" data-ok>Enregistrer</button>
    <div class="duo"><button class="btn btn--danger" data-retirer>Retirer</button><button class="btn btn--secondaire" data-fermer>Fermer</button></div></div>`;
  document.body.appendChild(d);
  let modele = m;
  d.querySelectorAll('[data-modele]').forEach(b => b.onclick = () => { modele = b.dataset.modele; d.querySelectorAll('[data-modele]').forEach(x => x.className = `btn ${x.dataset.modele === modele ? 'btn--achat' : 'btn--secondaire'}`); });
  d.querySelector('[data-fermer]').onclick = () => d.remove();
  d.querySelector('[data-ok]').onclick = async () => {
    const v = d.querySelector('[data-nom]').value.toUpperCase().trim();
    if (!v || v === cleanName(o.lib)) delete E.noms[o.e]; else E.noms[o.e] = v; // même règle que la V1
    if (modele) E.force[o.e] = modele; else delete E.force[o.e];
    E.pdf = null; await sauver(); d.remove(); ecranEtiquettes(nav);
  };
  d.querySelector('[data-retirer]').onclick = async () => {
    const avant = E.codes.slice(); E.codes = E.codes.filter(x => x !== o.e); E.pdf = null;
    await sauver(); d.remove(); ecranEtiquettes(nav);
    nav.toast(`${nameOf(o)} retiré`, async () => { E.codes = avant; await sauver(); ecranEtiquettes(nav); });
  };
}

async function creerPdf(nav, bouton) {
  const l = liste(); if (!l.length) return;
  bouton.disabled = true; bouton.textContent = 'Fabrication du PDF…';
  await polices(); ctx();
  try {
    const pages = await fabriquer(l);
    const blob = await buildPdf(pages);
    const d = new Date(), z = n => String(n).padStart(2, '0');
    const nom = `ETIQUETTES-EPICERIE-${String(d.getFullYear()).slice(2)}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.pdf`;
    E.pdf = { nom, pages: Math.ceil(l.length / 24), blob };
    E.historique.unshift({ date: d.toISOString(), n: l.length, codes: l.map(o => o.e), par: quiNom() });
    E.historique = E.historique.slice(0, 20);
    await sauver(); await noterImpression(l);
    ecranEtiquettes(nav);
  } catch (x) { ecranEtiquettes(nav, `Le PDF n'a pas pu être fabriqué : ${esc(x.message)}`); }
}

/** Grand écran (Mac, iPad) : impression par la fenêtre du navigateur. Les pages sont les mêmes images que le PDF
 *  (pagesGondole, identiques à la V1 ; avec la lettre : seuls les pixels des pastilles diffèrent), posées à 210 × 297 mm sur une page A4 sans marge (@page margin 0) : rien n'est ajouté ni
 *  mis à l'échelle. Dans la fenêtre d'impression : « Taille réelle » / échelle 100 %, sans en-têtes ni pieds de page. */
export async function imprimerPlanche(nav) {
  const l = liste(); if (!l.length) return;
  await polices(); ctx();
  const pages = await fabriquer(l);
  document.getElementById('impression')?.remove(); document.getElementById('impression-page')?.remove();
  const zone = document.createElement('div'); zone.id = 'impression'; zone.className = 'impression'; zone.setAttribute('aria-hidden', 'true');
  for (const p of pages) {
    const f = document.createElement('div'); f.className = 'impression__feuille';
    const im = new Image(); im.className = 'impression__page'; im.alt = ''; im.src = p.c.toDataURL('image/png');
    f.appendChild(im); zone.appendChild(f);
    try { await im.decode(); } catch (x) { }
  }
  const st = document.createElement('style'); st.id = 'impression-page'; st.textContent = '@page{size:A4 portrait;margin:0}';
  document.head.appendChild(st); document.body.appendChild(zone); document.documentElement.classList.add('impression-en-cours');
  const d = new Date();
  E.historique.unshift({ date: d.toISOString(), n: l.length, codes: l.map(o => o.e), par: quiNom() });
  E.historique = E.historique.slice(0, 20);
  await sauver(); await noterImpression(l);
  const finir = () => { zone.remove(); st.remove(); document.documentElement.classList.remove('impression-en-cours'); window.removeEventListener('afterprint', finir); };
  window.addEventListener('afterprint', finir);
  window.print();
  ecranEtiquettes(nav, 'Planche envoyée à l\'impression. Dans la fenêtre d\'impression : papier A4, échelle 100 % (« Taille réelle »), sans en-têtes ni pieds de page.');
}

const fichierPdf = () => new File([E.pdf.blob], E.pdf.nom, { type: 'application/pdf' });
/** « Partager » : feuille de partage du système (navigator.share). Rien d'autre : si elle échoue, on le dit et « Enregistrer le PDF » reste là. */
async function partager(nav) {
  if (!E.pdf) return;
  const f = fichierPdf();
  try {
    if (navigator.canShare && !navigator.canShare({ files: [f] })) throw new Error('partage de fichier non pris en charge ici');
    await navigator.share({ files: [f], title: E.pdf.nom });
  } catch (x) {
    if (x && x.name === 'AbortError') return;
    console.error('[V2/PDF] partage impossible :', x && x.message);
    nav.toast('Le partage n\'a pas marché : touche « Enregistrer le PDF ».');
  }
}
/** « Enregistrer le PDF » : téléchargement direct, sans navigator.share, sur toutes les plateformes. */
function enregistrer(nav) {
  if (!E.pdf) return;
  const f = fichierPdf();
  console.log(`[V2/PDF] enregistrement : ${f.name}, ${f.size} octets, ${f.type}`);
  if (!f.size) { nav.toast('Le PDF est vide : recrée-le.'); return; }
  telecharger(f);
}

/** Actions de l'écran ; renvoie true si l'action a été prise en charge. */
export async function actionEtiquettes(a, b, nav) {
  if (a === 'etiquettes') { ecranEtiquettes(nav); return true; }
  if (a === 'etiq-scanner') {
    if (!Object.keys(etat.produits).length) { nav.donnees('Charge d’abord les produits : c’est ce que le scan va lire.'); return true; }
    ouvrirScanner({
      mode: 'magasin', continu: true, titre: 'Scanne les produits à étiqueter',
      onCode: c => { const r = ajouter(c); if (r.ok) { E.pdf = null; sauver(); } return r; },
      onFermer: () => ecranEtiquettes(nav)
    });
    return true;
  }
  if (a === 'etiq-ajouter') { const r = ajouter(b.dataset.e); E.pdf = null; await sauver(); ecranEtiquettes(nav); nav.toast(r.ok ? 'Ajouté à la planche' : r.txt.replace(/<[^>]+>/g, '')); return true; }
  if (a === 'etiq-refaire-tout' || a === 'etiq-refaire-ajouter') {
    if (estInvite()) return true;
    const avant = E.codes.slice();
    const codes = a === 'etiq-refaire-tout' ? aRefaire().map(x => x.e) : [b.dataset.e];
    const n = codes.filter(e => !E.codes.includes(e)); E.codes.push(...n); E.pdf = null; await sauver();
    if (a === 'etiq-refaire-tout') ecranEtiquettes(nav); else ecranRefaire(nav);
    nav.toast(`${n.length} étiquette${n.length > 1 ? 's' : ''} ajoutée${n.length > 1 ? 's' : ''} à la planche`, async () => { E.codes = avant; await sauver(); ecranEtiquettes(nav); });
    return true;
  }
  if (a === 'etiq-refaire-voir') { if (!estInvite()) ecranRefaire(nav); return true; }
  if (a === 'etiq-refaire-ignorer') {
    if (estInvite()) return true;
    const x = aRefaire().find(y => y.e === b.dataset.e); if (!x) return true;
    const defaire = await ignorer(x.e, x.why); ecranRefaire(nav);
    nav.toast(`${nameOf(x.o)} : ignorée`, async () => { await defaire(); ecranRefaire(nav); });
    return true;
  }
  if (a === 'etiq-vue') { E.vue = b.dataset.v; ecranEtiquettes(nav); return true; }
  if (a === 'etiq-idx') { E.idx += +b.dataset.d; ecranEtiquettes(nav); return true; }
  if (a === 'etiq-page') { E.page = Math.max(0, E.page + +b.dataset.d); ecranEtiquettes(nav); return true; }
  if (a === 'etiq-modifier') { if (E.vue === 'etiquette') E.idx = +b.dataset.i; feuilleModifier(nav, +b.dataset.i); return true; }
  if (a === 'etiq-vider') {
    const avant = E.codes.slice(); E.codes = []; E.pdf = null; await sauver(); ecranEtiquettes(nav);
    nav.toast('Planche vidée', async () => { E.codes = avant; await sauver(); ecranEtiquettes(nav); });
    return true;
  }
  if (a === 'etiq-pdf') { await creerPdf(nav, b); return true; }
  if (a === 'etiq-lettre') { if (!estInvite()) await basculerLettre(nav, b); return true; }
  if (a === 'etiq-rayon') { if (!estInvite()) { RAYON = null; ecranRayon(nav); } return true; }
  if (a === 'etiq-rayon-choisir') { RAYON = b.dataset.k; ecranRayon(nav); document.getElementById('app').scrollTop = 0; return true; }
  if (a === 'etiq-rayon-preparer') { if (!estInvite()) await preparerRayon(nav); return true; }
  if (a === 'etiq-legende') { await creerLegende(nav, b); return true; }
  if (a === 'etiq-pdf-fermer') { E.pdf = null; ecranEtiquettes(nav); return true; }
  if (a === 'etiq-imprimer') { await imprimerPlanche(nav); return true; }
  if (a === 'etiq-partager') { await partager(nav); return true; }
  if (a === 'etiq-enregistrer') { enregistrer(nav); return true; }
  if (a === 'etiq-reprendre') {
    const h = E.historique[+b.dataset.i]; if (!h) return true;
    const avant = E.codes.slice();
    E.codes = h.codes.filter(e => etat.produits[e]); E.pdf = null; await sauver(); ecranEtiquettes(nav);
    nav.toast(`${E.codes.length} étiquettes reprises`, async () => { E.codes = avant; await sauver(); ecranEtiquettes(nav); });
    return true;
  }
  return false;
}
