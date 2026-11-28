// Lot 8 : Mode Ramadan. Le Ramadan avance d'environ 11 jours chaque année : on compare Ramadan à Ramadan (jamais mars à mars),
// grâce à un export Vente PLU par Ramadan passé (données fiables depuis 2023), nommé simplement « RAMADAN 2024 ».
// Prévision = moyenne pondérée des Ramadans passés (le plus récent compte le plus), bornée par la date limite.
// Décision du 23/11/2026 : plus de tendance sur les 4 dernières semaines, seulement les périodes de Ramadan.
import { etat, lire, ecrire, joursVentes, siPeriodeNommee, ventesNF } from './donnees.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { besoinsRamadan, carteExports, brancherBesoins, actionBesoins, jour, fr } from './besoins.js';
import { categorie } from './conseil.js';
import { chargerRJ, majRJ, ramadanJours, indexProduits, menuPlus, actionPlus } from './ramadan-plus.js';
import { produit, commandesProduit, nouveauxATester } from './ramadan-calcul.js';
import { periodeRecente } from './besoins.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DEPUIS = 2023; // données StorePOS fiables
export const MOTS = /DATTE|CHORBA|BRICK|LABEN|LBEN|ELBEN|LEBEN|FRIK|ZLABIA|CHEBAKIA|HALWA|HALVA|VERMICELLE|MSEMEN|DIOUL|SEMOULE|POIS CHICHE|ORGEAT|THE VERT|AMANDE|MIEL|FIGUE|ABRICOT SEC|RAISIN SEC/;
let TABLE = null, ajoutes = new Set(), dernier = [], CTX = null;
async function table() {
  if (!TABLE) { try { TABLE = (await (await fetch(new URL('../donnees/ramadan.json', import.meta.url))).json()).ramadans; } catch (e) { TABLE = []; } }
  return TABLE;
}
const ms = d => new Date(d + 'T12:00').getTime();
// « RAMADAN 2024.xlsx » : du premier jour de jeûne à la veille de l'Aïd de cette année-là.
siPeriodeNommee(async nom => {
  const m = /RAMADAN\D{0,3}(20\d{2})/i.exec(nom); if (!m) return null;
  const r = (await table()).find(x => x.annee === +m[1]); if (!r) return null;
  const au = jour(-1, new Date(r.aid + 'T12:00'));
  return { du: r.debut, au, jours: Math.round((ms(au) - ms(r.debut)) / 864e5) + 1 };
});
/** Prochain Ramadan (celui en cours compte), et les Ramadans passés depuis 2023. */
export async function calendrier() {
  const T = await table(), auj = jour(0);
  const prochain = T.find(r => r.aid > auj) || null;
  const passes = T.filter(r => r.annee >= DEPUIS && r.aid <= auj);
  const dans = prochain ? Math.ceil((ms(prochain.debut) - ms(auj)) / 864e5) : null;
  return { prochain, passes, dans };
}
/** Tuile de l'accueil : dans les 90 jours avant le début (les commandes se préparent en janvier) et pendant le mois. */
export const JOURS_TUILE = 90;
export async function tuileRamadan() {
  const { prochain, dans } = await calendrier();
  if (!prochain || dans > JOURS_TUILE) return '';
  const txt = dans > 0 ? `Dans ${dans} jour${dans > 1 ? 's' : ''}` : 'C\'est le Ramadan';
  return `<button class="tuile tuile--ramadan" data-action="ramadan">${icone('agenda')}<div><b>Préparer le Ramadan ${prochain.annee}</b><span>${txt} · ${dans > 30 ? 'prépare tes commandes' : 'ta liste est prête'}</span></div></button>`;
}

/** Prévision pour un produit. R : [{annee, periode}] (périodes de Ramadan reçues). */
export function prevoir(o, R, duree = 30) {
  const pts = R.map((r, i) => ({ annee: r.annee, q: r.periode.q[o.e] || 0, j: r.periode.jours, w: i + 1 }));
  if (!pts.length) return null;
  const parJourR = pts.reduce((t, p) => t + p.w * p.q / p.j, 0) / pts.reduce((t, p) => t + p.w, 0);
  const an = (o.q || 0) / joursVentes();
  const uplift = an > 0 ? parJourR / an : (parJourR > 0 ? 9 : 0);
  const dernierR = pts[pts.length - 1];
  const prevu = Math.round(parJourR * duree);
  const ref = dernierR.q; // ventes réelles du dernier Ramadan reçu (affichées telles quelles)
  return { pts, parJourR, uplift, prevu, ref, evol: ref > 0 ? Math.round((prevu / ref - 1) * 100) : null };
}

