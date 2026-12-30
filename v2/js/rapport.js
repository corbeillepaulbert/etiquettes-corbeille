// Rapport du matin (semaine 49, partie 4) : un écran qui se lit en 30 secondes, ouvert depuis la carte « Ventes à jour au … ».
// Calculé une fois par jour à la synchronisation (gérant), à partir des tickets de caisse (ventesJours sur 35 jours, indexProduits),
// puis gardé sur l'appareil : il reste lisible hors ligne. Les calculs sont dans rapport-calcul.js.
import { blocRuptures } from './ruptures.js';
import { etat, lire, ecrire, sauverListe } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes, caJoursNF } from './ventes.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import * as C from './rapport-calcul.js';
import { garderIndex, lignesSuivi } from './suivi.js';
import { trierParClasse, pastilleABC, classeDe, ligneABC } from './abc.js';
import { lignesPilotage } from './pilotage.js';
import { ligneCrees } from './crees-ecran.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const date = d => new Date(C.versIso(d) + 'T12:00');
const jourLong = d => date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const jourSemaine = d => date(d).toLocaleDateString('fr-FR', { weekday: 'long' });
const court = d => `${d.slice(6, 8)}/${d.slice(4, 6)}`;
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const entier = x => `${Math.round(x).toLocaleString('fr-FR')}\u00a0€`;
const nb = q => (Math.round(q * 10) / 10).toLocaleString('fr-FR');
const signe = n => n == null ? '' : `${n >= 0 ? '+' : ''}${n}\u00a0%`;
const ecartHtml = n => n == null ? '' : ` <span class="rap-ecart ${n >= 0 ? 'rap-ecart--plus' : 'rap-ecart--moins'}">${signe(n)}</span>`;
const kg = (x, q) => x.kg ? `${nb(q)} kg` : nb(q); // produit vendu au poids : quantité en kilos
const qte = (x, q, mot = 'vendus') => x.kg ? `${nb(q)} kg` : q <= 0 && mot === 'vendus' ? 'aucune vente' : `${nb(q)} ${q > 1 ? mot : mot.replace(/s$/, '')}`;

let RAP = null, ERREUR = '', ajoutes = new Set();
export async function chargerRapport() { RAP = await lire('rapportMatin', null); }
export const rapport = () => RAP;

/** Calcul du jour (gérant, en ligne) : une fois par dernier jour complet, ou de nouveau si le détail par produit manquait. */
export async function majRapport({ forcer = false } = {}) {
  const info = infoVentes();
  if (!estAdmin() || !navigator.onLine || !info || !info.au) return false;
  const nProduits = Object.keys(etat.produits).length;
  const aRefaire = !RAP || RAP.au !== C.versCompact(info.au) || (!RAP.detail && Date.now() - RAP.calcule >= 3 * 3600e3) || (!RAP.nProduits && nProduits > 0);
  if (!forcer && !aRefaire) return false;
  const au = C.versCompact(info.au), du = C.dec(au, -(C.JOURS_DETAIL - 1));
  let jours = null, index = null; ERREUR = '';
  try {
    const r = await appel('ventesJours', { du: C.versIso(du), au: info.au });
    if (r && r.ok && !(r.enAttente || []).length) jours = r.jours;
    else ERREUR = r && r.ok ? 'Les tickets de ce mois sont encore en préparation.' : 'Le script doit être en version 9 (Réglages → Tester la connexion).';
    const i = await appel('indexProduits');
    if (i && i.ok && i.pret) { index = i.index; await garderIndex(i); }
  } catch (x) { ERREUR = `Drive : ${x.message}`; }
  const r = C.calculerRapport({ caJours: caJoursNF(), jours, index, produits: etat.produits, au });
  if (!r.magasin) return false;
  RAP = { ...r, calcule: Date.now(), erreur: ERREUR, nProduits };
  await ecrire('rapportMatin', RAP);
  console.info(`[V2/Rapport] ${au} · ${r.ruptures.length} rupture(s), ${r.nouveautes.length} nouveauté(s)${jours ? '' : ' · sans détail par produit'}`);
  return true;
}

