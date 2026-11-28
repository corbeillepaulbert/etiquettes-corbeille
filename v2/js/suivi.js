// Produits dormants et bilan des nouveaux produits (semaine 49, partie 5). Ouverts depuis le mode Magasin et le rapport du matin.
// Données : index des produits (première et dernière vente, gardé sur l'appareil) et, pour le bilan, les ventes jour par jour
// des 120 derniers jours des nouveaux produits (action ventesJours, gardée une journée). Les calculs sont dans suivi-calcul.js.
// « À ne plus racheter » / « Arrêter » et « Garder » : decisions.js (le Conseil d'achat les exclut ensuite), avec « Annuler » 6 s.
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes } from './ventes.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { categorie } from './conseil.js';
import { decision, decider, remettre } from './decisions.js';
import * as C from './suivi-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const nb = q => (Math.round(q * 10) / 10).toLocaleString('fr-FR');
const qte = (q, kg) => kg ? `${nb(q)} kg` : `${nb(q)} vendu${q >= 2 ? 's' : ''}`;
const il = n => n === 0 ? 'le dernier jour complet' : n === 1 ? 'il y a 1 jour' : `il y a ${n} jours`;
const entier = x => `${Math.round(x).toLocaleString('fr-FR')} €`;

// ---------- index des produits (partagé avec le Ramadan : même clé) ----------
let IDX = null, BN = null, ERREUR = '';
export async function chargerSuivi() { IDX = await lire('indexProduits', null); BN = await lire('bilanNouveaux', null); }
export const indexCourant = () => (IDX ? IDX.index : null);
const auVentes = () => { const i = infoVentes(); return i && i.au ? i.au.replace(/-/g, '') : ''; };

/** Index rafraîchi au plus toutes les 12 heures (gérant, en ligne). */
export async function majIndex({ forcer = false } = {}) {
  if (!estAdmin() || !navigator.onLine) return false;
  if (!forcer && IDX && Date.now() - IDX.recu < 12 * 3600e3) return false;
  try {
    const i = await appel('indexProduits');
    if (i && i.ok && i.pret) { IDX = { maj: i.maj, index: i.index, recu: Date.now() }; await ecrire('indexProduits', IDX); ERREUR = ''; return true; }
    ERREUR = i && i.ok ? 'L\'index des produits est encore en préparation dans le Drive (une à deux heures la première fois).' : 'Le script doit être en version 9 ou plus (Réglages → Tester la connexion).';
  } catch (x) { ERREUR = `Drive : ${x.message}`; }
  return false;
}
/** Fournit l'index (rapport du matin) sans le redemander. */
export async function garderIndex(i) { if (i && i.ok && i.pret) { IDX = { maj: i.maj, index: i.index, recu: Date.now() }; await ecrire('indexProduits', IDX); } }

function ecranAttente(nav, titre, texte, ecran) {
  nav.afficher(`<div class="scr cb" data-ecran="${ecran}">${barreMode('magasin', '', true)}<div class="scr__corps">
    <h1 class="titre-1">${titre}</h1><div class="carte"><div class="titre-2">${esc(texte)}</div>
    ${ERREUR ? `<div class="note" style="margin-top:8px">${esc(ERREUR)}</div>` : ''}</div></div>
    <div class="scr__bas"><button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour</button></div></div>`, ecran);
}
const boutons = (e, src, oui, non) => `<div class="suivi-actions">
    <button class="btn btn--secondaire suivi-btn" data-action="suivi-dec" data-e="${esc(e)}" data-d="arreter" data-src="${src}">${oui}</button>
    <button class="btn btn--secondaire suivi-btn" data-action="suivi-dec" data-e="${esc(e)}" data-d="garder" data-src="${src}">${non}</button></div>`;
const titreFiche = x => `<button class="suivi-titre" data-action="ouvrir-fiche" data-e="${esc(x.e)}">${esc(joli(x.lib))}</button>`;
const motDecision = (d, src) => d === 'arreter' ? (src === 'nouveau' ? 'Arrêté' : 'À ne plus racheter') : 'Gardé';
function sectionDecides(L, src) {
  if (!L.length) return '';
  return `<details class="carte suivi-decides"><summary>Déjà décidé (${L.length})</summary>
    ${L.map(x => { const d = decision(x.e); return `<div class="suivi-decide"><div><b>${esc(joli(x.lib))}</b><div class="note">${motDecision(d.d, d.source)} le ${new Date(d.date).toLocaleDateString('fr-FR')}</div></div>
      <button class="btn btn--discret suivi-btn" data-action="suivi-dec" data-e="${esc(x.e)}" data-d="" data-src="${src}">Changer d'avis</button></div>`; }).join('')}</details>`;
}