async function ecranRamadan(nav, message = '') {
  const { prochain, passes, dans } = await calendrier();
  const besoins = await besoinsRamadan(passes);
  const R = besoins.filter(b => b.periode).map(b => ({ annee: +b.cle, periode: b.periode }));
  const duree = prochain ? Math.round((ms(prochain.aid) - ms(prochain.debut)) / 864e5) : 30;
  const DLUO = await lire('dluo', {});
  const RJ = ramadanJours();
  let L = [];
  if (R.length) {
    for (const o of Object.values(etat.produits)) {
      const c = categorie(o); if (!c) continue;
      if (o.q === 0) continue; // plus aucune vente depuis un an : produit arrêté, rien à commander
      const x = prevoir(o, R, duree); if (!x || x.prevu < 3) continue;
      if (x.ref === 0) continue; // rien vendu pendant le dernier Ramadan : ce n'est plus un produit du Ramadan
      const mot = MOTS.test(String(o.lib).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
      if (!(x.uplift >= 1.4 || (mot && x.uplift >= 1.1))) continue;
      const dluo = DLUO[o.e] || c.dluo, fois = dluo < duree ? Math.ceil(duree / dluo) : 1;
      const y = { o, c, x, dluo, fois, qte: fois > 1 ? Math.ceil(x.prevu / fois) : x.prevu, cal: prochain };
      // Ramadan approfondi : répartition dans le temps et commandes (première commande puis réassorts selon la date limite)
      if (prochain) { y.P = RJ ? produit(RJ, o.e) : null; y.commandes = commandesProduit(x.prevu, y.P, prochain, dluo); if (y.commandes.length) y.qte = y.commandes[0].qte; }
      L.push(y);
    }
    L.sort((a, b) => b.x.uplift * Math.sqrt(b.x.prevu) - a.x.uplift * Math.sqrt(a.x.prevu));
  }
  dernier = L;
  const derniers = passes.at(-1), depuis = derniers ? derniers.aid : '';
  const N = indexProduits() && depuis ? nouveauxATester({ index: indexProduits(), produits: etat.produits, L, depuis, mots: MOTS, categorie }) : null;
  CTX = { L, cal: prochain, R, N, depuis, ajoutes, p28: await periodeRecente(28), ajouter: (lignes, apres) => ajouterListe(lignes, apres, nav) };
  const annees = R.map(r => r.annee);
  const ligne = y => { const x = y.x, an = x.pts[x.pts.length - 1].annee, l1 = y.commandes && y.commandes[0]; return `<div class="cons-ligne ram-ligne${ajoutes.has(y.o.e) ? ' cons-ligne--ok' : ''}">
      <button class="cons-txt" data-action="ram-produit" data-e="${esc(y.o.e)}"><div class="ligne__titre">${esc(joli(y.o.lib))}</div>
      <div class="ligne__detail">En ${an}, tu as vendu ${x.ref}. Cette année, prévois <b>${x.prevu}</b>${x.evol != null ? ` (${x.evol >= 0 ? '+' : ''}${x.evol} %)` : ''}.</div>
      <div class="ram-histo">${x.pts.map(p => `<span>${p.annee} : ${p.q}</span>`).join('')}<span>× ${(x.uplift).toFixed(1).replace('.', ',')} pendant le Ramadan</span></div>
      ${y.commandes && y.commandes.length > 1 ? `<div class="cons-dluo">Date limite courte : ${y.commandes.length} commandes, la première de ${l1.qte} avant le ${fr(l1.jour)}</div>` : y.fois > 1 && !y.commandes ? `<div class="cons-dluo">Date limite courte : achète ${y.qte} maintenant, puis encore ${y.fois - 1} fois</div>` : ''}</button>
      <div class="cons-qte"><b>${y.qte}</b>${ajoutes.has(y.o.e) ? `<span class="exp-ok">${icone('check', 'cb-ico cb-ico--24')}</span>` : `<button class="btn btn--achat cons-ajout" data-action="ram-ajouter" data-e="${esc(y.o.e)}" aria-label="Ajouter à ma liste">+</button>`}</div></div>`; };
  const bandeau = prochain ? `<div class="ram-entete"><div class="ram-lune"></div><div><div class="ram-quand">${dans > 0 ? `Dans ${dans} jour${dans > 1 ? 's' : ''}` : 'En ce moment'}</div><div class="titre-2">Ramadan ${prochain.annee}</div><div class="note">Du ${fr(prochain.debut)} à l'Aïd le ${fr(prochain.aid)}${prochain.previsionnel ? ' (dates prévues, à confirmer)' : ''}</div></div></div>` : '';
  nav.afficher(`<div class="scr cb" data-ecran="ramadan">${barreMode('achat', 'Ramadan', true)}<div class="scr__corps">
    <h1 class="titre-1">Préparer le Ramadan</h1>
    ${bandeau}
    ${message ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>${message}</span></div>` : ''}
    ${ventesNF() ? (besoins.some(b => !b.periode) ? `<div class="note">Les Ramadans ${besoins.filter(b => !b.periode).map(b => b.cle).join(', ')} arrivent des tickets de caisse : historique en préparation sur le Drive, réessaie dans une heure.</div>` : '') : carteExports(besoins, 'Pour comparer Ramadan à Ramadan')}
    ${R.length || RJ ? menuPlus({ L, cal: prochain, N }) : ''}
    ${R.length ? `<div class="note">L'appli a mémorisé tes Ramadans ${annees.length > 1 ? annees.slice(0, -1).join(', ') + ' et ' + annees.at(-1) : annees[0]}. Elle compare Ramadan à Ramadan, le plus récent comptant le plus, et respecte les dates limites. Touche un produit pour voir ses ventes jour par jour.</div>
      <h2 class="titre-2">Produits du Ramadan <span class="note">(${L.length})</span></h2>
      ${L.length ? L.slice(0, 60).map(ligne).join('') : '<div class="carte"><div class="note">Aucun produit ne vend nettement plus pendant le Ramadan dans les exports reçus.</div></div>'}` : ''}
  </div><div class="scr__bas">
    ${L.length ? `<button class="btn btn--principal btn--achat" data-action="ram-tout">Tout ajouter à ma liste (${L.slice(0, 60).filter(y => !ajoutes.has(y.o.e)).length})</button>` : ''}
    <button class="btn btn--discret" data-action="mode" data-mode="achat">Retour</button></div></div>`, 'ramadan');
  brancherBesoins(() => ecranRamadan(nav), nav.toast);
}

const sauverListe = () => Promise.all([ecrire('liste', etat.liste), ecrire('listeSupprimes', etat.listeSupprimes), ecrire('listeAEnvoyer', true)]);
/** Ajoute des lignes à la liste d'achat, avec « Annuler » pendant 6 secondes. */
async function ajouterListe(lignes, apres, nav) {
  const avant = etat.liste.slice(), avantA = new Set(ajoutes);
  for (const x of lignes) {
    const i = etat.liste.findIndex(l => l.e === x.e), l = { ...x, date: new Date().toISOString() };
    if (i >= 0) etat.liste[i] = l; else etat.liste.push(l); delete etat.listeSupprimes[x.e]; ajoutes.add(x.e);
  }
  await sauverListe(); nav.sync && nav.sync(); await apres();
  nav.toast(lignes.length > 1 ? `${lignes.length} produits du Ramadan ajoutés à ta liste` : `${lignes[0].qte} × ${joli(lignes[0].lib)} ajouté`, async () => { etat.liste = avant; ajoutes.clear(); for (const e of avantA) ajoutes.add(e); await sauverListe(); apres(); });
}
let premiere = true;
export async function actionRamadan(a, b, nav) {
  if (a === 'besoins-drive' && document.querySelector('.scr[data-ecran="ramadan"]')) return actionBesoins(a, b, () => ecranRamadan(nav), nav.toast);
  if (a !== 'ramadan' && !a.startsWith('ram-')) return false;
  if (a === 'ramadan') {
    ajoutes = new Set(etat.liste.map(l => l.e));
    if (premiere) { premiere = false; await chargerRJ(); }
    await ecranRamadan(nav);
    // les Ramadans jour par jour arrivent du script (une fois par jour au plus) : l'écran se redessine s'il est encore ouvert
    majRJ().then(ok => { if (ok && document.querySelector('.scr[data-ecran="ramadan"]')) ecranRamadan(nav); }).catch(() => {});
    return true;
  }
  if (a === 'ram-ajouter' || a === 'ram-tout') {
    const L = a === 'ram-tout' ? dernier.slice(0, 60).filter(y => !ajoutes.has(y.o.e)) : dernier.filter(y => y.o.e === b.dataset.e);
    if (!L.length) return true;
    await ajouterListe(L.map(y => ({ e: y.o.e, lib: y.o.lib, qte: y.qte, raison: y.commandes && y.commandes.length ? `Ramadan : ${y.commandes.length > 1 ? 'première commande' : 'commande'}, à recevoir avant le ${fr(y.commandes[0].jour)} (${y.x.prevu} prévus sur le mois)` : `Ramadan : ${y.x.prevu} prévus sur le mois` })), () => ecranRamadan(nav), nav);
    return true;
  }
  if (CTX && await actionPlus(a, b, nav, CTX)) return true;
  return false;
}
