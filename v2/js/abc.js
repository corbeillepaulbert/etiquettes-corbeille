// Classement A/B/C/D (semaine 49, partie 6). Calculé une fois par jour à la synchronisation (gérant, en ligne) à partir des
// ventes jour par jour des 90 derniers jours et des mêmes 90 jours il y a un an (action ventesJours), puis gardé sur l'appareil
// (lisible hors ligne). Les calculs sont dans abc-calcul.js.
// Usages : ruptures probables du rapport du matin (A d'abord), étiquette « Top vente » proposée pour les A, priorité de recomptage
// à l'inventaire, filtre du Conseil d'achat.
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes, caJoursNF } from './ventes.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { categorie } from './conseil.js';
import { indexCourant } from './suivi.js';
import { etiquetable } from './refaire.js';
import { passerTop, estTopVente } from './etiquettes.js';
import * as C from './abc-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const iso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

let ABC = null, ERREUR = '';
export async function chargerABC() { ABC = await lire('classementABC', null); }
export const classementABC = () => ABC;
/** Classe d'un produit (« A », « B », « C », « D ») ou null. */
export const classeDe = e => (ABC && ABC.classes[e] ? ABC.classes[e].c : null);
export const raisonDe = e => (ABC && ABC.classes[e] ? ABC.classes[e].raison : '');
/** Petite pastille « A » à mettre devant un nom. */
export const pastilleABC = e => { const c = classeDe(e); return c ? `<span class="abc abc--${c}" title="${esc(C.CLASSES[c].nom)}">${c}</span>` : ''; };
/** Tri d'une liste d'objets { e } : A d'abord, puis B, C, D, puis sans classe ; l'ordre d'origine est gardé à classe égale. */
export function trierParClasse(L, cle = x => x.e) {
  const rang = x => { const c = classeDe(cle(x)); return c ? C.ORDRE[c] : 4; };
  return L.map((x, i) => [x, i]).sort((a, b) => rang(a[0]) - rang(b[0]) || a[1] - b[1]).map(([x]) => x);
}

/** Calcul du jour (gérant, en ligne) : une fois par dernier jour complet, ou de nouveau si le catalogue a changé de taille. */
export async function majABC({ forcer = false } = {}) {
  const info = infoVentes();
  if (!estAdmin() || !navigator.onLine || !info || !info.au) return false;
  const au = info.au.replace(/-/g, ''), nP = Object.keys(etat.produits).length;
  if (!forcer && ABC && ABC.au === au && ABC.nProduits === nP) return false;
  if (!nP) return false;
  ERREUR = '';
  try {
    const du = C.JOURS_ABC - 1;
    const r = await appel('ventesJours', { du: iso(dec(au, -du)), au: iso(au) });
    if (!r || !r.ok || (r.enAttente || []).length) { ERREUR = r && r.ok ? 'Les tickets de ces mois sont encore en préparation dans le Drive.' : 'Le script doit être en version 9 ou plus (Réglages → Tester la connexion).'; return false; }
    let joursN1 = null;
    try { const r1 = await appel('ventesJours', { du: iso(dec(au, -du - 364)), au: iso(dec(au, -364)) }); if (r1 && r1.ok && !(r1.enAttente || []).length) joursN1 = r1.jours; } catch (x) { }
    const res = C.classer({ jours: r.jours, joursN1, caJours: caJoursNF(), au, produits: etat.produits, index: indexCourant(), categorie });
    ABC = { ...res, nProduits: nP, calcule: Date.now(), avecN1: !!joursN1 };
    await ecrire('classementABC', ABC);
    console.info(`[V2/ABC] ${au} · A ${res.compte.A}, B ${res.compte.B}, C ${res.compte.C}, D ${res.compte.D}`);
    return true;
  } catch (x) { ERREUR = `Drive : ${x.message}`; return false; }
}
const dec = (d, n) => { const t = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)) + n * 864e5, x = new Date(t); return `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}${String(x.getUTCDate()).padStart(2, '0')}`; };

// ---------- l'écran ----------
let FILTRE = 'A', VOIR = 40;
/** A pas encore imprimés en « Top vente » (épicerie seulement : les fruits et légumes ont leurs affiches). */
const aPasserTop = () => !ABC ? [] : Object.entries(ABC.classes).filter(([e, x]) => x.c === 'A' && etat.produits[e] && etiquetable(etat.produits[e]) && etat.produits[e].prix != null && !estTopVente(etat.produits[e])).map(([e]) => e);