// ---------- produits dormants ----------
let depuis = 60, voir = { avec: 30, sans: 20 };
function ligneDormant(x) {
  const der = x.jamais ? 'Jamais vendu depuis le début des tickets (juillet 2022)' : `Dernière vente le ${fr(x.derniere)} (${il(x.silence)}) · vendu ${x.joursVente} jour${x.joursVente > 1 ? 's' : ''} en tout`;
  const stock = x.valeur != null ? `${nb(x.stk)} en stock × ${euros(x.pa)} HT ≈ <b>${entier(x.valeur)}</b> immobilisés` : x.stk != null && x.stk < 0 ? `Stock StorePOS négatif (${nb(x.stk)}) : à vérifier à l'inventaire` : x.stk === 0 ? 'Plus de stock' : 'Stock inconnu';
  return `<div class="carte suivi-ligne">${titreFiche(x)}<div class="ligne__detail">${der}</div><div class="ligne__detail">${stock}${x.four ? ` · ${esc(x.four)}` : ''}</div>
    ${boutons(x.e, 'dormant', 'À ne plus racheter', 'Garder')}</div>`;
}
export function ecranDormants(nav) {
  const index = indexCourant(), au = auVentes();
  if (!index || !au) { ecranAttente(nav, 'Produits dormants', estAdmin() ? 'L\'index des produits n\'est pas encore arrivé.' : 'Il faut l\'appareil du gérant, relié au Drive.', 'dormants'); return; }
  const tous = C.dormants({ index, produits: etat.produits, au, categorie, depuis });
  const n60 = depuis === 60 ? tous.length : C.dormants({ index, produits: etat.produits, au, categorie, depuis: 60 }).length;
  const n90 = depuis === 90 ? tous.length : C.dormants({ index, produits: etat.produits, au, categorie, depuis: 90 }).length;
  const aDecider = tous.filter(x => !decision(x.e)), decides = tous.filter(x => decision(x.e));
  const avec = aDecider.filter(x => x.valeur != null), sans = aDecider.filter(x => x.valeur == null);
  const total = avec.reduce((a, x) => a + x.valeur, 0);
  nav.afficher(`<div class="scr cb" data-ecran="dormants">${barreMode('magasin', 'Dormants', true)}<div class="scr__corps">
    <h1 class="titre-1">Produits dormants</h1>
    <div class="note" style="margin-top:-12px">Au catalogue, aucune vente depuis ${depuis} jours (tickets à jour au ${fr(au)}). Sans les fruits et légumes, le pain et les touches « divers ».</div>
    <div class="inv-puces"><button class="inv-puce${depuis === 60 ? ' inv-puce--actif' : ''}" data-action="dor-depuis" data-j="60">60 jours (${n60})</button><button class="inv-puce${depuis === 90 ? ' inv-puce--actif' : ''}" data-action="dor-depuis" data-j="90">90 jours (${n90})</button></div>
    <div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>Le stock de StorePOS n'est pas fiable avant l'inventaire : l'argent immobilisé est une indication, pas un compte exact.</span></div>
    ${avec.length ? `<h2 class="titre-3">Avec du stock (${avec.length}) · ≈ ${entier(total)} au prix d'achat</h2>
      ${avec.slice(0, voir.avec).map(ligneDormant).join('')}
      ${avec.length > voir.avec ? `<button class="btn btn--secondaire" data-action="dor-plus" data-q="avec">Voir les ${Math.min(30, avec.length - voir.avec)} suivants</button>` : ''}` : ''}
    ${sans.length ? `<h2 class="titre-3">Sans stock connu (${sans.length})</h2><div class="note" style="margin-top:-8px">Les plus vendus autrefois d'abord : ceux-là, on se demande s'il faut les reprendre.</div>
      ${sans.slice(0, voir.sans).map(ligneDormant).join('')}
      ${sans.length > voir.sans ? `<button class="btn btn--secondaire" data-action="dor-plus" data-q="sans">Voir les ${Math.min(30, sans.length - voir.sans)} suivants</button>` : ''}` : ''}
    ${!aDecider.length ? '<div class="carte"><div class="note">Tout est décidé pour cette liste.</div></div>' : ''}
    ${sectionDecides(decides, 'dormant')}
    <div class="note">« À ne plus racheter » : le Conseil d'achat ne le propose plus (il le range dans « À ne pas prendre »). « Garder » : il sort de cette liste. Rien n'est changé dans StorePOS.</div>
  </div><div class="scr__bas"><button class="btn btn--principal" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div></div>`, 'dormants');
}

