// Mode Achat amélioré (semaine 49, session 10) : données et réglages autour des calculs d'achat-calcul.js.
//  - ventes des mêmes semaines à venir en N-1, N-2, N-3 et des 4 dernières semaines de l'an dernier : une requête « ventes »
//    (13 périodes, sans changer le script), une fois par jour, gardée sur le téléphone (clé achatHisto, hors ligne) ;
//  - rythme de passage par fournisseur (réglage partagé entre les téléphones, champ « rythmes » des réglages) ;
//  - ruptures probables du rapport du matin, rayons vides, classement A, dormants, « à ne plus racheter » ;
//  - factures lues (taille du lot, 3 derniers prix d'achat, dernière facture où le produit apparaît).
import { etat, lire, ecrire, periodeCouvrant } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes } from './ventes.js';
import { rapport } from './rapport.js';
import { indexCourant } from './suivi.js';
import { calendrier } from './ramadan.js';
import { achatsLus, chargerAchats } from './achats-lus.js';
import { nePlusRacheter, decision } from './decisions.js';
import { classeDe } from './abc.js';
import { enRupture } from './ruptures.js';
import { icone } from './icones.js';
import * as A from './achat-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SN = s => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]/g, '');
export const SANS = '__sans__';
const auj = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const frA = d => d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}/${String(d).slice(0, 4)}` : '';
const eur = x => x.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + ' €';

let H = null, RAM = { passes: [], prochain: null, dans: null }, P28 = null;
export async function chargerAchatPlus() {
  H = await lire('achatHisto', null);
  try { RAM = await calendrier(); } catch (x) { }
  try { await chargerAchats(); } catch (x) { }
  try { P28 = await ventes28(); } catch (x) { }
}
/** Vendus sur les 28 derniers jours (tickets) ; null tant que les ventes NF525 ne sont pas là. */
export const v28De = e => P28 ? (P28.q[e] || 0) * 28 / (P28.jours || 28) : null;
export const histoAchat = () => H;

/** Une fois par jour (gérant, en ligne) : les ventes des mêmes semaines à venir les 3 années d'avant. */
export async function majAchatPlus({ forcer = false } = {}) {
  const info = infoVentes();
  if (!estAdmin() || !navigator.onLine || !info || !info.au) return false;
  const jour = auj();
  if (!forcer && H && H.jour === jour && H.au === info.au && !(H.enAttente || []).length) return false;
  try { P28 = await ventes28(); } catch (x) { }
  const r = await appel('ventes', { periodes: A.periodesAchat(jour, info.au) });
  if (!r || !r.ok) return false;
  const periodes = {};
  for (const [k, p] of Object.entries(r.periodes || {})) periodes[k] = { du: p.du, au: p.au, q: p.q };
  H = { jour, au: info.au, recu: Date.now(), periodes, enAttente: r.enAttente || [] };
  await ecrire('achatHisto', H);
  console.info(`[V2/Achat] ${Object.keys(periodes).length} période(s) des années d'avant${H.enAttente.length ? ` · en attente : ${H.enAttente.join(', ')}` : ''}`);
  return true;
}

// ---------- rythme par fournisseur ----------
const cleFour = four => String(four || '').trim() ? SN(four) : SANS;
export const rythmeDefaut = () => etat.reglages.semaines || 1;
/** Semaines entre deux passages chez le fournisseur du produit (ou chez ce fournisseur). */
export const rythmeDe = four => ((etat.reglages.rythmes || {})[cleFour(four)]) || rythmeDefaut();
export const rythmeChoisi = four => !!(etat.reglages.rythmes || {})[cleFour(four)];
export function changerRythme(four, n) {
  const avant = { ...(etat.reglages.rythmes || {}) };
  etat.reglages.rythmes = { ...avant, [cleFour(four)]: n };
  return () => { etat.reglages.rythmes = avant; };
}

// ---------- le calcul d'un produit ----------
const ruptures = () => { const R = rapport(); return R ? A.rupturesAchat([...(R.ruptures || []), ...(R.rupturesAchat || [])], R.ouverts28 || 24) : {}; };
let cacheR = null, cacheRT = 0;
const rupturesCache = () => { if (!cacheR || Date.now() - cacheRT > 5000) { cacheR = ruptures(); cacheRT = Date.now(); } return cacheR; };
export const rupturesProbablesAchat = () => rupturesCache();
const kgDe = o => /KG|POIDS|VRAC/i.test(`${o.unite || ''}`) || String(o.e || '').startsWith('2');

/** Le dormant : au catalogue, plus vendu depuis 60 jours (index des produits) — repli : aucune vente sur 8 semaines. */
export function dormant(o, v56 = null) {
  const idx = indexCourant(), info = infoVentes();
  if (idx && info && info.au) {
    const x = idx[o.e], lim = A.plus(info.au, -60).replace(/-/g, '');
    return !x || x[1] <= lim;
  }
  return v56 === 0;
}

/**
 * Le besoin d'un produit pour l'achat : v28 = vendus en 4 semaines (null si inconnu), dluo en jours (null = pas de plafond),
 * four = fournisseur dont le rythme compte (par défaut celui du produit).
 */