function ligne(x) {
  const o = etat.produits[x.e]; if (!o) return '';
  return `<div class="carte suivi-ligne"><button class="suivi-titre" data-action="ouvrir-fiche" data-e="${esc(x.e)}">${pastilleABC(x.e)} ${esc(joli(o.lib))}</button>
    <div class="ligne__detail">${esc(x.raison)}</div></div>`;
}
export function ecranABC(nav) {
  if (!ABC) {
    nav.afficher(`<div class="scr cb" data-ecran="abc">${barreMode('magasin', 'Classement', true)}<div class="scr__corps">
      <h1 class="titre-1">Classement A, B, C, D</h1>
      <div class="carte"><div class="titre-2">Pas encore de classement.</div><div class="note" style="margin-top:8px">${esc(ERREUR || 'Il se calcule tout seul chaque jour avec les ventes des tickets de caisse (appareil du gérant, avec le réseau).')}</div></div>
    </div><div class="scr__bas">${navigator.onLine && estAdmin() ? '<button class="btn btn--principal" data-action="abc-calculer">Calculer maintenant</button>' : ''}<button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour</button></div></div>`, 'abc');
    return;
  }
  const T = C.trier(ABC.classes), L = T.filter(x => x.c === FILTRE), top = aPasserTop();
  nav.afficher(`<div class="scr cb" data-ecran="abc">${barreMode('magasin', 'Classement', true)}<div class="scr__corps">
    <h1 class="titre-1">Classement A, B, C, D</h1>
    <div class="note" style="margin-top:-12px">Tickets des 90 derniers jours, à jour au ${fr(ABC.au)} (${ABC.jo} jours d'ouverture).</div>
    <div class="carte abc-legende">${Object.entries(C.CLASSES).map(([k, c]) => `<div class="abc-leg"><span class="abc abc--${k}">${k}</span><div><b>${c.nom} (${ABC.compte[k]})</b><div class="note">${c.texte}</div></div></div>`).join('')}</div>
    <div class="note">Le classement combine le chiffre d'affaires, la régularité (jours de vente sur ${ABC.jo}), la marge quand le prix d'achat du catalogue existe, et la tendance${ABC.avecN1 ? ' sur un an (mêmes 90 jours l\'an dernier)' : ''}. ${ABC.sansMarge ? `${ABC.sansMarge} produits vendus n'ont pas de prix d'achat dans StorePOS : leur marge est inconnue et ne compte pas.` : ''} Les fruits et légumes, le pain et les services ne sont jamais « à sortir ».</div>
    ${top.length ? `<div class="carte abc-top"><div class="titre-3">${top.length} indispensable${top.length > 1 ? 's' : ''} sans étiquette « Top vente »</div>
      <div class="note">Je peux leur mettre le modèle « Top vente » et les ajouter à ta planche d'étiquettes.</div>
      <button class="btn btn--principal" data-action="abc-top">Passer en Top vente (${top.length})</button></div>` : ''}
    <div class="inv-puces">${['A', 'B', 'C', 'D'].map(k => `<button class="inv-puce${FILTRE === k ? ' inv-puce--actif' : ''}" data-action="abc-filtre" data-c="${k}">${k} · ${ABC.compte[k]}</button>`).join('')}</div>
    ${L.slice(0, VOIR).map(ligne).join('') || '<div class="carte"><div class="note">Aucun produit dans cette classe.</div></div>'}
    ${L.length > VOIR ? `<button class="btn btn--secondaire" data-action="abc-plus">Voir les ${Math.min(40, L.length - VOIR)} suivants</button>` : ''}
    <div class="note">Rien n'est changé dans StorePOS. Les A passent en tête des ruptures probables du rapport du matin et des recomptages de l'inventaire ; le Conseil d'achat peut n'afficher qu'eux.</div>
  </div><div class="scr__bas"><button class="btn btn--principal" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div></div>`, 'abc');
}

export function ligneABC() {
  if (!estAdmin()) return '';
  const d = ABC ? `A ${ABC.compte.A} · B ${ABC.compte.B} · C ${ABC.compte.C} · D ${ABC.compte.D}` : 'Indispensables, bonnes ventes, petites ventes, à sortir';
  return `<button class="ligne" data-action="abc" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('classement')}</div><div class="ligne__txt"><div class="ligne__titre">Classement A, B, C, D</div><div class="ligne__detail">${d}</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}

export async function actionABC(a, b, nav) {
  if (a !== 'abc' && !a.startsWith('abc-')) return false;
  if (a === 'abc') { FILTRE = 'A'; VOIR = 40; if (!ABC && estAdmin() && navigator.onLine) { nav.afficher(`<div class="scr cb" data-ecran="abc">${barreMode('magasin', 'Classement', true)}<div class="scr__corps"><h1 class="titre-1">Classement A, B, C, D</h1><div class="carte"><div class="titre-2">Je lis les ventes des 90 derniers jours…</div></div></div></div>`, 'abc'); await majABC(); } ecranABC(nav); return true; }
  if (a === 'abc-filtre') { FILTRE = b.dataset.c; VOIR = 40; ecranABC(nav); return true; }
  if (a === 'abc-plus') { VOIR += 40; const app = document.getElementById('app'), y = app.scrollTop; ecranABC(nav); app.scrollTop = y; return true; }
  if (a === 'abc-calculer') { b.disabled = true; b.textContent = 'Calcul en cours…'; await majABC({ forcer: true }); ecranABC(nav); return true; }
  if (a === 'abc-top') {
    const codes = aPasserTop(); if (!codes.length) return true;
    const annuler = await passerTop(codes); ecranABC(nav);
    nav.toast(`${codes.length} produit${codes.length > 1 ? 's' : ''} en « Top vente », ajouté${codes.length > 1 ? 's' : ''} à ta planche`, async () => { await annuler(); ecranABC(nav); });
    return true;
  }
  return false;
}