// ---------- bilan des nouveaux produits ----------
const candidats = (index, au) => Object.entries(etat.produits).filter(([e, o]) => { const x = index[e]; return x && !C.generique(o) && categorie(o) && x[0] >= C.dec(au, -90) && x[0] <= C.dec(au, -30); }).map(([e]) => e).slice(0, 500);
async function preparerBilan(forcer = false) {
  const index = indexCourant(), au = auVentes(); if (!index || !au) return false;
  const codes = candidats(index, au);
  if (!forcer && BN && BN.au === au && codes.every(e => BN.codes.includes(e))) return true;
  if (!estAdmin() || !navigator.onLine) return !!BN;
  if (!codes.length) { BN = { au, codes: [], jours: {}, recu: Date.now() }; await ecrire('bilanNouveaux', BN); return true; }
  try {
    const r = await appel('ventesJours', { du: C.versIso(C.dec(au, -(C.JOURS_FICHE - 1))), au: C.versIso(au), e: codes });
    if (!r || !r.ok) { ERREUR = r && r.erreur ? `Drive : ${r.erreur}` : 'Le script doit être en version 9 ou plus.'; return !!BN; }
    BN = { au, codes, jours: r.jours, recu: Date.now(), enAttente: r.enAttente || [] };
    await ecrire('bilanNouveaux', BN); ERREUR = ''; return true;
  } catch (x) { ERREUR = `Drive : ${x.message}`; return !!BN; }
}
const VERDICTS = [['faible', 'Ne prend pas', 'Moins d\'un tiers de ce que vend sa famille'], ['lent', 'Départ lent', 'Entre un tiers et deux tiers de sa famille'], ['moyen', 'Comme sa famille', ''], ['fort', 'Très bon départ', 'Une fois et demie sa famille, ou plus'], ['inconnu', 'Pas de comparaison', 'Moins de 3 produits installés dans sa famille']];
function ligneNouveau(x) {
  const ref = x.ref != null ? `${esc(joli(x.fam || 'sa famille'))} : ${x.kg ? `${nb(x.ref)} kg` : nb(x.ref)} d'habitude en 30 jours (${x.nRef} produits)` : '';
  return `<div class="carte suivi-ligne">${titreFiche(x)}
    <div class="ligne__detail">Première vente le ${fr(x.premiere)} (${il(x.age)})</div>
    <div class="ligne__detail">30 premiers jours : <b>${qte(x.q30, x.kg)}</b>${x.ca30 ? ` · ${euros(x.ca30)}` : ''} · ${x.jours30} jour${x.jours30 > 1 ? 's' : ''} de vente</div>
    ${ref ? `<div class="ligne__detail">${ref}</div>` : ''}
    <div class="ligne__detail">30 derniers jours : ${qte(x.recent, x.kg)}${x.silence > 7 ? ` · plus vendu depuis ${x.silence} jours` : ''}</div>
    ${boutons(x.e, 'nouveau', 'Arrêter', 'Garder')}</div>`;
}
export async function ecranNouveaux(nav, { forcer = false } = {}) {
  const au = auVentes();
  if (!indexCourant() || !au) { ecranAttente(nav, 'Nouveaux produits', estAdmin() ? 'L\'index des produits n\'est pas encore arrivé.' : 'Il faut l\'appareil du gérant, relié au Drive.', 'nouveaux'); return; }
  if (forcer || !BN || BN.au !== au) ecranAttente(nav, 'Nouveaux produits', 'Je lis les ventes de leurs premiers jours…', 'nouveaux');
  const ok = await preparerBilan(forcer);
  if (!ok) { ecranAttente(nav, 'Nouveaux produits', 'Les ventes jour par jour ne sont pas arrivées.', 'nouveaux'); return; }
  const L = C.bilanNouveaux({ index: indexCourant(), jours: BN.jours, produits: etat.produits, au: BN.au, categorie });
  const aDecider = L.filter(x => !decision(x.e)), decides = L.filter(x => decision(x.e));
  const groupes = VERDICTS.map(([k, t, n]) => [t, n, aDecider.filter(x => x.verdict === k)]).filter(g => g[2].length);
  nav.afficher(`<div class="scr cb" data-ecran="nouveaux">${barreMode('magasin', 'Nouveaux', true)}<div class="scr__corps">
    <h1 class="titre-1">Bilan des nouveaux produits</h1>
    <div class="note" style="margin-top:-12px">Première vente il y a 30 à 90 jours. Leurs 30 premiers jours sont comparés aux produits installés de la même famille (vendus depuis plus d'un an, et encore ces deux derniers mois).</div>
    ${BN.au !== au ? `<div class="note">Ventes à jour au ${fr(BN.au)} (hors ligne).</div>` : ''}
    ${groupes.map(([t, n, G]) => `<h2 class="titre-3">${t} (${G.length})</h2>${n ? `<div class="note" style="margin-top:-8px">${n}.</div>` : ''}${G.map(ligneNouveau).join('')}`).join('')}
    ${!L.length ? '<div class="carte"><div class="note">Aucun produit dont la première vente date de 30 à 90 jours.</div></div>' : !aDecider.length ? '<div class="carte"><div class="note">Tout est décidé pour cette liste.</div></div>' : ''}
    ${sectionDecides(decides, 'nouveau')}
    <div class="note">« Arrêter » : le Conseil d'achat ne le propose plus. « Garder » : il sort de cette liste. Rien n'est changé dans StorePOS.</div>
  </div><div class="scr__bas"><button class="btn btn--principal" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div></div>`, 'nouveaux');
}