/** La ligne sous la carte des ventes de l'accueil. */
export function ligneRapport() {
  if (!RAP || !RAP.magasin) return '';
  const texte = C.resumeLigne(RAP) || 'Le rapport du matin';
  const fort = RAP.ruptures.length > 0;
  return `<button class="ligne rap-resume" data-action="rapport" style="border:0;font:inherit;text-align:left;width:100%">
    <div class="ligne__ico${fort ? ' rap-ico--alerte' : ''}">${icone(fort ? 'alerte' : 'courbe')}</div>
    <div class="ligne__txt"><div class="ligne__titre">${esc(texte)}</div><div class="ligne__detail">Rapport du matin</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}

// ---------- l'écran ----------
function carteJour(m) {
  const j = m.jour;
  return `<div class="carte rap-carte">
    <div class="note">${esc(jourLong(j.date))} (dernier jour complet)</div>
    <div class="rap-ca">${euros(j.ca)}</div>
    <div class="note fort">${j.clients} client${j.clients > 1 ? 's' : ''}${j.panier ? ` · panier moyen ${euros(j.panier)}` : ''}</div>
    <div class="infos">
      ${j.n1 ? `<div class="info"><span>${esc(jourSemaine(j.date))} il y a un an (${court(j.n1.date)})</span><b>${euros(j.n1.ca)}${ecartHtml(j.n1.ecart)}</b></div>` : '<div class="info"><span>Il y a un an</span><b>—</b></div>'}
      ${j.s4 ? `<div class="info"><span>Moyenne des ${j.s4.n} ${esc(jourSemaine(j.date))}s d'avant</span><b>${euros(j.s4.ca)}${ecartHtml(j.s4.ecart)}</b></div>` : ''}
      ${j.n1 || j.s4 ? `<div class="info"><span>Clients</span><b>${j.n1 ? `${j.n1.clients} il y a un an` : ''}${j.n1 && j.s4 ? ' · ' : ''}${j.s4 ? `${j.s4.clients} d'habitude` : ''}</b></div>` : ''}
    </div></div>`;
}
function carteSemaine(m) {
  const s = m.semaine;
  return `<div class="carte rap-carte">
    <div class="note">7 derniers jours, du ${court(s.du)} au ${court(s.au)}</div>
    <div class="rap-ca">${entier(s.ca)}</div>
    <div class="note fort">${s.clients} clients${s.panier ? ` · panier moyen ${euros(s.panier)}` : ''}</div>
    <div class="infos">
      <div class="info"><span>Les mêmes jours il y a un an</span><b>${s.n1 ? `${entier(s.n1.ca)}${ecartHtml(s.n1.ecart)}` : '—'}</b></div>
      <div class="info"><span>Moyenne des 4 semaines d'avant</span><b>${s.s4 ? `${entier(s.s4.ca)}${ecartHtml(s.s4.ecart)}` : '—'}</b></div>
    </div></div>`;
}
const dansListe = e => ajoutes.has(e) || etat.liste.some(l => l.e === e);
function ligneRupture(x) {
  return `<div class="ligne rap-ligne"><div class="ligne__txt"><div class="ligne__titre">${pastilleABC(x.e)} ${esc(joli(x.lib))}</div>
    <div class="ligne__detail">${classeDe(x.e) === 'A' ? '<b>Indispensable</b> · ' : ''}Plus vendu depuis ${x.silence} jours d'ouverture (dernière vente le ${court(x.depuis)}) · avant : vendu ${x.part}\u00a0% des jours, ${qte(x, x.parJour, 'par jour')}${x.caJour ? ` · ≈\u00a0${euros(x.caJour)} par jour` : ''}</div></div>
    <div class="cons-qte">${dansListe(x.e) ? `<span class="exp-ok">${icone('check', 'cb-ico cb-ico--24')}</span>` : `<button class="btn btn--achat cons-ajout" data-action="rap-ajouter" data-e="${esc(x.e)}" aria-label="Ajouter à ma liste d'achat">+</button>`}</div></div>`;
}
function ligneMouvement(x, haut) {
  const note = x.remplace ? ` · sans doute le nouveau code-barres de ${esc(joli(x.remplace))}` : x.remplacePar ? ` · sans doute passé sur un nouveau code-barres (${esc(joli(x.remplacePar))})` : '';
  return `<div class="ligne rap-ligne"><div class="ligne__txt"><div class="ligne__titre">${esc(joli(x.lib))}</div>
    <div class="ligne__detail">${qte(x, x.q7)} en 7 jours, ${kg(x, x.base)} par semaine d'habitude${note}</div></div>
    <b class="rap-euros ${haut ? 'rap-ecart--plus' : 'rap-ecart--moins'}">${x.euros >= 0 ? '+' : '−'}${entier(Math.abs(x.euros))}</b></div>`;
}
function ligneNouveau(x) {
  const der = x.silence === 0 ? 'vendu le dernier jour' : `plus vendu depuis ${x.silence} jour${x.silence > 1 ? 's' : ''} d'ouverture`;
  return `<div class="ligne rap-ligne"><div class="ligne__txt"><div class="ligne__titre">${esc(joli(x.lib))}</div>
    <div class="ligne__detail">Première vente le ${court(x.premiere)} · ${qte(x, x.q)}, vendu ${x.joursVendus} jour${x.joursVendus > 1 ? 's' : ''} sur ${x.joursOuverts} · ≈\u00a0${kg(x, x.parSemaine)} par semaine · ${der}${x.remplace ? ` · sans doute le nouveau code-barres de ${esc(joli(x.remplace))}` : ''}</div></div></div>`;
}
const section = (titre, explication, corps) => `<h2 class="titre-3">${titre}</h2>${explication ? `<div class="note" style="margin-top:-8px">${explication}</div>` : ''}${corps}`;

export function ecranRapport(nav) {
  const R = RAP;
  if (!R || !R.magasin) {
    nav.afficher(`<div class="scr cb" data-ecran="rapport">${barreMode('magasin', 'Rapport', true)}<div class="scr__corps">
      <h1 class="titre-1">Rapport du matin</h1>
      ${ligneCrees()}
      ${blocRuptures('Rayons vides signalés par l\'équipe')}
      <div class="carte"><div class="titre-2">Pas encore de rapport.</div><div class="note" style="margin-top:8px">Il se calcule tout seul quand les ventes des tickets de caisse arrivent (appareil du gérant, avec le réseau).</div></div>
    </div><div class="scr__bas">${navigator.onLine && estAdmin() ? '<button class="btn btn--principal" data-action="rap-recalculer">Calculer maintenant</button>' : ''}<button class="btn btn--secondaire" data-action="accueil">Retour à l'accueil</button></div></div>`, 'rapport');
    return;
  }
  const A = C.alertes({ ...R, ruptures: trierParClasse(R.ruptures) }, joli), aAjouter = R.ruptures.filter(x => !dansListe(x.e));
  const html = `<div class="scr cb" data-ecran="rapport">${barreMode('magasin', 'Rapport', true)}
  <div class="scr__corps">
    <h1 class="titre-1">Rapport du matin</h1>
    <div class="note" style="margin-top:-12px">Ventes à jour au ${esc(jourLong(R.au))}</div>
    ${ligneCrees()}
    ${blocRuptures('Rayons vides signalés par l\'équipe')}
    ${A.length ? `<div class="rap-alertes">${A.map(a => `<div class="rap-alerte rap-alerte--${a.ton}">${icone(a.ton === 'succes' ? 'courbe' : 'alerte', 'cb-ico cb-ico--24')}<span>${esc(a.texte)}</span></div>`).join('')}</div>` : ''}
    ${section('Le magasin', '', carteJour(R.magasin) + carteSemaine(R.magasin))}
    ${!R.detail ? `<div class="carte"><div class="note">${esc(R.erreur || 'Le détail par produit n\'est pas encore prêt.')} Les ruptures, les hausses, les baisses et les nouveautés arriveront à la prochaine synchronisation.</div></div>` : `
    ${section('Ruptures probables', 'Vendus presque tous les jours, plus vendus depuis 3 jours d\'ouverture ou plus. Les indispensables (A) d\'abord. Regarde le rayon et la réserve.',
      R.ruptures.length ? trierParClasse(R.ruptures).map(ligneRupture).join('') : '<div class="carte"><div class="note">Aucune : les produits vendus tous les jours se vendent encore.</div></div>')}
    ${R.remplaces && R.remplaces.length ? `<div class="note">Sans doute un nouveau code, pas une rupture : ${R.remplaces.map(x => `${esc(joli(x.lib))} → ${esc(joli(x.remplacePar))}`).join(' ; ')}.</div>` : ''}
    ${section('Ce qui monte', '7 derniers jours contre les 4 semaines d\'avant (seulement les écarts nets, pas le hasard).',
      R.hausses.length ? R.hausses.map(x => ligneMouvement(x, true)).join('') : '<div class="carte"><div class="note">Aucun produit en nette hausse.</div></div>')}
    ${section('Ce qui baisse', '',
      R.baisses.length ? R.baisses.map(x => ligneMouvement(x, false)).join('') : '<div class="carte"><div class="note">Aucun produit en nette baisse.</div></div>')}
    ${section('Nouveaux produits à surveiller', 'Première vente il y a moins de 30 jours.',
      R.nouveautes.length ? R.nouveautes.map(ligneNouveau).join('') : '<div class="carte"><div class="note">Aucun nouveau produit vendu ce mois-ci.</div></div>')}`}
    ${estAdmin() ? section('Pour aller plus loin', '', lignesPilotage() + ligneABC() + lignesSuivi()) : ''}
    <div class="note">Calculé le ${new Date(R.calcule).toLocaleDateString('fr-FR')} à ${new Date(R.calcule).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}, à partir des tickets de caisse. Un jour sans clôture compte comme un jour fermé.</div>
  </div>
  <div class="scr__bas">
    ${aAjouter.length ? `<button class="btn btn--principal btn--achat" data-action="rap-tout">Ajouter à ma liste d'achat (${aAjouter.length})</button>` : ''}
    <button class="btn ${aAjouter.length ? 'btn--secondaire' : 'btn--principal'}" data-action="accueil">Retour à l'accueil</button>
  </div></div>`;
  nav.afficher(html, 'rapport');
}

/** Quantité proposée : une semaine de ventes habituelles, au moins 1. */
const quantite = x => Math.max(1, Math.ceil(x.parJour * 7));
async function ajouter(nav, L) {
  if (!L.length) return;
  const avant = etat.liste.slice(), avantS = { ...etat.listeSupprimes }, avantA = new Set(ajoutes);
  for (const x of L) {
    const i = etat.liste.findIndex(y => y.e === x.e);
    const l = { e: x.e, lib: x.lib, qte: quantite(x), raison: `rupture probable · plus vendu depuis ${x.silence} jours d'ouverture`, date: new Date().toISOString() };
    if (i >= 0) etat.liste[i] = l; else etat.liste.push(l);
    delete etat.listeSupprimes[x.e]; ajoutes.add(x.e);
  }
  await sauverListe(); nav.sync && nav.sync(); ecranRapport(nav);
  nav.toast(L.length > 1 ? `${L.length} produits ajoutés à ta liste d'achat` : `${quantite(L[0])} × ${joli(L[0].lib)} ajouté à ta liste`, async () => {
    etat.liste = avant; etat.listeSupprimes = avantS; ajoutes = avantA; await sauverListe(); ecranRapport(nav);
  });
}

export async function actionRapport(a, b, nav) {
  if (a !== 'rapport' && !a.startsWith('rap-')) return false;
  if (a === 'rapport') { ecranRapport(nav); return true; }
  if (a === 'rap-ajouter') { await ajouter(nav, (RAP?.ruptures || []).filter(x => x.e === b.dataset.e)); return true; }
  if (a === 'rap-tout') { await ajouter(nav, (RAP?.ruptures || []).filter(x => !dansListe(x.e))); return true; }
  if (a === 'rap-recalculer') { b.disabled = true; b.textContent = 'Calcul en cours…'; await majRapport({ forcer: true }); ecranRapport(nav); return true; }
  return false;
}
