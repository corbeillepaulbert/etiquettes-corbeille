// Ramadan approfondi (semaine 49, partie 3) : écrans « Le magasin jour par jour », fiche Ramadan d'un produit,
// calendrier de commande par fournisseur, aide de vente (Excel) et nouveaux produits à tester.
// Données : ramadan-jours.json et index-produits.json du script (version 9), demandés par le gérant et gardés sur l'appareil.
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { xlsx } from './moteur/import.js';
import { livrer } from './livrer.js';
import * as C from './ramadan-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => d.split('-').reverse().join('/');
const jourLong = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const jourCourt = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
const nb = q => (Math.round(q * 10) / 10).toLocaleString('fr-FR');
const signe = p => p == null ? '—' : `${p >= 0 ? '+' : ''}${p} %`;
const ligneBtn = (action, attrs, ico, titre, detail) => `<button class="ligne" data-action="${action}" ${attrs} style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone(ico)}</div><div class="ligne__txt"><div class="ligne__titre">${titre}</div><div class="ligne__detail">${detail}</div></div></button>`;

// ---------- données ----------
let RJ = null, IDX = null, ERREUR = '';
export async function chargerRJ() { RJ = await lire('ramadanJours', null); IDX = await lire('indexProduits', null); }
export const ramadanJours = () => (RJ && RJ.pret ? RJ.ramadans : null);
export const indexProduits = () => (IDX ? IDX.index : null);
export const erreurRJ = () => ERREUR;
/** Demande au script les Ramadans jour par jour et l'index des produits (gérant, au plus une fois par jour). */
export async function majRJ({ forcer = false } = {}) {
  if (!estAdmin() || !navigator.onLine) return false;
  if (!forcer && RJ && RJ.pret && Date.now() - RJ.recu < 24 * 3600e3) return false;
  try {
    const r = await appel('ramadanJours');
    if (!r || !r.ok) { ERREUR = 'Le script doit être en version 9 pour les Ramadans jour par jour (Réglages → Tester la connexion).'; return false; }
    ERREUR = '';
    RJ = r.pret ? { pret: true, maj: r.maj, ramadans: r.ramadans, recu: Date.now() } : { pret: false, recu: Date.now() };
    await ecrire('ramadanJours', RJ);
    const i = await appel('indexProduits');
    if (i && i.ok && i.pret) { IDX = { maj: i.maj, index: i.index, recu: Date.now() }; await ecrire('indexProduits', IDX); }
    return true;
  } catch (x) { ERREUR = `Drive : ${x.message}`; return false; }
}

// ---------- petits graphiques (formes en SVG, textes en HTML pour rester lisibles à 18 px) ----------
/** Barres jour par jour. serie : [{k, v}] de J-21 à l'Aïd ; n : jours de jeûne. */
function barres(serie, n, { haut = 120, ligne = null } = {}) {
  const W = serie.length * 6, max = Math.max(1e-9, ...serie.map(x => x.v), ligne || 0);
  const y = v => haut - (v / max) * (haut - 4);
  const zone = (a, b, cls) => { const i = serie.findIndex(x => x.k === a), j = serie.findIndex(x => x.k === b); return i < 0 || j < 0 ? '' : `<rect class="${cls}" x="${i * 6}" y="0" width="${(j - i + 1) * 6}" height="${haut}"/>`; };
  const cls = x => x.k < 0 ? 'rg-avant' : x.k >= n ? 'rg-aid' : x.k === n - 1 ? 'rg-veille' : x.k >= n - 10 ? 'rg-fin' : 'rg-ram';
  return `<svg class="ram-graph" viewBox="0 0 ${W} ${haut}" preserveAspectRatio="none" style="height:${haut}px" aria-hidden="true">
    ${zone(0, n - 1, 'rg-zone')}${serie.map((x, i) => x.v > 0 ? `<rect class="${cls(x)}" x="${i * 6 + 1}" y="${y(x.v).toFixed(1)}" width="4" height="${(haut - y(x.v)).toFixed(1)}"/>` : '').join('')}
    ${ligne ? `<line class="rg-normal" x1="0" x2="${W}" y1="${y(ligne).toFixed(1)}" y2="${y(ligne).toFixed(1)}" vector-effect="non-scaling-stroke"/>` : ''}</svg>`;
}
const axe = (debut, aid) => `<div class="ram-axe" style="grid-template-columns:${C.AVANT}fr ${C.ecart(aid, debut)}fr"><span>3 sem. avant</span><span>Début ${fr(debut).slice(0, 5)}</span><span class="ram-axe__fin">Aïd ${fr(aid).slice(0, 5)}</span></div>`;
const legende = `<div class="ram-legende"><span><i class="rg-avant"></i>avant</span><span><i class="rg-ram"></i>Ramadan</span><span><i class="rg-fin"></i>10 derniers jours</span><span><i class="rg-veille"></i>veille de l'Aïd</span></div>`;