export function besoinProduit(o, { v28 = null, dluo = null, four = o.four, rythme = null } = {}) {
  const sem = rythme || rythmeDe(four), couv = sem * 7;
  const idx = indexCourant(), x = idx ? idx[o.e] : null, jour = H ? H.jour : auj();
  const annees = H ? A.anneesProduit(o.e, H.periodes, jour, { premiere: x ? x[0] : null, ramadans: RAM.passes || [] }) : [];
  const r1p = H && H.periodes.R1, r1 = r1p ? (r1p.q[o.e] || 0) : null;
  const nouveau = !!(x && x[0] > A.anMoins(H ? H.au : jour, 1).replace(/-/g, ''));
  const rup = rupturesCache()[o.e] || null;
  const fac = A.derniereFacture(o.e, achatsLus());
  const b = A.besoin({ v28, annees, r1, rupture: rup, couv, dluo, nouveau, lot: fac.lot, kg: false });
  return { ...b, couv, sem, dluo, four, derniereFacture: fac.der, lot: fac.lot, classe: classeDe(o.e), vide: !!enRupture(o.e), dormant: dormant(o), arreter: nePlusRacheter(o.e) ? decision(o.e) : null, histo: !!H };
}

/** Ventes des 4 dernières semaines (tickets, période p28 de la synchronisation). */
export async function ventes28() {
  const info = infoVentes(); if (!info || !info.au) return null;
  return periodeCouvrant(A.plus(info.au, -27), info.au, 0);
}

// ---------- morceaux d'écran ----------
/** Bandeau du Ramadan quand il approche (60 jours) ou pendant le mois, avec le lien vers l'écran Ramadan. */
export function bandeauRamadan(cal = RAM) {
  const p = cal.prochain, n = cal.dans;
  if (!p || n == null || n > 60) return '';
  const txt = n > 0 ? `Le Ramadan ${p.annee} commence dans ${n} jour${n > 1 ? 's' : ''}` : `C'est le Ramadan ${p.annee}`;
  return `<button class="bandeau ach-ramadan" data-action="ramadan" style="width:100%;border:0;font:inherit;text-align:left">${icone('agenda', 'cb-ico cb-ico--24')}<span><b>${txt}</b> : les quantités ici suivent les semaines ordinaires, prépare les commandes du mois dans l'écran Ramadan.</span>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}

/** Détail de la fiche Achat : quel chiffre a été pris et pourquoi, les années d'avant, la dernière facture, les 3 derniers prix. */
export function blocDetailAchat(o, b) {
  const L = A.historiquePrix(o.e, achatsLus());
  const lignes = b.detail.length ? b.detail.map(d => `<div class="info"><span>${d.annee}${d.ramadan ? ' · Ramadan' : ''}<br><small class="note">du ${A.fr(d.du)} au ${A.fr(d.au)}</small></span><b>${d.q == null ? '<span class="note">pas encore vendu</span>' : (Math.round(d.q * 10) / 10).toLocaleString('fr-FR')}</b></div>`).join('') : '';
  const prix = L.length ? L.map(l => `<div class="info"><span>${frA(l.date)} · ${esc(l.sup)}${l.lot ? `<br><small class="note">lot de ${l.lot}</small>` : ''}</span><b>${eur(l.pu)}</b></div>`).join('')
    : '<div class="note">Pas encore de facture lue avec ce produit : les prix d\'achat apparaîtront ici après « Travailler une facture ».</div>';
  return `<div class="carte ach-detail" style="display:grid;gap:12px">
    <div class="titre-3">${esc(b.phrase)}</div>
    ${lignes ? `<div class="note">${b.sem === 1 ? 'La même semaine à venir' : `Les mêmes ${b.sem} semaines à venir`}, les années d'avant (tickets de caisse) :</div><div class="infos">${lignes}</div>` : b.histo ? '' : '<div class="note">Les ventes des années d\'avant arrivent à la prochaine synchronisation du téléphone du gérant.</div>'}
    ${b.rupture ? `<div class="note">${b.derniereFacture ? `Dernière facture lue où il apparaît : ${esc(b.derniereFacture.sup)} le ${frA(b.derniereFacture.date)}.` : 'Aucune facture lue où il apparaît.'}</div>` : ''}
    ${b.carton && b.carton.alerte ? `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>${esc(b.carton.alerte)}</span></div>` : ''}
    <div class="titre-3">Derniers prix d'achat</div>${L.length ? `<div class="infos">${prix}</div>` : prix}
  </div>`;
}

/** Ce qu'il faut à la fiche Achat (même forme que calculAchat de calcul.js). */
export function calculFicheAchat(o, v28, dluo) {
  const b = besoinProduit(o, { v28, dluo });
  if (b.aucun) return null;
  const sem = b.sem;
  const raisons = [...b.raisons, { icone: 'agenda', html: `Tu passes chez ${esc(o.four || 'ce fournisseur')} <b>${A.texteRythme(sem)}</b>` }];
  const alerte = b.arreter ? `Tu as choisi de ne plus le racheter (le ${new Date(b.arreter.date).toLocaleDateString('fr-FR')}).` : b.dormant ? 'Plus vendu depuis 60 jours : à toi de voir.' : null;
  return { qte: b.qte, unite: b.qte > 1 ? 'unités' : 'unité', raisons, alerte, fiabilite: 'Calcul sur les ventes des tickets : le stock n\'est pas encore compté.', b, parSemaine: b.parJour * 7 };
}
