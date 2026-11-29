// Lot 7, partie 2a : écran du gérant pendant l'inventaire, onglets Écarts, Oublis et Journal (l'onglet Zones est dans inventaire.js).
// Une décision (« Garder 18 », « Faire recompter ») est une ligne de plus, envoyée comme un comptage : rien n'est écrasé,
// et « Annuler » reste possible 6 secondes. Les prix d'achat et le stock de référence ne quittent jamais ce téléphone.
import { etat } from './donnees.js';
import { joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { toutesLignes, zones, ajouterDecision } from './comptage.js';
import { ecartsRecomptage, loinDeLaReference, aRecompter, oublis, journal, FIN } from './inv-calcul.js';
import { reference } from './inv-ref.js';
import { trierParClasse, pastilleABC } from './abc.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nom = e => joli(etat.produits[e]?.lib || '') || e;
const titre = e => `${pastilleABC(e)} ${esc(nom(e))}`; // A = indispensable : à recompter en premier
const zoneNom = id => id ? ((zones().find(z => z.id === id) || {}).nom || id) : 'partout';
const heure = t => new Date(t).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const nb = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;
let ONGLET = 'zones', FILTRE = { z: '', qui: '' }, VOIR = { oublis: 40, journal: 60 };
export const onglet = () => ONGLET;

/** Ce qu'il faut pour les badges des onglets et les listes. */
function calculer() {
  const L = toutesLignes(), R = reference() || { ref: {}, vendus24: [] };
  return { L, R, ecarts: ecartsRecomptage(L), loin: loinDeLaReference(L, R.ref), attente: aRecompter(L), oubl: oublis(L, R.vendus24, R.ref, etat.produits) };
}

export function barreOnglets() {
  const c = calculer(), n = c.ecarts.length + c.loin.filter(x => !x.enCours).length;
  const o = [['zones', 'Zones', ''], ['ecarts', 'Écarts', n], ['oublis', 'Oublis', c.oubl.length], ['journal', 'Journal', '']];
  return `<div class="inv-onglets" role="tablist">${o.map(([k, t, b]) => `<button class="inv-on${ONGLET === k ? ' inv-on--actif' : ''}" role="tab" aria-selected="${ONGLET === k}" data-action="invg-onglet" data-o="${k}">${t}${b !== '' ? ` <b>${b}</b>` : ''}</button>`).join('')}</div>`;
}

const btn = (txt, attrs, cls = 'btn--secondaire') => `<button class="btn ${cls}" ${attrs}>${txt}</button>`;
const refTxt = (e, R) => { const q30 = R.q30?.[e], q365 = R.q365?.[e]; return q30 != null || q365 != null ? ` (30 jours : ${Math.round(q30 || 0)}, mois moyen : ${Math.round((q365 || 0) / 12)})` : ''; };

function contenuEcarts(c) {
  const { ecarts, loin, attente, R } = c;
  const carteRecompte = r => {
    const vals = [...new Set(Object.values(r.parQui))].sort((a, b) => b - a).slice(0, 3);
    return `<div class="carte inv-ecart"><div><div class="titre-3" style="overflow-wrap:anywhere">${titre(r.e)}</div>
      <div class="note">${esc(zoneNom(r.z))} : ${Object.entries(r.parQui).map(([q, v]) => `${esc(q)} ${v}`).join(', ')}</div></div>
      <div class="inv-choix">${vals.map(v => btn(`Garder ${v}`, `data-action="invg-garder" data-e="${esc(r.e)}" data-z="${esc(r.z)}" data-q="${v}"`)).join('')}
      ${btn('Faire recompter', `data-action="invg-recompter" data-e="${esc(r.e)}" data-z="${esc(r.z)}"`, 'btn--discret')}</div></div>`;
  };
  const carteLoin = x => `<div class="carte inv-ecart"><div><div class="titre-3" style="overflow-wrap:anywhere">${titre(x.e)}</div>
      <div class="note">Compté ${x.q} · référence ${x.ref}${esc(refTxt(x.e, R))}</div>
      <div class="note">${x.sens === 'peu' ? 'Très en dessous' : 'Très au-dessus'} · ${x.zones.map(z => esc(zoneNom(z))).join(', ')}${x.enCours ? ' · <b>envoyé à recompter</b>' : ''}</div></div>
      <div class="inv-choix">${btn(`Garder ${x.q}`, `data-action="invg-ok" data-e="${esc(x.e)}" data-q="${x.q}"`)}
      ${x.enCours ? '' : btn('Faire recompter', `data-action="invg-recompter" data-e="${esc(x.e)}" data-z="${esc(x.zones.length === 1 ? x.zones[0] : '')}"`, 'btn--discret')}</div></div>`;
  // priorité de recomptage : les indispensables (A) d'abord, puis l'écart en euros au prix d'achat
  const loinTries = trierParClasse(loin.slice().sort((a, b) => Math.abs(b.ref - b.q) * (etat.produits[b.e]?.pa0 || 1) - Math.abs(a.ref - a.q) * (etat.produits[a.e]?.pa0 || 1)));
  return `<h2 class="titre-3">Recomptages différents · ${ecarts.length}</h2>
    ${trierParClasse(ecarts).map(carteRecompte).join('') || '<div class="note">Aucun : chaque recomptage tombe juste.</div>'}
    <h2 class="titre-3">Loin du stock de référence · ${loin.length}</h2>
    <div class="note">Les indispensables (A) d'abord : ce sont eux qu'il ne faut pas laisser faux. Référence = ventes des 30 derniers jours ou mois moyen sur 12 mois, le plus haut des deux${R.au ? `, tickets jusqu'au ${esc(R.au.split('-').reverse().join('/'))}` : ''}. Le produit est peut-être aussi dans une sous-zone pas encore finie.</div>
    ${loinTries.slice(0, 80).map(carteLoin).join('') || '<div class="note">Rien de très loin pour l\'instant.</div>'}
    ${attente.length ? `<h2 class="titre-3">En attente de recomptage · ${attente.length}</h2>${attente.map(a => `<div class="info"><span>${esc(nom(a.e))}</span><b class="note">${esc(zoneNom(a.z))} · ${esc(heure(a.t))}</b></div>`).join('')}` : ''}`;
}

function contenuOublis(c) {
  const { oubl, R, attente } = c, cherche = new Set(attente.filter(a => !a.z).map(a => a.e));
  const total = oubl.reduce((s, x) => s + (x.valeur || 0), 0);
  return `<div class="carte" style="display:grid;gap:4px"><div class="titre-2">${nb(oubl.length, 'produit')} jamais scanné${oubl.length > 1 ? 's' : ''}</div>
      <div class="note">Vendus ces 24 derniers mois${R.source === 'export' ? ' (ici : 12 mois, export Vente PLU, les tickets de caisse ne sont pas encore prêts)' : ''}, à compter, et aucune sous-zone ne les a scannés. Les indispensables (A) d'abord, puis les plus chers au prix d'achat${total ? ` : environ ${euros(Math.round(total))} de stock de référence` : ''}.</div></div>
    ${trierParClasse(oubl).slice(0, VOIR.oublis).map(x => `<div class="ligne inv-ligne"><div class="ligne__txt"><div class="ligne__titre">${titre(x.e)}</div><div class="ligne__detail">référence ${x.ref}${x.valeur != null ? ` · ≈ ${euros(x.valeur)}` : ' · prix d\'achat inconnu'}</div></div>
      ${cherche.has(x.e) ? '<span class="note fort">À chercher</span>' : btn('Faire chercher', `data-action="invg-recompter" data-e="${esc(x.e)}" data-z=""`)}</div>`).join('')}
    ${oubl.length > VOIR.oublis ? btn(`Voir ${Math.min(40, oubl.length - VOIR.oublis)} de plus`, 'data-action="invg-plus" data-k="oublis"', 'btn--discret') : ''}
    <div class="note">« Faire chercher » le met en tête de l'écran des inventoristes, sans son prix.</div>`;
}

function contenuJournal(c) {
  const sous = zones().filter(z => z.parent), qui = [...new Set(c.L.map(l => l.qui).filter(Boolean))].sort();
  const J = journal(c.L, FILTRE);
  const puce = (k, v, t) => `<button class="inv-puce${FILTRE[k] === v ? ' inv-puce--actif' : ''}" data-action="invg-filtre" data-k="${k}" data-v="${esc(v)}">${esc(t)}</button>`;
  const ligne = l => {
    let quoi;
    if (l.e === FIN) quoi = `a fini ${esc(zoneNom(l.z))}`;
    else if (l.dec === 'garder') quoi = `décision : garder ${l.q} · ${esc(nom(l.e))}`;
    else if (l.dec === 'ok') quoi = `décision : ${l.q} accepté · ${esc(nom(l.e))}`;
    else if (l.dec === 'recompter') quoi = `${l.z ? 'à recompter' : 'à chercher'} · ${esc(nom(l.e))}`;
    else quoi = `<span${l.corrigeePar ? ' class="inv-barre"' : ''}>${l.q}</span>${l.corrigeePar ? ` → ${l.corrigeeEn} (${esc(l.corrigeePar)})` : ''} · ${esc(nom(l.e))}${l.rem ? ' · correction' : ''}`;
    return `<div class="ligne inv-ligne"><div class="ligne__txt"><div class="ligne__titre" style="overflow-wrap:anywhere">${quoi}</div><div class="ligne__detail">${esc(l.qui || '')} · ${esc(zoneNom(l.z))} · ${esc(heure(l.t))}</div></div></div>`;
  };
  return `<div class="inv-puces">${puce('z', '', 'Toutes les sous-zones')}${sous.map(z => puce('z', z.id, z.nom)).join('')}</div>
    <div class="inv-puces">${puce('qui', '', 'Tout le monde')}${qui.map(q => puce('qui', q, q)).join('')}</div>
    <div class="note">${nb(J.length, 'ligne')}, les plus récentes d'abord. Une quantité barrée a été corrigée.</div>
    ${J.slice(0, VOIR.journal).map(ligne).join('')}
    ${J.length > VOIR.journal ? btn('Voir 60 de plus', 'data-action="invg-plus" data-k="journal"', 'btn--discret') : ''}`;
}

/** Grand écran : les écarts, à droite du suivi par zone. */
export const contenuEcartsSeul = () => contenuEcarts(calculer());

/** Contenu de l'onglet ouvert (hors Zones). */
export function contenuOnglet() {
  const c = calculer();
  if (ONGLET === 'ecarts') return contenuEcarts(c);
  if (ONGLET === 'oublis') return contenuOublis(c);
  if (ONGLET === 'journal') return contenuJournal(c);
  return '';
}

/** Actions des onglets ; `redessiner` refait l'écran du gérant. */
export async function actionOnglets(a, b, nav, redessiner) {
  if (!a.startsWith('invg-')) return false;
  const d = b.dataset;
  if (a === 'invg-onglet') { ONGLET = d.o; redessiner(); return true; }
  if (a === 'invg-filtre') { FILTRE[d.k] = d.v; VOIR.journal = 60; redessiner(); return true; }
  if (a === 'invg-plus') { VOIR[d.k] += d.k === 'journal' ? 60 : 40; redessiner(true); return true; }
  const decider = async (l, texte) => {
    const x = await ajouterDecision(l); redessiner(true);
    nav.toast(texte, async () => { await ajouterDecision({ e: x.e, q: 0, z: x.z, ann: x.id }); redessiner(true); });
  };
  if (a === 'invg-garder') { await decider({ e: d.e, q: parseInt(d.q, 10) || 0, z: d.z, dec: 'garder' }, `${nom(d.e)} : ${d.q} gardé`); return true; }
  if (a === 'invg-ok') { await decider({ e: d.e, q: parseInt(d.q, 10) || 0, z: '', dec: 'ok' }, `${nom(d.e)} : ${d.q} accepté`); return true; }
  if (a === 'invg-recompter') { await decider({ e: d.e, q: 0, z: d.z || '', dec: 'recompter' }, d.z ? `${nom(d.e)} : à recompter (${zoneNom(d.z)})` : `${nom(d.e)} : à chercher partout`); return true; }
  return false;
}