// ---------- le magasin jour par jour ----------
let anMag = null;
function ecranMagasin(nav, cal) {
  const R = ramadanJours(); if (!R) return ecranAttente(nav);
  const M = C.magasin(R), A = M.annees;
  if (!anMag || !A.find(a => a.annee === anMag)) anMag = A.at(-1).annee;
  const a = A.find(x => x.annee === anMag), r = R[anMag], m = M.moyenne;
  const parAn = c => A.map(x => `<span>${x.annee} : ${signe(x.pics[c])}</span>`).join('');
  const fait = (titre, c, extra = '') => `<div class="ram-fait"><div class="ram-fait__t">${titre}<b>${signe(m[c])}</b></div><div class="ram-histo">${parAn(c)}</div>${extra}</div>`;
  const ferme = A.filter(x => x.pics.aid != null && x.pics.aid <= -80).map(x => x.annee);
  const n27 = cal ? C.ecart(cal.aid, cal.debut) : 30;
  nav.afficher(`<div class="scr cb" data-ecran="ram-magasin">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-1">Le magasin jour par jour</h1>
    <div class="note">Chiffre d'affaires de chaque jour, des 3 semaines d'avant jusqu'à l'Aïd, comparé à un jour normal (moyenne des 3 semaines encore avant).</div>
    <div class="inv-puces">${A.map(x => `<button class="inv-puce${x.annee === anMag ? ' inv-puce--actif' : ''}" data-action="ram-mag-an" data-an="${x.annee}">${x.annee}</button>`).join('')}</div>
    <div class="carte ram-carte-graph">
      <div class="titre-3">Ramadan ${anMag} : ${euros(Math.round(a.caRamadan))} en ${a.n} jours</div>
      ${barres(a.serie.map(x => ({ k: x.k, v: x.ca })), a.n, { ligne: a.base })}
      ${axe(r.debut, r.aid)}${legende}
      <div class="note">Trait : un jour normal (${euros(Math.round(a.base))}). Meilleur jour : ${a.meilleur ? `${jourLong(a.meilleur.date)}, ${euros(Math.round(a.meilleur.ca))}` : '—'}.</div>
    </div>
    <h2 class="titre-2">Ce qu'il faut retenir (moyenne des ${A.length} Ramadans)</h2>
    <div class="ram-fait"><div class="ram-fait__t">Les achats démarrent<b>${M.demarre < 0 ? `${-M.demarre} jours avant` : 'au premier jour'}</b></div><div class="ram-histo">${A.map(x => `<span>${x.annee} : ${x.demarre < 0 ? `J-${-x.demarre}` : 'J1'}</span>`).join('')}</div></div>
    ${fait('La dernière semaine avant', 'semaineAvant')}
    ${fait('Les 3 premiers jours', 'premiers')}
    ${fait('Tout le mois', 'ramadan')}
    ${fait('Les week-ends du Ramadan', 'weekend', `<div class="note">Autres jours du Ramadan : ${signe(m.semaine)}</div>`)}
    ${fait('Les 10 derniers jours', 'derniers')}
    ${fait('La veille de l\'Aïd', 'veille')}
    ${ferme.length >= 2 ? `<div class="note">Le jour de l'Aïd, le magasin a fermé ou presque (${ferme.join(', ')}).</div>` : ''}
    ${cal ? `<div class="carte"><div class="titre-3">En ${cal.annee}${cal.previsionnel ? ' (dates prévues)' : ''}</div>
      <div class="note">Les achats démarrent vers le <b>${jourLong(C.decaler(cal.debut, M.demarre))}</b>.</div>
      <div class="note">Premier jour : <b>${jourLong(cal.debut)}</b>. 10 derniers jours à partir du <b>${jourLong(C.decaler(cal.debut, n27 - 10))}</b>.</div>
      <div class="note">Veille de l'Aïd : <b>${jourLong(C.decaler(cal.aid, -1))}</b>.</div></div>` : ''}
  </div><div class="scr__bas"><button class="btn btn--discret" data-action="ramadan">Retour</button></div></div>`, 'ram-magasin');
}

function ecranAttente(nav, msg = '') {
  nav.afficher(`<div class="scr cb" data-ecran="ram-attente">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-1">Ramadan jour par jour</h1>
    <div class="carte"><div class="note">${esc(msg || ERREUR || 'Les Ramadans jour par jour sont en préparation sur le Drive (script version 9). Réessaie dans une heure.')}</div></div>
  </div><div class="scr__bas">${estAdmin() ? '<button class="btn btn--principal btn--achat" data-action="ram-recharger">Réessayer maintenant</button>' : ''}<button class="btn btn--discret" data-action="ramadan">Retour</button></div></div>`, 'ram-attente');
}

// ---------- fiche Ramadan d'un produit ----------
function blocCommandes(y) {
  if (!y.commandes || !y.commandes.length) return '';
  const pa = typeof y.o.pa0 === 'number' && y.o.pa0 > 0 ? y.o.pa0 : null;
  return `<div class="carte"><div class="titre-3">À commander pour ${y.cal.annee}</div>
    ${y.commandes.map((l, i) => `<div class="ram-cmd"><div><b>${i ? 'Réassort' : 'Première commande'}</b><div class="note">à recevoir avant le ${jourLong(l.jour)} · pour le ${fr(l.du).slice(0, 5)} → ${fr(l.au).slice(0, 5)}</div></div><b class="ram-cmd__q">${l.qte}</b></div>`).join('')}
    <div class="note">${pa ? `Prix d'achat du catalogue : ${euros(pa)} HT · budget ${euros(y.commandes.reduce((s, l) => s + l.qte * pa, 0))}` : 'Pas de prix d\'achat dans la caisse : budget inconnu.'}</div>
    <div class="note">Date limite retenue : ${y.dluo} jours${y.dluo < 60 ? ' (courte : réassorts juste avant chaque moment fort)' : ''}.</div></div>`;
}
function ecranProduit(nav, y, retour = 'ramadan') {
  const P = y.P, R = ramadanJours();
  const parts = P ? P.parts : null;
  nav.afficher(`<div class="scr cb" data-ecran="ram-produit">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-2">${esc(joli(y.o.lib))}</h1>
    <div class="note">Prévu pour le mois : <b>${y.x.prevu}</b> (moyenne des Ramadans, le plus récent compte le plus)${P && P.avantPres >= 1 ? `, plus ${Math.round(P.avantPres)} la dernière semaine avant` : ''}.</div>
    <div class="ram-histo">${y.x.pts.map(p => `<span>${p.annee} : ${nb(p.q)}</span>`).join('')}</div>
    ${blocCommandes(y)}
    ${P ? `<h2 class="titre-3">Jour par jour, chaque année</h2>
      ${P.annees.slice().reverse().map(a => `<div class="ram-mini"><div class="ram-mini__t"><b>${a.annee}</b><span>${nb(a.qRam)} pendant · ${nb(a.qAvant)} avant</span></div>
        ${barres(a.serie.map(x => ({ k: x.k, v: x.q })), a.n, { haut: 56 })}
        <div class="note">${a.pic ? `Pic : ${nb(a.pic.q)} le ${jourCourt(a.pic.date)}` : ''}${a.demarre != null ? ` · démarre à J-${-a.demarre}` : ''}</div></div>`).join('')}
      ${R ? axe(R[P.annees.at(-1).annee].debut, R[P.annees.at(-1).annee].aid) : ''}${legende}
      <div class="carte"><div class="titre-3">Quand il se vend (Ramadans pondérés)</div>
        <div class="ram-parts"><span>10 premiers jours <b>${Math.round(parts.debut * 100)} %</b></span><span>Milieu <b>${Math.round(parts.milieu * 100)} %</b></span><span>10 derniers jours <b>${Math.round(parts.fin * 100)} %</b></span><span>Veille de l'Aïd <b>${Math.round(parts.veille * 100)} %</b></span></div></div>`
      : '<div class="note">Pas assez de ventes jour par jour pour ce produit (moins de 3 jours de vente par Ramadan).</div>'}
  </div><div class="scr__bas"><button class="btn btn--discret" data-action="${retour}"${retour === 'ram-four' ? ` data-f="${esc(y.o.four || '')}"` : ''}>Retour</button></div></div>`, 'ram-produit');
}

// ---------- calendrier de commande ----------
function ecranCalendrier(nav, L, cal) {
  const F = C.calendrierCommandes(L, cal);
  const jours = {}; for (const f of F) for (const J of Object.values(f.jours)) { const x = jours[J.jour] || (jours[J.jour] = { jour: J.jour, f: 0, n: 0, budget: 0, sansPrix: 0 }); x.f++; x.n += J.n; x.budget += J.budget; x.sansPrix += J.sansPrix; }
  const T = Object.values(jours).sort((a, b) => a.jour.localeCompare(b.jour));
  const total = F.reduce((s, f) => s + f.budget, 0), sans = F.reduce((s, f) => s + f.sansPrix, 0);
  nav.afficher(`<div class="scr cb" data-ecran="ram-cal">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-1">Commandes ${cal.annee}</h1>
    <div class="note">Début ${jourLong(cal.debut)}, Aïd ${jourLong(cal.aid)}${cal.previsionnel ? ' (dates prévues, à confirmer)' : ''}. Quantités des Ramadans passés (le plus récent compte le plus), réparties selon le moment où chaque produit se vend. Date limite longue : une seule commande ; courte : des réassorts.</div>
    <div class="carte"><div class="titre-3">Budget au prix d'achat du catalogue</div><div class="ventes-ca">${euros(Math.round(total))}</div>
      ${sans ? `<div class="note">${sans} produit${sans > 1 ? 's' : ''} sans prix d'achat dans la caisse : budget incomplet.</div>` : ''}</div>
    <h2 class="titre-2">Les dates</h2>
    ${T.map(t => `<div class="ram-cmd"><div><b>${jourLong(t.jour)}</b><div class="note">${t.f} fournisseur${t.f > 1 ? 's' : ''} · ${t.n} produit${t.n > 1 ? 's' : ''}${t.sansPrix ? ` · ${t.sansPrix} sans prix` : ''}</div></div><b>${euros(Math.round(t.budget))}</b></div>`).join('')}
    <div class="note">Dates de réception au plus tard : compte le délai de livraison de chaque fournisseur.</div>
    <h2 class="titre-2">Par fournisseur</h2>
    ${F.map(f => ligneBtn('ram-four', `data-f="${esc(f.nom)}"`, 'achat', esc(f.nom || 'Sans fournisseur dans la caisse'),
      `${f.lignes.length} produit${f.lignes.length > 1 ? 's' : ''} · ${euros(Math.round(f.budget))}${f.sansPrix ? ` · ${f.sansPrix} sans prix` : ''} · ${Object.values(f.jours).sort((a, b) => a.jour.localeCompare(b.jour)).map(J => jourCourt(J.jour)).join(', ')}`)).join('')}
  </div><div class="scr__bas"><button class="btn btn--principal btn--achat" data-action="ram-xlsx" data-f="*">${icone('import')}Aide de vente, tous les fournisseurs</button><button class="btn btn--discret" data-action="ramadan">Retour</button></div></div>`, 'ram-cal');
}
function ecranFournisseur(nav, L, cal, nom) {
  const f = C.calendrierCommandes(L, cal).find(x => x.nom === nom); if (!f) return ecranCalendrier(nav, L, cal);
  const dates = Object.keys(f.jours).sort();
  const lignes = d => f.lignes.filter(y => y.commandes.some(l => l.jour === d)).map(y => { const l = y.commandes.find(c => c.jour === d); return `<div class="cons-ligne"><button class="cons-txt" data-action="ram-produit" data-e="${esc(y.o.e)}" data-retour="ram-four"><div class="ligne__titre">${esc(joli(y.o.lib))}</div>
      <div class="ram-histo">${y.x.pts.map(p => `<span>${p.annee} : ${nb(p.q)}</span>`).join('')}</div>
      <div class="note">${y.pa ? `${euros(y.pa)} HT · ${euros(l.qte * y.pa)}` : 'Pas de prix d\'achat'}${y.dluo < 60 ? ` · date limite ${y.dluo} j` : ''}</div></button><div class="cons-qte"><b>${l.qte}</b></div></div>`; }).join('');
  nav.afficher(`<div class="scr cb" data-ecran="ram-four">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-2">${esc(f.nom || 'Sans fournisseur dans la caisse')}</h1>
    <div class="note">${f.lignes.length} produit${f.lignes.length > 1 ? 's' : ''} · budget ${euros(Math.round(f.budget))}${f.sansPrix ? ` · ${f.sansPrix} sans prix d'achat (budget incomplet)` : ''}</div>
    ${dates.map((d, i) => `<h2 class="titre-3">${i ? 'Réassort' : 'Première commande'} : avant le ${jourLong(d)} · ${euros(Math.round(f.jours[d].budget))}</h2>${lignes(d)}`).join('')}
  </div><div class="scr__bas"><button class="btn btn--principal btn--achat" data-action="ram-xlsx" data-f="${esc(f.nom)}">${icone('import')}Aide de vente ${esc(f.nom || '')} (Excel)</button><button class="btn btn--discret" data-action="ram-cal">Retour</button></div></div>`, 'ram-four');
}

// ---------- aide de vente (Excel) ----------
const COURT = s => String(s || 'SANS-FOURNISSEUR').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
/** Fichier « aide de vente » : chaque produit vendu pendant un Ramadan, ses quantités par année, la plus haute, le prix d'achat et la commande prévue. */
export function fichierAide(R, L, cal, four) {
  const tous = four === '*', annees = R.map(r => r.annee);
  const prevus = Object.fromEntries(L.map(y => [y.o.e, y]));
  const dates = [...new Set(L.flatMap(y => y.commandes || []).map(l => l.jour))].sort();
  const A = C.aideVente(R, etat.produits).filter(a => tous || String(a.o.four || '').trim() === four);
  const tete = [...(tous ? ['Fournisseur'] : []), 'Code-barres', 'Produit', 'Réf. fournisseur', ...annees.map(a => `Ramadan ${a}`), 'Plus haut', 'Année du plus haut',
    'Prix d\'achat HT (catalogue)', `Prévu ${cal.annee}`, ...dates.map((d, i) => `${i ? 'Réassort' : 'Commande'} avant le ${fr(d)}`), 'Montant HT'];
  const rows = [tete];
  for (const a of A) {
    const y = prevus[a.o.e], pa = typeof a.o.pa0 === 'number' && a.o.pa0 > 0 ? a.o.pa0 : '';
    const parJour = dates.map(d => { const l = y && y.commandes.find(c => c.jour === d); return l ? l.qte : ''; });
    const qte = parJour.reduce((s, q) => s + (q || 0), 0);
    rows.push([...(tous ? [a.o.four || ''] : []), a.o.e, a.o.lib, a.o.reff || '', ...a.par.map(p => p.q), a.max.q, a.max.annee || '', pa, y ? y.x.prevu : '', ...parJour, pa && qte ? Math.round(qte * pa * 100) / 100 : '']);
  }
  const nom = `AIDE-VENTE-RAMADAN-${cal.annee}-${tous ? 'TOUS' : COURT(four)}.xlsx`;
  return { fichier: new File([xlsx('Ramadan ' + cal.annee, rows)], nom, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), lignes: A.length };
}

// ---------- nouveaux produits à tester ----------
function ecranNouveaux(nav, N, depuis, ajoutes) {
  nav.afficher(`<div class="scr cb" data-ecran="ram-nouveaux">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-1">Nouveaux à tester</h1>
    <div class="note">Produits vendus pour la première fois après l'Aïd du ${fr(depuis)}, qui ressemblent aux produits du Ramadan (même famille ou mot du Ramadan). Ils n'ont pas d'historique : prends-en un peu pour tester.</div>
    ${N.length ? N.map(n => `<div class="cons-ligne${ajoutes.has(n.o.e) ? ' cons-ligne--ok' : ''}"><div class="cons-txt"><div class="ligne__titre">${esc(joli(n.o.lib))}</div>
      <div class="note">Première vente le ${fr(n.premiere)} · vendu ${n.jours} jour${n.jours > 1 ? 's' : ''}${n.o.q ? ` · ${nb(n.o.q)} sur un an` : ''}</div>
      <div class="note">${n.mot ? 'Mot du Ramadan' : ''}${n.mot && n.comme.length ? ' · ' : ''}${n.comme.length ? `comme ${esc(joli(n.comme[0].lib))}` : ''}</div></div>
      <div class="cons-qte">${ajoutes.has(n.o.e) ? `<span class="exp-ok">${icone('check', 'cb-ico cb-ico--24')}</span>` : `<button class="btn btn--achat cons-ajout" data-action="ram-tester" data-e="${esc(n.o.e)}" aria-label="Ajouter à ma liste">+</button>`}</div></div>`).join('')
      : '<div class="carte"><div class="note">Aucun nouveau produit ne ressemble aux produits du Ramadan.</div></div>'}
  </div><div class="scr__bas"><button class="btn btn--discret" data-action="ramadan">Retour</button></div></div>`, 'ram-nouveaux');
}

/** Lignes du menu de l'écran Ramadan. */
export function menuPlus({ L, cal, N }) {
  const R = ramadanJours();
  if (!R) return `<div class="note">${esc(ERREUR || 'Ramadans jour par jour : en préparation sur le Drive (script version 9).')}</div>`;
  const M = C.magasin(R), F = cal && L.length ? C.calendrierCommandes(L, cal) : [];
  return `<div class="ram-menu">
    ${ligneBtn('ram-magasin', '', 'courbe', 'Le magasin jour par jour', `Démarre ${M.demarre < 0 ? `${-M.demarre} jours avant` : 'au 1er jour'} · 3 premiers jours ${signe(M.moyenne.premiers)} · 10 derniers ${signe(M.moyenne.derniers)}`)}
    ${cal && L.length ? ligneBtn('ram-cal', '', 'agenda', `Calendrier de commande ${cal.annee}`, `${F.length} fournisseur${F.length > 1 ? 's' : ''} · ${euros(Math.round(F.reduce((s, f) => s + f.budget, 0)))} au prix d'achat`) : ''}
    ${cal && L.length ? ligneBtn('ram-xlsx', 'data-f="*"', 'import', 'Aide de vente (Excel)', 'Plus haut des Ramadans, année, prix d\'achat, par fournisseur') : ''}
    ${N ? ligneBtn('ram-nouveaux', '', 'info', `Nouveaux produits à tester (${N.length})`, 'Arrivés depuis le dernier Ramadan') : ''}
  </div>`;
}

/** Actions de ces écrans. ctx : { L, cal, R, N, depuis, ajoutes, ajouter(e, qte, raison) }. */
export async function actionPlus(a, b, nav, ctx) {
  if (a === 'ram-mag-an') { anMag = +b.dataset.an; ecranMagasin(nav, ctx.cal); return true; }
  if (a === 'ram-magasin') { ecranMagasin(nav, ctx.cal); return true; }
  if (a === 'ram-recharger') { await majRJ({ forcer: true }); if (ramadanJours()) ecranMagasin(nav, ctx.cal); else ecranAttente(nav); return true; }
  if (a === 'ram-produit') { const y = ctx.L.find(z => z.o.e === b.dataset.e); if (y) ecranProduit(nav, y, b.dataset.retour || 'ramadan'); return true; }
  if (a === 'ram-cal') { if (ctx.cal) ecranCalendrier(nav, ctx.L, ctx.cal); return true; }
  if (a === 'ram-four') { ecranFournisseur(nav, ctx.L, ctx.cal, b.dataset.f || ''); return true; }
  if (a === 'ram-nouveaux') { ecranNouveaux(nav, ctx.N || [], ctx.depuis, ctx.ajoutes); return true; }
  if (a === 'ram-tester') {
    const n = (ctx.N || []).find(x => x.o.e === b.dataset.e); if (!n) return true;
    const p28 = ctx.p28 ? (ctx.p28.q[n.o.e] || 0) : 0, qte = Math.max(1, Math.round(p28));
    await ctx.ajouter([{ e: n.o.e, lib: n.o.lib, qte, raison: `Ramadan : nouveau produit à tester (${p28 ? 'comme les 4 dernières semaines' : '1 pour essayer'})` }], () => ecranNouveaux(nav, ctx.N, ctx.depuis, ctx.ajoutes));
    return true;
  }
  if (a === 'ram-xlsx') {
    if (!ctx.R.length || !ctx.cal) { nav.toast('Pas encore de Ramadan reçu'); return true; }
    const { fichier, lignes } = fichierAide(ctx.R, ctx.L, ctx.cal, b.dataset.f);
    await livrer(fichier); nav.toast(`${fichier.name} : ${lignes} produit${lignes > 1 ? 's' : ''}`);
    return true;
  }
  return false;
}
