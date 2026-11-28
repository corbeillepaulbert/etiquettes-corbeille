// Lot 7, partie 2b : rapport d'étape, clôture recalée, fichier de comptage pour StorePOS et feuilles QR des sous-zones.
// Tout se calcule sur le téléphone du gérant ; les prix d'achat et les ventes ne partent jamais chez les inventoristes.
// Rien n'est écrasé : la clôture est un enregistrement de plus, et la fermeture de l'inventaire attend 6 secondes (« Annuler »).
import { etat, lire, ecrire, lirePeriodes, importerFichier } from './donnees.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { appel, appelInv } from './drive.js';
import { toutesLignes, zones, inventaireCourant, synchroniser, arreter, enAttente } from './comptage.js';
import { ecartsRecomptage, aRecompter, avancement } from './inv-calcul.js';
import { reference } from './inv-ref.js';
import { achatsLus, chargerAchats } from './achats-lus.js';
import { recaler, lignesFichier, rapportEtape, valeurAchat, jourDe, decaler, joursComptage } from './inv-cloture.js';
import { lecture } from './lectures.js';
import { nomFournisseur } from './atraiter.js';
import { fournisseursCaisse } from './fournisseurs.js';
import * as IMP from './moteur/import.js';
import { livrer } from './livrer.js';
import { buildPdf } from './moteur/etiquettes.js';
import { dessinerQr } from './qr.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nom = e => joli(etat.produits[e]?.lib || '') || e;
const fr = d => d ? d.split('-').reverse().join('/') : '';
const jourLong = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const nb = (n, mot, pl = mot + 's') => `${n.toLocaleString('fr-FR')} ${n > 1 ? pl : mot}`;
const qte = n => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const aujourdhui = () => jourDe(Date.now());
const barre = t => barreMode('inventaire', t, true);
const bandeau = (t, type = 'alerte') => `<div class="bandeau bandeau--${type}">${icone(type === 'erreur' ? 'alerte' : 'info', 'cb-ico cb-ico--24')}<span>${t}</span></div>`;
const info = (g, d) => `<div class="info"><span>${g}</span><b class="inv-chiffre">${d}</b></div>`;

// ---------- rapport d'étape (le soir ou le matin, au choix du gérant) ----------
const MOMENTS = { soir: { h: 19, mot: 'du soir' }, matin: { h: 7, mot: 'du matin' } };
export async function choixRapport() { return (await lire('invRapport', null)) || { moment: 'soir', vu: '' }; }
/** Le rapport du moment choisi est prêt et pas encore lu (pour l'accueil et l'écran de suivi). */
export async function rapportPret() {
  const inv = inventaireCourant(); if (!inv || inv.ferme) return false;
  const c = await choixRapport(), h = new Date().getHours(), M = MOMENTS[c.moment] || MOMENTS.soir;
  const creneau = c.moment === 'matin' ? (h >= M.h && h < 14) : h >= M.h;
  return creneau && c.vu !== aujourdhui() + c.moment;
}

function factureDeLInventaire(inv) {
  const debut = String(inv.debut || '').slice(0, 10), lues = new Set(achatsLus().map(a => a.driveId).filter(Boolean));
  return F_ELEMENTS().filter(x => (x.date || String(x.cree || '').slice(0, 10)) >= debut)
    .map(x => ({ id: x.id, sup: nomFournisseur(x, fournisseursCaisse()), date: x.date || String(x.cree || '').slice(0, 10), traitee: x.etat === 'traite', lue: lues.has(x.id), montant: lecture(x.id)?.montant }));
}
let F_ELEMENTS = () => [];