// ---------- accès (mode Magasin, rapport du matin) ----------
export function lignesSuivi() {
  if (!estAdmin()) return '';
  return `<button class="ligne" data-action="dormants" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('boite')}</div><div class="ligne__txt"><div class="ligne__titre">Produits dormants</div><div class="ligne__detail">Plus vendus depuis 60 ou 90 jours</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>
    <button class="ligne" data-action="nouveaux" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('courbe')}</div><div class="ligne__txt"><div class="ligne__titre">Bilan des nouveaux produits</div><div class="ligne__detail">Leurs 30 premiers jours, comparés à leur famille</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}

const ecranCourant = () => document.querySelector('.scr[data-ecran]')?.dataset.ecran;
export async function actionSuivi(a, b, nav) {
  if (a === 'dormants') { voir = { avec: 30, sans: 20 }; if (!indexCourant()) { ecranAttente(nav, 'Produits dormants', 'Je demande l\'index des produits…', 'dormants'); await majIndex(); } ecranDormants(nav); return true; }
  if (a === 'nouveaux') { if (!indexCourant()) await majIndex(); await ecranNouveaux(nav); return true; }
  if (a === 'dor-depuis') { depuis = +b.dataset.j; voir = { avec: 30, sans: 20 }; ecranDormants(nav); return true; }
  if (a === 'dor-plus') { voir[b.dataset.q] += 30; const y = document.getElementById('app').scrollTop; ecranDormants(nav); document.getElementById('app').scrollTop = y; return true; }
  if (a === 'suivi-dec') {
    const e = b.dataset.e, d = b.dataset.d || null, src = b.dataset.src, o = etat.produits[e];
    const ecran = ecranCourant();
    const rendre = async () => { const app = document.getElementById('app'), y = app.scrollTop; if (ecran === 'nouveaux') await ecranNouveaux(nav); else ecranDormants(nav); app.scrollTop = y; };
    const avant = await decider(e, d, src); await rendre();
    const nom = o ? joli(o.lib) : e;
    const texte = d === 'arreter' ? (src === 'nouveau' ? `${nom} : arrêté, plus proposé à l'achat` : `${nom} : plus proposé à l'achat`) : d === 'garder' ? `${nom} : gardé` : `${nom} : de retour dans la liste`;
    nav.toast(texte, async () => { await remettre(e, avant); rendre(); });
    return true;
  }
  return false;
}