export async function ecranRapport(nav) {
  const inv = inventaireCourant(); if (!inv) return false;
  await chargerAchats();
  const c = await choixRapport(); await ecrire('invRapport', { ...c, vu: aujourdhui() + c.moment });
  const R = reference() || { ref: {}, vendus24: [] }, depuis = Date.now() - 864e5;
  const r = rapportEtape({ toutes: toutesLignes(), zones: zones(), produits: etat.produits, ref: R.ref, vendus24: R.vendus24, depuis });
  const fac = factureDeLInventaire(inv), pasLues = fac.filter(f => !f.lue);
  const p = r.progression, signe = n => (n > 0 ? '+' : '') + n.toLocaleString('fr-FR');
  const html = `<div class="scr cb" data-ecran="inv-rapport">${barre('Rapport')}
  <div class="scr__corps">
    <h1 class="titre-1">Rapport d'étape</h1>
    <div class="note">${esc(inv.nom)} · ${new Date().toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>
    <div class="carte" style="display:grid;gap:4px">
      <div class="titre-2">${nb(r.comptes, 'produit compté', 'produits comptés')} sur ${r.attendus.toLocaleString('fr-FR')}</div>
      <div class="inv-barre-av"><div style="width:${r.attendus ? Math.min(100, Math.round(r.comptes / r.attendus * 100)) : 0}%"></div></div>
      ${info('Stock compté, au prix d\'achat', `≈ ${euros(Math.round(r.valeur))}`)}
      ${r.sansPrix ? `<div class="note">${nb(r.sansPrix, 'produit compté', 'produits comptés')} sans prix d'achat dans le catalogue (ou inconnu${r.sansPrix > 1 ? 's' : ''} en caisse) : pas dans ce montant.</div>` : ''}
      <div class="note">Estimation avant recalage : quantités comptées × prix d'achat StorePOS.</div>
    </div>
    <div class="carte" style="display:grid;gap:4px"><div class="titre-3">Depuis hier à la même heure</div>
      ${info('Produits comptés', signe(p.comptes))}${info('Valeur comptée', `${p.valeur >= 0 ? '+' : ''}${euros(Math.round(p.valeur))}`)}${info('Sous-zones finies', signe(p.finies))}${info('Comptages et corrections', signe(p.lignes))}</div>
    <div class="carte" style="display:grid;gap:4px"><div class="titre-3">Sous-zones · ${r.finies.length} finie${r.finies.length > 1 ? 's' : ''}, ${r.restantes.length} à finir</div>
      ${r.restantes.map(z => info(esc(z.nom), '<span class="note">à finir</span>')).join('')}${r.finies.map(z => info(esc(z.nom), '<span style="color:var(--succes)">finie</span>')).join('')}</div>
    <div class="carte" style="display:grid;gap:4px"><div class="titre-3">Nouveaux écarts · ${r.nouveauxEcarts.length}</div>
      ${r.nouveauxEcarts.slice(0, 15).map(x => info(esc(nom(x.e)), `<span class="note">${esc(x.quoi)}${x.q != null ? ` · ${x.q} pour ${x.ref}` : ''}</span>`)).join('') || '<div class="note">Aucun depuis hier.</div>'}
      ${r.ecarts.length ? `<div class="note">${nb(r.ecarts.length, 'écart')} en tout à trancher : onglet Écarts.</div>` : ''}</div>
    <div class="carte" style="display:grid;gap:4px"><div class="titre-3">Oublis · ${r.oublis.length.toLocaleString('fr-FR')}</div>
      <div class="note">Vendus ces 24 derniers mois et jamais scannés${r.oublisEnMoins ? ` · ${r.oublisEnMoins.toLocaleString('fr-FR')} retrouvés depuis hier` : ''}. Les plus chers :</div>
      ${r.oublis.slice(0, 5).map(x => info(esc(nom(x.e)), x.valeur != null ? `≈ ${euros(x.valeur)}` : '<span class="note">sans prix</span>')).join('')}</div>
    <div class="carte" style="display:grid;gap:4px"><div class="titre-3">Factures reçues pendant l'inventaire · ${fac.length}</div>
      ${fac.map(f => info(`${esc(f.sup)} <span class="note">${esc(fr(f.date))}</span>`, f.lue ? '<span style="color:var(--succes)">lue</span>' : '<span style="color:var(--alerte)">à lire</span>')).join('') || '<div class="note">Aucune dans À traiter depuis l\'ouverture.</div>'}
      ${pasLues.length ? `<div class="note">${nb(pasLues.length, 'facture pas encore lue', 'factures pas encore lues')} : ouvre-la dans À traiter et valide-la, sinon ses produits ne seront pas ajoutés à la clôture.</div>` : ''}</div>
    ${bandeau('Rappel : achète le moins possible cette semaine. Chaque livraison doit être lue avant la clôture.')}
    <div class="carte" style="display:grid;gap:8px"><div class="fort">Quand veux-tu ce rapport ?</div>
      <div class="inv-puces">${Object.entries(MOMENTS).map(([k, m]) => `<button class="inv-puce${c.moment === k ? ' inv-puce--actif' : ''}" data-action="invf-moment" data-m="${k}">Le ${k} (${m.h} h)</button>`).join('')}</div></div>
  </div>
  <div class="scr__bas">${typeof navigator.share === 'function' ? '<button class="btn btn--secondaire" data-action="invf-partager">Partager le rapport</button>' : ''}<button class="btn btn--principal btn--inventaire" data-action="inv-gerant">Retour au suivi</button></div></div>`;
  RAPPORT_TXT = `${inv.nom} — rapport d'étape\n${r.comptes} produits comptés sur ${r.attendus} · ≈ ${Math.round(r.valeur)} € au prix d'achat\nDepuis hier : ${signe(p.comptes)} produits, ${signe(p.finies)} sous-zones finies\nÀ finir : ${r.restantes.map(z => z.nom).join(', ') || 'rien'}\nNouveaux écarts : ${r.nouveauxEcarts.length} · oublis : ${r.oublis.length}\nFactures pas encore lues : ${pasLues.length}`;
  nav.afficher(html, 'inv-rapport');
  return true;
}
let RAPPORT_TXT = '';

// ---------- clôture recalée ----------
let CL = { arret: '', ventes: null, erreur: '', voir: 40 };
const periodesExport = async () => Object.values(await lirePeriodes()).filter(p => p.src !== 'NF525' && p.du && p.au && p.q);

/** Tickets jour par jour du premier comptage au jour d'arrêt (au plus 120 jours), gardés pour travailler hors ligne. */
async function ventesTickets(du, au, forcer = false) {
  const cle = `${inventaireCourant()?.id}|${du}|${au}`, garde = await lire('invVentesJours', null);
  if (garde && garde.cle === cle && !forcer && Date.now() - garde.t < 3 * 3600e3) return garde;
  try {
    const r = await appel('ventesJours', { du, au });
    if (!r || !r.ok) throw new Error((r && r.erreur) || 'tickets pas prêts');
    const jours = {}; for (const [k, v] of Object.entries(r.jours || {})) jours[`${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`] = v;
    const x = { cle, t: Date.now(), dernier: r.dernier || '', jours, enAttente: r.enAttente || [] };
    // un mois pas encore résumé par le script : on ne compte pas ses jours comme « dans les tickets »
    if (x.enAttente.length) { const m = x.enAttente.sort()[0]; const avant = decaler(`${m.slice(0, 4)}-${m.slice(4, 6)}-01`, -1); if (!x.dernier || avant < x.dernier) x.dernier = avant; }
    await ecrire('invVentesJours', x); return x;
  } catch (e) { if (garde && garde.cle === cle) return { ...garde, vieux: true }; throw e; }
}

async function calculer({ forcer = false } = {}) {
  const inv = inventaireCourant(), L = toutesLignes();
  await chargerAchats();
  const premier = Object.values(joursComptage(L)).sort()[0] || aujourdhui();
  if (!CL.arret || CL.arret < premier) CL.arret = aujourdhui() < premier ? premier : aujourdhui();
  CL.erreur = '';
  try { CL.ventes = await ventesTickets(premier, CL.arret, forcer); } catch (e) { CL.ventes = { dernier: '', jours: {} }; CL.erreur = e.message; }
  const exports = await periodesExport();
  CL.res = recaler({ toutes: L, produits: etat.produits, arret: CL.arret, ventesJours: CL.ventes.jours, dernierTicket: CL.ventes.dernier, exports, achats: achatsLus() });
  CL.inv = inv && inv.id;
  return CL.res;
}

function blocVentes(res) {
  const d = CL.ventes?.dernier, M = res.manque;
  const ex = [...new Set(Object.values(res.sources).filter(s => s.type === 'export').map(s => s.p.nom))];
  let h = `<div class="carte" style="display:grid;gap:6px"><div class="titre-3">Ventes après le comptage</div>
    <div class="note">${d ? `Tickets de caisse jusqu'au ${esc(fr(d))} (ceux d'un jour arrivent le surlendemain matin).` : 'Tickets de caisse pas joignables pour l\'instant.'}${CL.ventes?.vieux ? ' Dernière copie gardée sur ce téléphone.' : ''}${CL.erreur ? ` (${esc(CL.erreur)})` : ''}</div>
    ${ex.length ? `<div class="note">${icone('check', 'cb-ico cb-ico--24')} Export${ex.length > 1 ? 's' : ''} déposé${ex.length > 1 ? 's' : ''} : ${ex.map(esc).join(', ')}.</div>` : ''}`;
  if (M.length) {
    const du = M[0], au = M[M.length - 1], nomEx = `Vente PLU ${du.split('-').reverse().join('-')} au ${au.split('-').reverse().join('-')}.xlsx`;
    h += `${bandeau(`Il manque les ventes ${M.length > 1 ? `du ${esc(fr(du))} au ${esc(fr(au))}` : `du ${esc(fr(du))}`}. Le fichier attend ces jours.`, 'erreur')}
      <div class="fort">Choix 1 · déposer un export (pour importer ce soir, magasin fermé)</div>
      <div class="note">StorePOS › Vente PLU ${M.length > 1 ? `du ${esc(fr(du))} au ${esc(fr(au))}` : `du ${esc(fr(du))}`}, enregistré sous le nom :</div>
      <div class="inv-nom-fichier">${esc(nomEx)}</div>
      <div class="note">Dépose-le dans EXPORTS STOREPOS sur le Drive, ou choisis-le ici.</div>
      <div class="duo"><button class="btn btn--secondaire" data-action="invf-relire">Relire le Drive</button><label class="btn btn--secondaire">${icone('import')}Choisir le fichier<input type="file" accept=".xlsx,.csv,.txt" hidden data-invf-export></label></div>
      <div class="fort">Choix 2 · attendre les tickets</div>
      <div class="note">Rien à déposer : reviens ${esc(jourLong(decaler(au, 2)))} au matin. Le stock reste arrêté au soir du ${esc(fr(CL.arret))} : les ventes faites ensuite, jusqu'à l'import, ne seront pas dans le fichier.</div>`;
  }
  return h + '</div>';
}

function blocAchats(res) {
  const inv = inventaireCourant(), du = res.premier;
  const lues = achatsLus().filter(a => a.date >= du && a.date <= CL.arret);
  const pasLues = inv ? factureDeLInventaire(inv).filter(f => !f.lue && f.date >= du) : [];
  return `<div class="carte" style="display:grid;gap:6px"><div class="titre-3">Achats reçus après le comptage</div>
    <div class="note">${lues.length ? `${nb(lues.length, 'facture lue', 'factures lues')} du ${esc(fr(du))} au ${esc(fr(CL.arret))} : ${lues.map(a => `${esc(a.sup || a.nom)} du ${esc(fr(a.date))}`).join(', ')}.` : `Aucune facture lue datée du ${esc(fr(du))} au ${esc(fr(CL.arret))}.`} Le jour du comptage compte pour moitié.</div>
    ${pasLues.length ? `${bandeau(`${nb(pasLues.length, 'facture reçue pendant l\'inventaire n\'est pas encore lue', 'factures reçues pendant l\'inventaire ne sont pas encore lues')} : ${pasLues.map(f => `${esc(f.sup)} du ${esc(fr(f.date))}`).join(', ')}. Lis-les (À traiter › Traiter › Valider) pour qu'elles comptent.`)}<button class="btn btn--secondaire" data-action="a-traiter">Ouvrir À traiter</button>` : ''}</div>`;
}

export async function ecranCloture(nav, message = '') {
  const inv = inventaireCourant(); if (!inv) return false;
  nav.afficher(`<div class="scr cb" data-ecran="inv-cloture">${barre('Clôture')}<div class="scr__corps"><h1 class="titre-1">Clôturer l'inventaire</h1><div class="carte"><div class="titre-2">Calcul du recalage…</div><div class="note" style="margin-top:8px">Ventes jour par jour et factures lues depuis le premier comptage.</div></div></div></div>`, 'inv-cloture');
  await synchroniser();
  const res = await calculer();
  const sous = zones().filter(z => z.parent), L = toutesLignes();
  const A = avancement(L, zones());
  const restantes = sous.filter(z => !(A[z.id] && A[z.id].finie)), ecarts = ecartsRecomptage(L), recompter = aRecompter(L);
  const aZero = res.lignes.filter(l => l.aZero), V = valeurAchat(Object.fromEntries(res.lignes.map(l => [l.e, l.importe])), etat.produits);
  const pret = !res.manque.length && res.lignes.length > 0;
  const gros = res.lignes.filter(l => l.vendu || l.recu).sort((a, b) => (Math.abs(b.vendu) + b.recu) * (etat.produits[b.e]?.pa0 || 1) - (Math.abs(a.vendu) + a.recu) * (etat.produits[a.e]?.pa0 || 1));
  nav.afficher(`<div class="scr cb" data-ecran="inv-cloture">${barre('Clôture')}
  <div class="scr__corps">
    <h1 class="titre-1">Clôturer l'inventaire</h1>
    ${message ? bandeau(esc(message)) : ''}
    ${restantes.length || ecarts.length || recompter.length || enAttente() ? bandeau(`Avant de clôturer : ${[restantes.length ? `${nb(restantes.length, 'sous-zone pas finie', 'sous-zones pas finies')} (${restantes.map(z => esc(z.nom)).join(', ')})` : '', ecarts.length ? nb(ecarts.length, 'recomptage différent', 'recomptages différents') + ' à trancher' : '', recompter.length ? nb(recompter.length, 'produit à recompter', 'produits à recompter') : '', enAttente() ? `${enAttente()} de tes comptages pas encore envoyés` : ''].filter(Boolean).join(' · ')}. Tu peux clôturer quand même.`) : ''}
    <div class="carte" style="display:grid;gap:6px">
      <label class="fort" for="invf-arret">Stock arrêté au soir du</label>
      <input class="champ" type="date" id="invf-arret" value="${esc(CL.arret)}" min="${esc(res.premier)}" max="${esc(aujourdhui())}" style="font-size:18px">
      <div class="note">En général aujourd'hui : tu importes ce soir, magasin fermé. Premier comptage le ${esc(fr(res.premier))}.</div>
    </div>
    ${blocVentes(res)}
    ${blocAchats(res)}
    <div class="carte" style="display:grid;gap:4px"><div class="titre-3">Le fichier pour StorePOS</div>
      ${info('Produits dans le fichier', res.lignes.length.toLocaleString('fr-FR'))}
      ${info('Valeur importée, au prix d\'achat', `≈ ${euros(Math.round(V.valeur))}`)}
      ${info('Codes inconnus en caisse (à part)', res.inconnus.length.toLocaleString('fr-FR'))}
      ${info('Mis à 0 : plus vendus que comptés', aZero.length.toLocaleString('fr-FR'))}
      <div class="note">Quantité importée = comptée − vendue après le comptage + reçue après le comptage. Les produits pas comptés gardent leur stock StorePOS.</div>
      <button class="btn btn--secondaire" data-action="invf-detail">Vérifier les plus gros (compté, vendu, reçu, importé)</button>
    </div>
    ${aZero.length ? `<div class="carte" style="display:grid;gap:4px"><div class="titre-3">Écarts du recalage · ${aZero.length}</div><div class="note">Vendus plus que comptés : importés à 0. Recompte-les si tu peux.</div>${aZero.slice(0, 20).map(l => info(esc(nom(l.e)), `${qte(l.compte)} − ${qte(l.vendu)}${l.recu ? ` + ${qte(l.recu)}` : ''} → 0`)).join('')}</div>` : ''}
  </div>
  <div class="scr__bas"><button class="btn btn--principal btn--inventaire" data-action="invf-creer" ${pret ? '' : 'disabled'}>${pret ? 'Créer le fichier et clôturer' : 'Il manque des ventes : voir plus haut'}</button>
  <button class="btn btn--discret" data-action="inv-gerant">Retour au suivi</button></div></div>`, 'inv-cloture');
  CL.gros = gros;
  const champ = document.getElementById('invf-arret');
  if (champ) champ.onchange = () => { if (champ.value) { CL.arret = champ.value; ecranCloture(nav); } };
  const f = document.querySelector('[data-invf-export]');
  if (f) f.onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { const r = await importerFichier(file, { source: 'inventaire' }); ecranCloture(nav, r.du ? `Export du ${fr(r.du)} au ${fr(r.au)} rangé.` : 'Ce fichier n\'a pas de dates dans son nom : renomme-le comme indiqué.'); }
    catch (x) { ecranCloture(nav, `Export pas lu : ${x.message}`); }
  };
  return true;
}

function ecranDetail(nav) {
  const G = CL.gros || [], fact = l => l.factures.map(a => `${esc(a.nom.replace(/\.[a-z]+$/i, ''))} ${esc(fr(a.date))}`).join(', ');
  nav.afficher(`<div class="scr cb" data-ecran="inv-detail">${barre('Détail')}
  <div class="scr__corps">
    <h1 class="titre-1">Vérifier le recalage</h1>
    <div class="note">Les produits qui bougent le plus (en valeur d'achat). Jour du comptage = premier comptage du produit, compté pour moitié.</div>
    ${G.slice(0, CL.voir).map(l => `<div class="inv-detail"><div class="inv-detail__nom">${esc(nom(l.e))}</div><div class="note">compté le ${esc(fr(l.date))}${l.factures.length ? ` · reçu : ${fact(l)}` : ''}</div>
      <div class="inv-detail__nb"><div>Compté<b>${qte(l.compte)}</b></div><div>Vendu<b>${l.vendu ? '−' + qte(l.vendu) : '0'}</b></div><div>Reçu<b>${l.recu ? '+' + qte(l.recu) : '0'}</b></div><div>Importé<b class="${l.aZero ? 'inv-zero' : ''}">${l.importe}</b></div></div></div>`).join('') || '<div class="note">Aucune vente ni aucun achat après les comptages : les quantités comptées sont importées telles quelles.</div>'}
    ${G.length > CL.voir ? '<button class="btn btn--discret" data-action="invf-plus">Voir 40 de plus</button>' : ''}
  </div>
  <div class="scr__bas"><button class="btn btn--principal btn--inventaire" data-action="invf-cloture">Retour à la clôture</button></div></div>`, 'inv-detail');
}

// ---------- fichier de comptage et fin de l'inventaire ----------
const slug = t => String(t || 'INVENTAIRE').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
const aammjj = d => d.slice(2).replace(/-/g, '');
export const cloturesFaites = () => lire('invClotures', []);
async function livrerFichier(c, essai = false) {
  const lignes = essai ? c.lignes.slice(0, 1) : c.lignes;
  const nomF = essai ? c.nom.replace(/\.xlsx$/, '-ESSAI-1-LIGNE.xlsx') : c.nom;
  await livrer(new File([IMP.xlsx('INVENTAIRE', lignes)], nomF, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
let FERMETURE = null;
async function fermerInventaire(nav, id) {
  FERMETURE = null;
  const C = await cloturesFaites(), c = C.find(x => x.id === id);
  try { await synchroniser(); await appelInv('invFermer'); arreter(); await synchroniser(); if (c) { c.ferme = new Date().toISOString(); await ecrire('invClotures', C); } }
  catch (x) { if (c) { c.erreurFermeture = x.message; await ecrire('invClotures', C); } }
  if (document.querySelector('[data-ecran="inv-consigne"]')) ecranConsigne(nav, id);
}

export async function ecranConsigne(nav, id) {
  const C = await cloturesFaites(), c = id ? C.find(x => x.id === id) : C[C.length - 1];
  if (!c) return false;
  nav.afficher(`<div class="scr cb" data-ecran="inv-consigne">${barre('Fichier')}
  <div class="scr__corps">
    <h1 class="titre-1">Fichier de comptage prêt</h1>
    <div class="carte" style="display:grid;gap:6px"><div class="titre-2" style="overflow-wrap:anywhere">${esc(c.nom)}</div>
      <div class="note">${nb(c.lignes.length, 'produit')} · stock arrêté au soir du ${esc(fr(c.arret))} · créé le ${esc(new Date(c.cree).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}</div>
      <div class="note">${c.ferme ? `${icone('check', 'cb-ico cb-ico--24')} Inventaire fermé : les sessions des inventoristes sont arrêtées, leurs téléphones s'effacent.` : c.erreurFermeture ? `Inventaire pas encore fermé (${esc(c.erreurFermeture)}).` : 'Fermeture de l\'inventaire dans quelques secondes.'}</div>
      ${!c.ferme && c.erreurFermeture ? `<button class="btn btn--secondaire" data-action="invf-fermer" data-id="${esc(c.id)}">Fermer l'inventaire maintenant</button>` : ''}
    </div>
    <div class="carte inv-etapes"><div class="titre-3">Dans StorePOS, magasin fermé</div>
      <ol>
        <li><b>Teste d'abord une ligne</b> : Stock › Inventaire › Nouveau, import Excel avec le fichier d'essai (A = code-barres, B = quantité), clôture <b>partielle</b>. Vérifie la quantité sur la fiche de ${esc(nom(c.lignes[0]?.[0] || ''))} : ${c.lignes[0]?.[1] ?? ''}.</li>
        <li>Même chemin avec le fichier complet, clôture <b>partielle</b> : seuls les produits du fichier changent.</li>
        <li>Vérifie le nombre de lignes : ${c.lignes.length.toLocaleString('fr-FR')}.</li>
        <li>Les factures reçues pendant l'inventaire sont déjà dans ces quantités : n'importe pas leurs entrées de stock après.</li>
      </ol></div>
    ${c.inconnus.length ? `<div class="carte" style="display:grid;gap:4px"><div class="titre-3">Codes inconnus en caisse · ${c.inconnus.length}</div><div class="note">Pas dans le fichier (StorePOS les ignorerait). Crée leur fiche (Produits inconnus), puis mets leur stock à la main.</div>${c.inconnus.slice(0, 40).map(x => info(esc(x.e), qte(x.q))).join('')}</div>` : ''}
  </div>
  <div class="scr__bas"><button class="btn btn--principal btn--inventaire" data-action="invf-fichier" data-id="${esc(c.id)}">${icone('import')}Partager le fichier complet</button>
  <button class="btn btn--secondaire" data-action="invf-essai" data-id="${esc(c.id)}">Fichier d'essai (1 ligne)</button>
  <button class="btn btn--discret" data-action="accueil">Retour à l'accueil</button></div></div>`, 'inv-consigne');
  return true;
}

async function creer(nav, b) {
  const inv = inventaireCourant(); if (!inv || !CL.res || CL.inv !== inv.id || CL.res.manque.length) return;
  b.disabled = true;
  const res = CL.res, id = `${inv.id}-${Date.now().toString(36)}`;
  const c = { id, inv: inv.id, nomInv: inv.nom, nom: `INVENTAIRE-${slug(inv.nom)}-${aammjj(CL.arret)}.xlsx`, cree: new Date().toISOString(), arret: CL.arret,
    lignes: lignesFichier(res.lignes), inconnus: res.inconnus, aZero: res.lignes.filter(l => l.aZero).map(l => l.e), ferme: '' };
  const C = await cloturesFaites(); C.push(c); await ecrire('invClotures', C.slice(-6));
  await ecranConsigne(nav, id);
  // fermeture différée de 6 secondes : « Annuler » garde l'inventaire ouvert et retire cette clôture
  clearTimeout(FERMETURE); FERMETURE = setTimeout(() => fermerInventaire(nav, id), 6200);
  nav.toast('Fichier créé : l\'inventaire se ferme', async () => {
    clearTimeout(FERMETURE); FERMETURE = null;
    await ecrire('invClotures', (await cloturesFaites()).filter(x => x.id !== id));
    ecranCloture(nav, 'Clôture annulée : l\'inventaire reste ouvert.');
  });
}

// ---------- feuilles QR des sous-zones ----------
export const adresseZone = id => `${new URL('./', location.href).href}#zone=${encodeURIComponent(id)}`;
async function feuillesQr(nav, b) {
  const sous = zones().filter(z => z.parent); if (!sous.length) return;
  b.disabled = true; b.textContent = 'Fabrication du PDF…';
  try { await document.fonts.load('900 40px InterE'); await document.fonts.load('700 20px InterE'); } catch (x) { }
  const PX = 12, W = 210 * PX, H = 297 * PX, pages = [];
  for (const z of sous) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const mere = (zones().find(m => m.id === z.parent) || {}).nom || '';
    g.font = `700 ${10 * PX}px InterE, sans-serif`; g.fillText(mere.toUpperCase(), W / 2, 34 * PX);
    let t = 34; g.font = `900 ${t * PX}px InterE, sans-serif`;
    while (t > 12 && g.measureText(z.nom).width > W - 24 * PX) { t -= 2; g.font = `900 ${t * PX}px InterE, sans-serif`; }
    g.fillText(z.nom, W / 2, 34 * PX + (t + 14) * PX);
    const cote = 150 * PX; dessinerQr(g, adresseZone(z.id), (W - cote) / 2, 112 * PX, cote);
    g.font = `700 ${7 * PX}px InterE, sans-serif`;
    g.fillText('Inventaire : scanne ce QR pour compter ici', W / 2, 278 * PX);
    g.font = `700 ${5 * PX}px InterE, sans-serif`; g.fillText('Appli › Où comptes-tu ? › Scanner le QR, ou l\'appareil photo de l\'iPhone', W / 2, 287 * PX);
    pages.push({ c, w: 210, h: 297 });
  }
  const n = pages.length, blob = await buildPdf(pages), d = new Date();
  const fichier = new File([blob], `QR-SOUS-ZONES-${aammjj(jourDe(d))}.pdf`, { type: 'application/pdf' });
  QR_PDF = fichier;
  ecranQr(nav, `${nb(n, 'feuille A4')} prête${n > 1 ? 's' : ''} : touche « Partager le PDF » pour l'imprimer.`);
}
let QR_PDF = null;
function ecranQr(nav, message = '') {
  const sous = zones().filter(z => z.parent);
  nav.afficher(`<div class="scr cb" data-ecran="inv-qr">${barre('QR')}
  <div class="scr__corps">
    <h1 class="titre-1">QR des sous-zones</h1>
    ${message ? bandeau(esc(message)) : ''}
    <div class="note">Une feuille A4 par sous-zone : son nom en gros et un QR. Colle-la à l'entrée du rayon. Scanner le QR place l'inventoriste dans la bonne sous-zone.</div>
    <div class="note">Le QR contient seulement l'adresse de l'appli et le nom court de la sous-zone : jamais la clé ni l'adresse du script. Il ne marche que sur un téléphone déjà entré dans l'inventaire.</div>
    <div class="carte" style="display:grid;gap:4px">${sous.map(z => info(esc(z.nom), `<span class="note">${esc(z.id)}</span>`)).join('')}</div>
    <div class="note">Imprime à 100 %. Si tu ajoutes une sous-zone, refais seulement sa feuille (toutes les feuilles restent bonnes).</div>
  </div>
  <div class="scr__bas"><button class="btn btn--principal btn--inventaire" data-action="invf-qr-pdf">${icone('imprimer')}${QR_PDF ? 'Refaire le PDF' : `Créer le PDF (${nb(sous.length, 'feuille')})`}</button>
  ${QR_PDF ? '<button class="btn btn--secondaire" data-action="invf-qr-partager">Partager le PDF</button>' : ''}
  <button class="btn btn--discret" data-action="inv-gerant">Retour au suivi</button></div></div>`, 'inv-qr');
}

/** Actions du rapport, de la clôture et des QR (préfixe invf-). `ctx.factures()` = les factures d'À traiter. */
export async function actionFin(a, b, nav, ctx = {}) {
  if (!a.startsWith('invf-')) return false;
  if (ctx.factures) F_ELEMENTS = ctx.factures;
  const d = b.dataset;
  if (a === 'invf-rapport') { await ecranRapport(nav); return true; }
  if (a === 'invf-moment') {
    const avant = await choixRapport(); await ecrire('invRapport', { ...avant, moment: d.m, vu: aujourdhui() + d.m }); await ecranRapport(nav);
    nav.toast(`Rapport ${MOMENTS[d.m].mot}`, async () => { await ecrire('invRapport', avant); await ecranRapport(nav); });
    return true;
  }
  if (a === 'invf-partager') { try { await navigator.share({ title: 'Rapport d\'étape', text: RAPPORT_TXT }); } catch (x) { } return true; }
  if (a === 'invf-cloture') { CL.voir = 40; await ecranCloture(nav); return true; }
  if (a === 'invf-relire') { b.disabled = true; b.textContent = 'Lecture du Drive…'; try { await nav.sync(); } catch (x) { } await ecranCloture(nav); return true; }
  if (a === 'invf-detail') { ecranDetail(nav); return true; }
  if (a === 'invf-plus') { CL.voir += 40; ecranDetail(nav); return true; }
  if (a === 'invf-creer') { await creer(nav, b); return true; }
  if (a === 'invf-fermer') { b.disabled = true; await fermerInventaire(nav, d.id); await ecranConsigne(nav, d.id); return true; }
  if (a === 'invf-consigne') { await ecranConsigne(nav, d.id); return true; }
  if (a === 'invf-fichier' || a === 'invf-essai') { const c = (await cloturesFaites()).find(x => x.id === d.id); if (c) await livrerFichier(c, a === 'invf-essai'); return true; }
  if (a === 'invf-qr') { ecranQr(nav); return true; }
  if (a === 'invf-qr-pdf') { await feuillesQr(nav, b); return true; }
  if (a === 'invf-qr-partager') { if (QR_PDF) await livrer(QR_PDF); return true; }
  return false;
}
