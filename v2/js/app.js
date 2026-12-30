// Corbeille V2 — lot 1 : accueil, scan, fiche Magasin et fiche Achat, en lecture seule.
import { etat, charger, trouver, joursVentes, importerFichier, donneesV1Disponibles, reprendreV1, sauverListe, sauverReglages } from './donnees.js';
import { ecranAccueil, ecranEclair, ecranFicheMagasin, ecranFicheAchat, barreMode, joli } from './ecrans.js';
import { calculAchat, euros } from './calcul.js';
import { icone } from './icones.js';
import { ouvrirScanner, ecouterDouchette, bip } from './moteur/scan.js';
import { lire, ecrire } from './donnees.js';
import { chargerEtiquettes, actionEtiquettes } from './etiquettes.js';
import { filtrer, fournisseursCaisse } from './fournisseurs.js';
import { chercher } from './recherche.js';
import { ouvrirVisionneuse } from './visionneuse.js';
import { chargerAffiches, actionAffiches } from './affiches.js';
import { chargerConseil, actionConseil, dluoDe } from './conseil.js';
import { chargerAchatPlus, majAchatPlus, calculFicheAchat, blocDetailAchat, v28De, bandeauRamadan } from './achat.js';
import { actionRamadan, tuileRamadan } from './ramadan.js';
import { chargerInconnus, actionInconnus, noterInconnu, synchroniserInconnus, aIdentifier, siInconnuChange } from './inconnus.js';
import { chargerCaisse, actionCaisse, modeCaisse, ecranCaisse, blocCaisse, interditEnCaisse } from './caisse.js';
import { chargerFacture, actionFacture, brancherFacture, estEnCours, reprendreEnCours, retirerEnCours, restaurerEnCours } from './facture.js';
import { ecranATraiter, choisirOnglet, nomFournisseur } from './atraiter.js';
import { chargerCrees, majCrees, synchroniserStatuts, nbCrees } from './crees.js';
import { actionCrees, ligneCrees, rafraichirCrees } from './crees-ecran.js';
import { chargerCodesLus } from './achats-lus.js';
import { chargerLectures, chargerCache, lirePremieres } from './lectures.js';
import { chargerConfig, estRelie, relier, delier, aTraiterEnCache, majATraiter, rafraichirMaintenant, marquerTraite, prendreExports, synchroniserListe, fichierFacture, testerScript, envoyerMarques, estInvite, finInvite, nomInvite, estAdmin, urlDuLien, urlValide, demanderCode, validerCode, arreterInvites, lienInvitation, siInviteFini } from './drive.js';
import { ecranAccueilInvite, ecranDemandeInvite, ecranInviteFini, blocInviter, resteInvite } from './invite.js';
import { toutEffacer, ventesNF } from './donnees.js';
import { aRefaire } from './refaire.js';
import { chargerComptage, actionComptage, ecranZones, dernierEnvoi, oublierCourant, synchroniser as synchroInv, demarrer as demarrerInv, allerZone, inventaireCourant } from './comptage.js';
import { rapportPret } from './inv-fin.js';
import { zoneDuQr } from './inv-cloture.js';
import { actionInventaire, ecranEntrer } from './inventaire.js';
import { estInventoriste, infoInventoriste, siInventaireFini, urlInventaireDuLien } from './drive.js';
import { chargerNoms, actionNoms, nbNomsARevoir } from './noms.js';
import { actionPrix, nbPrixARevoir } from './prix.js';
import { actionHebdo } from './hebdo.js';
import { chargerVentes, synchroniserVentes, carteVentes, ligneVentes } from './ventes.js';
import { chargerRapport, majRapport, ligneRapport, actionRapport } from './rapport.js';
import { chargerSuivi, actionSuivi, lignesSuivi } from './suivi.js';
import { chargerABC, majABC, actionABC, ligneABC } from './abc.js';
import { chargerPilotage, actionPilotage, lignesPilotage } from './pilotage.js';
import { chargerPanier, actionPanier, lignePanier, blocSouventAvec } from './panier.js';
import { chargerModuleVentes, actionVentes, blocPeriodeFiche, brancherVentes } from './ventes-ecran.js';
import { chargerPertes, actionPertes, lignePertes } from './pertes.js';
import { chargerDecisions } from './decisions.js';
import { chargerFiches, blocFicheVentes, completerFiche } from './fiche-ventes.js';
// Version 12 : trois téléphones synchronisés, qui a fait quoi, messages, rayons vides.
import './partages.js';
import { demarrer as demarrerSynchro, synchroniser, pastille, surSynchro, reinitialiser as oublierSynchro } from './synchro.js';
import { enTeteMarque } from './marque.js';
import { chargerQui, utilisateur, nomAppareil as nomApp, nommerAppareil, appareilId, quiNom } from './qui.js';
import { chargerMessages, tuileMessages, bandeauMessages, actionMessages, envoyerMediasEnAttente } from './messages.js';
import { installerNotifications, blocNotifications, remplirNotifications, actionNotifications, arreterNotifications, reinitialiserNotifications, filDuLien } from './notifications.js';
import { ouvrirFil } from './messages.js';
import { fermerAide } from './aide.js';
import { chargerRuptures, boutonRupture, actionRuptures, ruptures } from './ruptures.js';
import { blocAppareils, remplirAppareils, blocPersonnes, blocVerrou, brancherVerrou, actionAppareils, actionProtegee, ecranVerrou, gestionCachee } from './appareils.js';
import { caissiersEnPersonnes } from './caisse.js';
import { proposerPrix, modifsEnAttente } from './facture.js';
import { ajouterEtiquettes, retirerEtiquettes } from './etiquettes.js';
import { fixerAppareil, siCoupe } from './drive.js';
import { auteur } from './synchro.js';
// Session 14 : PILOT en grand sur iPad et Mac (rien ne change sur iPhone : tout passe par estGrand()).
import { estGrand, installer as installerGrand, apresAffichage, ecranTableauBord, ecranMaitreDetail, rechercher as rechercherMD, MD, th } from './grand-ecran.js';
import { nonLus, apercuNonLus } from './messages.js';
import { rapport as rapportDuMatin } from './rapport.js';
// Session 15 : aide intégrée en 4 langues (français, arabe, persan, anglais) ; l'interface reste en français.
import { installerAide, actionAide, boutonAide, carteDecouverte, doitProposerDecouverte } from './aide.js';
import { envoyerAuResponsable } from './messages.js';
import { langueDe, fixerLangue } from './qui.js';

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let mode = 'magasin';
let courant = null; // { produit, qte }
let ecranCourant = 'accueil';
let cacheAT = { derniere: null, elements: [] };
let nomAppareil = ''; // nom de ce téléphone (Papa, Moi, Caisse) : qui.js le garde, cette copie sert aux factures « traitées »
const heure = iso => iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
let dernierJournal = '';
/** Éléments de À traiter, filtrés sur les fournisseurs de la caisse. Le journal sort dans la console à chaque changement. */
function vueAT() {
  const f = filtrer(cacheAT.elements || [], etat.produits);
  if (f.journal !== dernierJournal) { dernierJournal = f.journal; console.info(f.journal); }
  return f;
}
const nouveaux = () => vueAT().gardes.filter(x => x.etat === 'nouveau').length;

const meta = () => ({ jours: joursVentes() });
const jj = d => d ? d.split('-').reverse().join('/') : '';
const nomImport = r => r.type === 'ancienne' ? `Liste de produits du ${jj(r.date)}, plus ancienne, gardée pour comparer` : r.type === 'periode' ? `Ventes du ${jj(r.du)} au ${jj(r.au)}` : r.type === 'ventes' ? 'Ventes' : 'Produits';
const dateDuJour = () => new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());

function afficher(html, nom = '') { ecranCourant = nom; document.querySelector('.toast-zone')?.remove(); app.innerHTML = html; app.scrollTop = 0; habillerAide(nom); apresAffichage(nom); }
/** Bouton « ? » sur chaque écran ; « Découvrir PILOT en 1 minute » sur l'accueil d'un téléphone où personne n'a encore choisi son prénom. */
function habillerAide(nom) {
  boutonAide(app, nom);
  if (!(nom === 'accueil' || nom === 'caisse') || !doitProposerDecouverte() || utilisateur() || estInvite() || estInventoriste() || estGrand()) return;
  const corps = app.querySelector('.scr__corps'); if (!corps) return;
  const apres = corps.querySelector('.acc-qui') || corps.querySelector('.accueil__haut + .note') || corps.querySelector('.accueil__haut') || corps.querySelector('.marque-tete');
  if (apres) apres.insertAdjacentHTML('afterend', carteDecouverte()); else corps.insertAdjacentHTML('afterbegin', carteDecouverte());
}

function resumeDonnees() {
  const n = Object.keys(etat.produits).length;
  if (!n) return estInvite() ? '<span class="fort" style="color:var(--alerte)">Produits pas encore chargés.</span> Vérifie le réseau.' : '<span class="fort" style="color:var(--alerte)">Aucun produit chargé.</span> Touche « Mettre à jour les ventes » pour commencer.';
  const v = etat.meta.ventes;
  const d = iso => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
  const drive = estRelie() ? ` · Drive ${cacheAT.recu ? `vérifié à ${heure(cacheAT.recu)}` : 'relié'}` : '';
  return `${n.toLocaleString('fr-FR')} produits${v ? ` · ventes du ${d(v.date)}` : ' · pas encore de ventes'}${drive}`;
}

// ---------- écrans ----------
let urlInvitation = ''; // adresse /exec venue d'un lien d'invitation, en attente du code
let urlInventaire = ''; // adresse /exec venue d'un lien d'inventaire, en attente du code du jour
let filVenu = '';       // conversation demandée par une notification touchée (#message=…), ouverte dès que PILOT est prêt
let pilotPret = false;
let zoneVenue = '';     // sous-zone venue d'un QR de feuille (#zone=…), appliquée dès que le téléphone est dans l'inventaire
let demandeInvite = null; // { demande, minutes, nom }
async function accueil() {
  courant = null;
  if (modeCaisse()) { afficher(ecranCaisse(), 'caisse'); return; }
  if (estInventoriste()) {
    if (infoInventoriste().fin <= Date.now()) { await terminerInventaire(); return; }
    ecranZones(nav); synchroInv().then(ok => ok && ecranCourant === 'inv-zones' && ecranZones(nav));
    demarrerInv(() => { if (ecranCourant === 'inv-zones') ecranZones(nav); });
    return;
  }
  if (!estRelie() && urlInventaire) { ecranEntrer(nav); return; }
  if (estInvite()) { afficher(ecranAccueilInvite({ fin: finInvite(), nom: nomInvite(), donnees: resumeDonnees(), planche: (await lire('etiqSelection', [])).length }), 'accueil'); return; }
  if (!estRelie() && urlInvitation) {
    afficher(`<div class="scr cb"><div class="scr__corps">${enTeteMarque()}<h1 class="titre-1">Bonjour</h1>
      <div class="note">Tu as reçu un lien d'invitation.</div>
      <button class="tuile tuile--magasin" data-action="invite-ouvrir">${icone('magasin')}<div><b>Mode invité</b><span>Étiquettes pendant 6 heures, avec un code du responsable</span></div></button>
      </div></div>`, 'accueil');
    return;
  }
  const cache = gestionCachee(), nbVides = ruptures().length, u = utilisateur();
  const enTete = `<div class="acc-qui">${estAdmin() ? `<button class="lien" data-action="qui">${icone('personne', 'cb-ico cb-ico--24')}${u ? esc(u.prenom) : 'Qui es-tu ?'}</button>` : ''}${pastille()}</div>`
    + bandeauMessages() + (estAdmin() ? ligneCrees() : '')
    + (nbVides ? `<button class="ligne" data-action="rup-liste" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico rap-ico--alerte">${icone('alerte')}</div><div class="ligne__txt"><div class="ligne__titre">${nbVides} rayon${nbVides > 1 ? 's' : ''} vide${nbVides > 1 ? 's' : ''}</div><div class="ligne__detail">Signalé${nbVides > 1 ? 's' : ''} par l'équipe</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>` : '');
  const ram = await tuileRamadan(), refaire = aRefaire().length, lundi = new Date().getDay() === 1, invRapport = estAdmin() && await rapportPret().catch(() => false);
  if (grandAvecNav()) {
    afficher(ecranTableauBord({
      bonjour: u ? `Bonjour ${u.prenom}` : 'Bonjour', date: dateDuJour(), aTraiter: nouveaux(), enTete, chiffres: cache ? '' : carteVentes(), rapport: cache ? '' : ligneRapport(),
      messages: apercuNonLus(4), nonLus: nonLus(), liste: etat.liste, extra: ram + `<button class="tuile tuile--fl" data-action="affiches">${icone('fruit')}<div><b>Fruits et légumes</b><span>Affiches et fiche de caisse</span></div></button>`,
      aFaire: [...donneesHebdo().aFaire, ['fac-fichiers', "Prix en attente d'import", nbPrixAttente()], ['rup-liste', 'Rayons vides', nbVides]],
      donnees: resumeDonnees(), liens: [['donnees', ventesNF() ? 'Mettre à jour les produits' : 'Mettre à jour les ventes'], ['reglages', 'Réglages']]
    }), 'accueil');
    return;
  }
  afficher(ecranAccueil({
    extra: (estAdmin() && !cache ? `<button class="tuile tuile--ventes" data-action="ventes">${icone('courbe')}<div><b>Ventes</b><span class="desc">Chiffre d'affaires produit par produit</span></div></button>` : '') + tuileMessages() + `<button class="tuile tuile--fl" data-action="affiches">${icone('fruit')}<div><b>Fruits et légumes</b><span class="desc">Affiches et fiche de caisse</span></div></button>` + ram
      + (estAdmin() ? `<button class="tuile tuile--inventaire" data-action="mode" data-mode="inventaire">${icone('inventaire')}<div><b>Inventaire</b><span${invRapport || (inventaireCourant() && !inventaireCourant().ferme) ? '' : ' class="desc"'}>${invRapport ? 'Rapport d\'étape prêt' : inventaireCourant() && !inventaireCourant().ferme ? 'En cours : suivi, rapport, clôture' : 'Compter à plusieurs, en direct'}</span></div></button>` : '')
      + `<button class="tuile tuile--semaine" data-action="hebdo">${icone('semaine')}<div><b>Point de la semaine</b><span class="desc">${lundi ? "C'est lundi : dépose l'export des 7 derniers jours" : 'Ventes, achats et à faire des 7 derniers jours'}</span></div></button>`,
    bonjour: 'Bonjour', appareil: nomApp(), date: dateDuJour(), aTraiter: nouveaux(), donnees: resumeDonnees(), haut: enTete + (estAdmin() && !cache ? carteVentes() + ligneRapport() : ''),
    petites: [['etiquettes', 'imprimer', `Étiquettes${refaire ? ` (${refaire} à refaire)` : ''}`], ['factures', 'facture', 'Travailler une facture'], ['liste', 'achat', `Ma liste d'achat${etat.liste.length ? ` (${etat.liste.length})` : ''}`]],
    liens: [...(nbPrixAttente() ? [['fac-fichiers', `Fichier d'import (${nbPrixAttente()})`]] : []), ['crees', `Créés en caisse${nbCrees() ? ` (${nbCrees()})` : ''}`], ['donnees', ventesNF() ? 'Mettre à jour les produits' : 'Mettre à jour les ventes'], ['reglages', 'Réglages']]
  }), 'accueil');
}

const nbPrixAttente = () => Object.values(modifsEnAttente()).filter(m => m.prix != null || m.cree).length;
/** Ouvrir Magasin ou Achat : une recherche par nom, la dernière fiche et le bouton Scanner. La caméra ne s'allume jamais d'office. */
async function ouvrirMode(m) {
  mode = m; courant = null;
  const dernier = await lire(m === 'achat' ? 'dernierAchat' : 'dernierMagasin', '');
  const p = dernier && trouver(dernier);
  const vide = !Object.keys(etat.produits).length;
  const html = (`<div class="scr cb">${barreMode(m, '', true)}
  <div class="scr__corps">
    <h1 class="titre-1">${m === 'achat' ? 'Achat' : 'Magasin'}</h1>
    <input id="rech" class="champ" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Chercher un produit par son nom" aria-label="Chercher un produit par son nom"${vide ? ' disabled' : ''}>
    <div id="rech-res" aria-live="polite"></div>
    <div id="rech-repos">
    ${vide ? `<div class="carte"><div class="titre-2">Aucun produit chargé.</div><div class="note" style="margin-top:8px">Touche « Mettre à jour les ventes » sur l'accueil.</div></div>` : ''}
    ${p ? `<button class="ligne" data-action="ouvrir-fiche" data-e="${esc(p.e)}" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone(m)}</div><div class="ligne__txt"><div class="ligne__titre">${esc(joli(p.lib))}</div><div class="ligne__detail">Dernière fiche · ${euros(p.prix)}</div></div></button>` : ''}
    ${m === 'achat' ? `<button class="ligne" data-action="conseil" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('courbe')}</div><div class="ligne__txt"><div class="ligne__titre">Conseil d'achat</div><div class="ligne__detail">Ce qu'il faut prendre chez chaque fournisseur</div></div></button>
      <button class="ligne" data-action="ramadan" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('agenda')}</div><div class="ligne__txt"><div class="ligne__titre">Préparer le Ramadan</div><div class="ligne__detail">Ramadan à Ramadan, avec les dates limites</div></div></button>` : ''}
 ${m === 'magasin' ? (n => `<button class="ligne" data-action="prix" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('euro')}</div><div class="ligne__txt"><div class="ligne__titre">Prix à revoir${n ? ` (${n})` : ''}</div><div class="ligne__detail">Hausses d'achat et marges sous 25 %</div></div></button>
      <button class="ligne" data-action="hebdo" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('semaine')}</div><div class="ligne__txt"><div class="ligne__titre">Point de la semaine</div><div class="ligne__detail">Les 7 derniers jours</div></div></button>${lignesPilotage()}${lignePanier()}${ligneABC()}${lignesSuivi()}${lignePertes()}`)(nbPrixARevoir()) : ''}
    ${m === 'achat' ? `<button class="ligne" data-action="liste" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('achat')}</div><div class="ligne__txt"><div class="ligne__titre">Ma liste d'achat</div><div class="ligne__detail">${etat.liste.length ? etat.liste.length + ' produit(s)' : 'Vide pour l\'instant'}</div></div></button>` : ''}
    </div>
  </div>
  <div class="scr__bas"><button class="btn btn--principal${m === 'achat' ? ' btn--achat' : ''}" data-action="scanner">${icone('scan')}Scanner un produit</button></div></div>`);
  if (grandAvecNav()) afficher(ecranMaitreDetail({ mode: m, detail: html }), m); else afficher(html, m);
}
/** Grand écran (iPad, Mac) avec la navigation latérale : seulement pour le responsable relié, jamais en caisse, invité ou inventaire. */
const peutNaviguer = () => estAdmin() && !modeCaisse() && !estInvite() && !estInventoriste();
const grandAvecNav = () => estGrand() && peutNaviguer();

app.addEventListener('input', e => {
  if (e.target.id !== 'rech') return;
  const zone = app.querySelector('#rech-res'), repos = app.querySelector('#rech-repos');
  const q = e.target.value.trim();
  if (q.length < 2) { zone.innerHTML = ''; repos.hidden = false; return; }
  repos.hidden = true;
  const r = chercher(q, etat.produits);
  zone.innerHTML = r.length
    ? r.map(o => `<button class="ligne" data-action="ouvrir-fiche" data-e="${esc(o.e)}" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__txt"><div class="ligne__titre">${esc(joli(o.lib))}</div><div class="ligne__detail">${o.prix != null ? euros(o.prix) : 'Prix à définir'}${o.q != null ? ' · ' + (o.q >= 1 ? Math.round(o.q) + ' vendus' : 'pas vendu') : ''}</div></div></button>`).join('')
    : `<div class="carte"><div class="titre-2">Aucun produit « ${esc(q)} ».</div><div class="note" style="margin-top:8px">Essaie un seul mot, ou scanne le code-barres.</div></div>`;
});

function eclair(type, nom, info, detail, ensuite) {
  const d = document.createElement('div');
  d.className = 'eclair-plein';
  d.innerHTML = ecranEclair({ type, nom, info, detail });
  document.body.appendChild(d);
  bip(type === 'ok');
  setTimeout(() => { d.remove(); ensuite(); }, 700);
}

function scanner(m = mode) {
  mode = m;
  if (!Object.keys(etat.produits).length) { donnees('Charge d’abord les produits et les ventes : c’est ce que le scan va lire.'); return; }
  ouvrirScanner({ mode, onCode: code => resultat(code), onFermer: () => { if (!courant) accueil(); } });
}

function resultat(code) {
  const p = trouver(code);
  if (!p) { noterInconnu(code, mode); eclair('inconnu', 'Code inconnu', '', code, () => inconnu(code)); return; }
  eclair('ok', joli(p.lib), euros(p.prix), mode === 'achat' ? 'Achat' : 'Magasin', () => fiche(p));
}

function fiche(p) {
  ecrire(mode === 'achat' ? 'dernierAchat' : 'dernierMagasin', p.e);
  const v28 = mode === 'achat' && !gestionCachee() ? v28De(p.e) : null;
  const plus = v28 != null ? calculFicheAchat(p, v28, dluoDe(p)) : null; // session 10 : rythme, années d'avant, rupture, carton
  const c = plus || calculAchat(p, meta(), etat.reglages);
  courant = { produit: p, qte: c.qte, raison: plus ? plus.b.phrase : null };
  const pict = /boisson|lait|ayran|eau|jus|soda|cola/i.test(`${p.lib} ${p.dep} ${p.fam}`) ? 'bouteille' : 'pot';
  const cache = gestionCachee(), ventesP = cache ? '' : blocFicheVentes(p);
  const partage = estInvite() ? '' : boutonRupture(p) + (mode === 'magasin' ? blocPrixFiche(p) : '');
  const extra = (cache ? '' : blocPeriodeFiche(p)) + partage + ventesP + (cache ? '' : blocSouventAvec(p));
  const vers = grandAvecNav() ? h => afficher(ecranMaitreDetail({ mode, choisi: p.e, detail: h }), 'fiche') : h => afficher(h, 'fiche');
  if (mode === 'achat') vers(ecranFicheAchat(p, meta(), etat.reglages, { qui: navigator.onLine ? '' : 'Hors ligne', pict, calc: plus, extra: (plus ? bandeauRamadan() + blocDetailAchat(p, plus.b) : '') + extra }));
  else vers(ecranFicheMagasin(p, meta(), etat.reglages, { lectureSeule: true, pict, extra, cacherVentes: cache, actions: estInvite() ? '' : `<button class="btn btn--secondaire" data-action="etiquettes">${icone('imprimer', 'cb-ico cb-ico--24')}Voir la planche d'étiquettes</button>` }));
  if (ventesP) completerFiche(p);
}
/** Version 12 : changer le prix de vente depuis la fiche (téléphone Caisse compris). Le prix part dans le fichier d'import StorePOS,
 *  l'étiquette sur la planche ; le prénom est noté. Rien n'est écrit dans StorePOS. */
function blocPrixFiche(p) {
  const m = modifsEnAttente()[p.e], a = auteur('modifs', p.e);
  return `<div class="carte" style="display:grid;gap:8px">
    ${m && m.prix != null ? `<div class="note">Nouveau prix en attente d'import : <b>${euros(m.prix)}</b>${a && a.par ? ` (${esc(a.par)})` : ''}</div>` : ''}
    <label class="fort" for="fiche-pv">Changer le prix de vente</label>
    <div class="duo"><input class="champ" id="fiche-pv" inputmode="decimal" placeholder="${p.prix != null ? euros(p.prix) : 'en €'}" style="font-size:18px"><button class="btn btn--secondaire" data-action="prix-changer" data-e="${esc(p.e)}">Changer</button></div>
    <div class="note">Le prix part dans le fichier d'import StorePOS (lien « Fichier d'import » sur l'accueil) et l'étiquette sur la planche.</div></div>`;
}

function inconnu(code) {
  courant = null;
  afficher(`<div class="scr cb">${barreMode(mode, '', true)}
  <div class="scr__corps">
    <h1 class="titre-1">Code inconnu</h1>
    <div class="carte" style="display:grid;gap:12px"><div class="titre-2">${esc(code)}</div>
      <div>Ce code n'est pas dans les produits chargés.</div>
      <div class="note">Il est noté dans « Pas encore en caisse »\u00a0: la fiche se crée de là (OpenFoodFacts, fichier d'import StorePOS). S'il vient d'être créé en caisse, il arrivera demain dans « Créés en caisse ».</div>
      ${estInvite() ? '' : '<button class="btn btn--secondaire" data-action="inconnus">Voir ces codes</button>'}</div>
  </div>
  <div class="scr__bas"><button class="btn btn--principal" data-action="scanner">${icone('scan')}Scanner un autre produit</button>
  <button class="btn btn--secondaire" data-action="accueil">Retour à l'accueil</button></div></div>`);
}

function donnees(message = '') {
  const v1 = donneesV1Disponibles();
  const m = etat.meta;
  const ligne = (t, x) => `<div class="info"><span>${t}</span><b style="font:600 18px/24px var(--font-texte);text-align:right">${x ? `${esc(x.nom)}<br><span class="note">${x.lignes.toLocaleString('fr-FR')} lignes${x.jours ? ` · ${x.jours} jours` : ''}</span>` : '<span class="note">aucun</span>'}</b></div>`;
  afficher(`<div class="scr cb">${barreMode('magasin', 'Données', true)}
  <div class="scr__corps">
    <h1 class="titre-1">Mettre à jour</h1>
    ${message ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>${esc(message)}</span></div>` : ''}
    <div>${ventesNF() ? "Choisis l'export des produits de StorePOS. Les ventes arrivent toutes seules, chaque matin, depuis les tickets de caisse." : "Choisis les deux exports de StorePOS : le fichier des produits et le fichier des ventes (Vente PLU). L'appli reconnaît chacun toute seule."}</div>
    <div class="infos carte">${ligne('Produits', m.base)}${ligne('Ventes', m.ventes)}</div>
    ${ligneVentes()}
    <div class="note">Rien n'est envoyé à la caisse : l'appli lit seulement.</div>
    <div data-zone-msg></div>
  </div>
  <div class="scr__bas">
    ${estRelie() ? `<button class="btn btn--principal" data-action="exports-drive">${icone('import')}Prendre les derniers exports du Drive</button>` : ''}
    <label class="btn ${estRelie() ? 'btn--secondaire' : 'btn--principal'}">${icone('import')}Choisir les fichiers<input type="file" accept=".xlsx,.csv,.txt" multiple hidden data-fichiers></label>
    ${v1 ? `<button class="btn btn--secondaire" data-action="reprendre-v1">Reprendre les données de l'appli actuelle</button>` : ''}
    <button class="btn btn--discret" data-action="accueil">Retour</button>
  </div></div>`);
  app.querySelector('[data-fichiers]').onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    const zone = app.querySelector('[data-zone-msg]');
    // les produits d'abord, les ventes ensuite
    files.sort((a, b) => (/vente|plu/i.test(a.name) ? 1 : 0) - (/vente|plu/i.test(b.name) ? 1 : 0));
    const faits = [];
    for (const f of files) {
      zone.innerHTML = `<div class="note">Lecture de ${esc(f.name)}…</div>`;
      try { const r = await importerFichier(f); faits.push(`${nomImport(r)} : ${r.lignes.toLocaleString('fr-FR')} lignes`); }
      catch (x) { zone.innerHTML = `<div class="bandeau bandeau--erreur">${icone('alerte', 'cb-ico cb-ico--24')}<span>${esc(f.name)} : ${esc(x.message)}</span></div>`; return; }
    }
    donnees();
    toast(faits.join(' · '));
  };
}

function liste() {
  const L = etat.liste;
  afficher(`<div class="scr cb">${barreMode('achat', '', true)}
  <div class="scr__corps">
    <h1 class="titre-1">Ma liste d'achat</h1>
    ${L.length && grandAvecNav() ? tableauListe(L) : L.length ? L.map((x, i) => `<div class="ligne"><div class="ligne__txt"><div class="ligne__titre">${esc(joli(x.lib))}</div><div class="ligne__detail">${esc(x.raison || '')}</div></div><b style="font:700 28px/1 var(--font-titre);color:var(--achat)">${x.qte}</b><button class="btn btn--discret" data-action="retirer" data-i="${i}" aria-label="Retirer">${icone('x', 'cb-ico cb-ico--24')}</button></div>`).join('')
      : `<div class="carte"><div class="titre-2">La liste est vide.</div><div class="note" style="margin-top:8px">En mode Achat, scanne un produit puis touche « Ajouter à ma liste ».</div></div>`}
  </div>
  <div class="scr__bas"><button class="btn btn--principal btn--achat" data-action="scanner-achat">${icone('scan')}Scanner en mode Achat</button>
  ${L.length ? `<button class="btn btn--secondaire" data-action="vider">Vider la liste</button>` : ''}</div></div>`, 'liste');
}

/** Grand écran : la liste d'achat en tableau triable (produit, fournisseur, quantité, pourquoi). */
function tableauListe(L) {
  return `<div class="carte tab-carte"><div class="tab-defile"><table class="tab tab-triable" data-tri-cle="liste"><thead><tr>${th(0, 'Produit')}${th(1, 'Fournisseur')}${th(2, 'Quantité', 'num', 'num')}${th(3, 'Pourquoi')}<th><span class="sr">Retirer</span></th></tr></thead><tbody>
    ${L.map((x, i) => { const o = trouver(x.e) || {}; return `<tr><td><button class="tab-lien" data-action="ouvrir-fiche" data-e="${esc(x.e)}">${esc(joli(x.lib))}</button></td><td>${esc(o.four || '—')}</td><td class="num" data-v="${x.qte}"><b class="tab-qte">${x.qte}</b></td><td class="note">${esc(x.raison || '')}</td><td><button class="btn btn--discret" data-action="retirer" data-i="${i}" aria-label="Retirer ${esc(joli(x.lib))}">${icone('x', 'cb-ico cb-ico--24')}</button></td></tr>`; }).join('')}
  </tbody></table></div></div>`;
}

function reglages() {
  const s = etat.reglages.semaines;
  afficher(`<div class="scr cb">${barreMode('magasin', 'Réglages', true)}
  <div class="scr__corps">
    <h1 class="titre-1">Réglages</h1>
    <div class="carte" style="display:grid;gap:16px">
      <div class="titre-3">Tu fais tes achats… (par défaut)</div>
      ${[1, 2, 3, 4].map(n => `<button class="btn ${n === s ? 'btn--achat' : 'btn--secondaire'}" data-action="semaines" data-n="${n}" style="width:100%">${n === 1 ? 'Chaque semaine' : `Toutes les ${n} semaines`}</button>`).join('')}
      <div class="note">La quantité proposée couvre la période jusqu'au prochain achat. Chaque fournisseur a son rythme dans le Conseil d'achat ; celui-ci sert pour ceux que tu n'as pas encore réglés.</div>
    </div>
    <div class="carte" style="display:grid;gap:12px">
      <div class="titre-3">Liaison avec le Drive</div>
      ${estRelie() ? `<div class="bandeau" style="background:var(--succes-fond);color:var(--succes)">${icone('check', 'cb-ico cb-ico--24')}<span>Relié au Drive du magasin</span></div>
        <button class="btn btn--secondaire" data-action="tester-script" style="width:100%">Tester la connexion Apps Script</button><div data-msg-test></div>
        </div>${blocInviter()}<div class="carte" style="display:grid;gap:12px">
        <button class="btn btn--secondaire" data-action="delier" style="width:100%">Délier cet appareil</button>`
      : `<div class="note">Adresse et clé fournies à l'installation du script. Elles restent sur cet appareil.</div>
        <label class="fort" for="drv-url">Adresse (finit par /exec)</label><input class="champ" id="drv-url" autocomplete="off" autocapitalize="off" spellcheck="false" style="font-size:18px">
        <label class="fort" for="drv-cle">Clé</label><input class="champ" id="drv-cle" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" style="font-size:18px">
        <button class="btn btn--principal" data-action="relier">Tester et relier</button><div data-msg-drive></div>`}
    </div>
    ${blocAppareils()}
    ${estAdmin() ? blocNotifications() : ''}
    ${estAdmin() ? blocPersonnes() + blocVerrou() : ''}
    ${blocCaisse()}
    <div class="note">Version : lot 1 + liaison Drive. Données : ${resumeDonnees()}</div>
  </div>
  <div class="scr__bas"><button class="btn btn--principal" data-action="fin-reglages">Terminé</button></div></div>`, 'reglages');
  brancherVerrou(nav); remplirAppareils(); if (estAdmin()) remplirNotifications(nav);
}

const nomVu = x => `${nomFournisseur(x, fournisseursCaisse())} · ${new Date((x.date || String(x.cree).slice(0, 10)) + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
let erreurAT = '', seqAT = 0; // seul le dernier appel à « À traiter » décide du message d'erreur
const MSG_ERREUR_DRIVE = 'Erreur de connexion au Drive. Vérifie que Code.gs est à jour et redéployé.';
function aTraiter(message = '') {
  const vue = vueAT();
  const ancien = estRelie() && (cacheAT.elements || []).some(x => !x.date); // un script d'avant la version 4 ne renvoie pas la date de facture
  const erreur = estRelie() && navigator.onLine ? (erreurAT || (ancien ? MSG_ERREUR_DRIVE + ' (script ancien)' : '')) : '';
  const st = ecranCourant === 'atraiter' ? (document.querySelector('.scr__corps')?.scrollTop || 0) : 0;
  afficher(ecranATraiter({ relie: estRelie(), elements: vue.gardes, masques: vue.masques, actif: vue.actif, recu: cacheAT.recu, derniere: cacheAT.derniere, message, erreur, liste: fournisseursCaisse() }), 'atraiter');
  if (st && ecranCourant === 'atraiter') document.querySelector('.scr__corps').scrollTop = st;
}
/** Montants et nombres de produits : cache du Drive d'abord, puis première lecture des PDF qui n'en ont pas encore. */
async function chargerEnFond() {
  if (!estRelie() || !navigator.onLine) return;
  try { const r = await envoyerMarques(); if (r) { cacheAT = r; if (ecranCourant === 'atraiter') aTraiter(); } } catch (x) { }
  const el = vueAT().gardes;
  try { if (await chargerCache(el) && ecranCourant === 'atraiter') aTraiter(); }
  catch (x) { console.error('[V2/ATraiter] cache illisible :', x.message); }
  lirePremieres(el, { quandFini: () => { if (ecranCourant === 'atraiter') aTraiter(); }, encore: () => ecranCourant === 'atraiter' });
}

function pasEncore(quoi) {
  afficher(`<div class="scr cb">${barreMode(quoi === 'inventaire' ? 'inventaire' : 'magasin', '', true)}
  <div class="scr__corps"><h1 class="titre-1">${quoi === 'inventaire' ? 'Inventaire' : 'Factures'}</h1>
  <div class="carte"><div class="titre-2">Pour l'instant, dans l'appli actuelle.</div>
  <div class="note" style="margin-top:8px">${quoi === 'inventaire' ? "L'inventaire et le fichier de comptage restent dans l'appli actuelle jusqu'au lot Inventaire." : 'La lecture des factures arrive dans un prochain lot.'}</div></div></div>
  <div class="scr__bas"><a class="btn btn--principal" href="../" style="text-decoration:none">Ouvrir l'appli actuelle</a>
  <button class="btn btn--discret" data-action="accueil">Retour</button></div></div>`);
}

function ecranRuptures() {
  const L = ruptures();
  afficher(`<div class="scr cb">${barreMode('magasin', 'Rayons vides', true)}<div class="scr__corps">
    <h1 class="titre-1">Rayons vides</h1>
    ${L.length ? L.map(x => `<div class="ligne"><button class="ligne__txt" data-action="ouvrir-fiche" data-e="${esc(x.e)}" style="border:0;background:none;font:inherit;text-align:left;padding:0;min-height:48px"><div class="ligne__titre">${esc(joli(x.lib))}</div><div class="ligne__detail">${esc(x.par || '')} · ${new Date(x.t).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</div></button><button class="btn btn--secondaire" data-action="rup-remis" data-e="${esc(x.e)}">Remis en rayon</button></div>`).join('')
      : '<div class="carte"><div class="titre-2">Aucun rayon vide signalé.</div><div class="note" style="margin-top:8px">Après un scan, touche « Rayon vide » sur la fiche : tous les téléphones le voient.</div></div>'}
  </div><div class="scr__bas"><button class="btn btn--principal" data-action="scanner">${icone('scan')}Scanner un produit</button><button class="btn btn--discret" data-action="accueil">Retour</button></div></div>`, 'ruptures');
}

// ---------- toast avec Annuler ----------
let toastT = null;
function toast(texte, annuler) {
  document.querySelector('.toast-zone')?.remove(); clearTimeout(toastT);
  const z = document.createElement('div'); z.className = 'toast-zone cb';
  z.innerHTML = `<div class="toast" role="status">${esc(texte)}${annuler ? '<button class="btn">Annuler</button>' : ''}</div>`;
  document.body.appendChild(z);
  if (annuler) z.querySelector('button').onclick = () => { annuler(); z.remove(); };
  toastT = setTimeout(() => z.remove(), 6000);
}

// ---------- actions ----------
const donneesHebdo = () => ({ elements: vueAT().gardes, aFaire: [['a-traiter', 'Factures à traiter', nouveaux()], ['crees', 'Produits créés en caisse', nbCrees()], ['inconnus', 'Codes pas encore en caisse', aIdentifier().length], ['etiq-refaire-voir', 'Étiquettes à refaire', aRefaire().length], ['prix', 'Prix à revoir', nbPrixARevoir()], ['noms', "Noms d'étiquette à revoir", nbNomsARevoir()]] });
const nav = { afficher: (h, n) => afficher(h, n), toast: (t, f) => toast(t, f), donnees: m => donnees(m), sync: () => syncFond(true), reglages: () => reglages(), accueil: () => accueil(), factures: () => cacheAT.elements || [] };
app.addEventListener('click', async e => {
  const b = e.target.closest('[data-action]'); if (!b) return;
  const a = b.dataset.action;
  if (await actionAide(a, b, nav, ecranCourant)) return; // l'Aide passe dans tous les modes : elle ne lit aucune donnée du magasin
  if (estInventoriste() && !/^(inv-.*|accueil)$/.test(a)) { console.warn('[V2/Inventaire] action refusée :', a); return accueil(); }
  if (a === 'inv-quitter') { await terminerInventaire(true); return; }
  if (!modeCaisse() && actionProtegee(a, b)) { console.warn('[V2/Verrou] réservé au responsable :', a); return ecranVerrou(nav); }
  if (/^at-/.test(a) || a === 'rafraichir' || a === 'traite' || a === 'a-traiter' || a === 'tester-script') console.log(`[V2/ATraiter] clic « ${a} »${b.dataset.id ? ' facture ' + b.dataset.id : ''}`);
  if (await actionEtiquettes(a, b, nav)) return;
  if (interditEnCaisse(a)) { console.warn('[V2/Caisse] action refusée :', a); return accueil(); }
  if (await actionCaisse(a, b, nav)) return;
  if (await actionComptage(a, b, nav)) return;
  if (await actionInventaire(a, b, nav, { urlLien: urlInventaire, factures: nav.factures, entre: async () => { urlInventaire = ''; await accueil(); if (zoneVenue) { const z = zoneVenue; zoneVenue = ''; allerZone(z, nav); } } })) return;
  if (estInvite() && /^(crees|cre-.*)$/.test(a)) return accueil();
  if (await actionCrees(a, b, nav)) return;
  if (await actionInconnus(a, b, nav)) return;
  if (await actionRamadan(a, b, nav)) return;
  if (await actionConseil(a, b, nav)) return;
  if (await actionAffiches(a, b, nav)) return;
  if (await actionFacture(a, b, nav)) return;
  if (estInvite() && INTERDIT_INVITE.test(a)) { console.warn('[V2/Invité] action refusée :', a); return accueil(); }
  if (await actionMessages(a, b, nav)) return;
  if (await actionAppareils(a, b, nav)) return;
  if (await actionNotifications(a, b, nav)) return;
  if (await actionRuptures(a, b, nav, () => { if (ecranCourant === 'fiche' && courant) fiche(courant.produit); else if (ecranCourant === 'ruptures') ecranRuptures(); else if (ecranCourant === 'rapport' || ecranCourant === 'conseil') b.closest('.ligne')?.remove(); else accueil(); })) return;
  if (a === 'rup-liste') return ecranRuptures();
  if (a === 'prix-changer') {
    const e = b.dataset.e, o = etat.produits[e], pv = Number(String(app.querySelector('#fiche-pv')?.value || '').replace(',', '.').replace(/[^\d.]/g, ''));
    if (!o || !(pv > 0) || pv > 9999) { toast('Écris le nouveau prix, par exemple 2,50'); return; }
    const defaire = await proposerPrix(e, pv, `Changé sur la fiche par ${quiNom()}`), etq = await ajouterEtiquettes([e]);
    fiche(o);
    toast(`${joli(o.lib)} : ${euros(pv)} en attente d'import${etq.length ? ', étiquette ajoutée' : ''}`, async () => { await defaire(); await retirerEtiquettes(etq); if (ecranCourant === 'fiche') fiche(o); });
    return;
  }
  if (await actionNoms(a, b, nav)) return;
  if (await actionPrix(a, b, nav)) return;
  if (await actionHebdo(a, b, nav, donneesHebdo)) return;
  if (await actionRapport(a, b, nav)) return;
  if (await actionSuivi(a, b, nav)) return;
  if (await actionABC(a, b, nav)) return;
  if (await actionPilotage(a, b, nav)) return;
  if (await actionPanier(a, b, nav)) return;
  if (await actionPertes(a, b, nav)) return;
  if (await actionVentes(a, b, nav, { ouvrirFiche: p => { mode = 'magasin'; fiche(p); } })) return;
  if (a === 'accueil') return accueil();
  if (a === 'invite-ouvrir') { afficher(ecranDemandeInvite({ etape: 1, nom: await lire('inviteNom', '') }), 'invite'); return; }
  if (a === 'invite-demander' || a === 'invite-renvoyer') {
    const nom = a === 'invite-demander' ? (app.querySelector('#inv-nom')?.value || '').trim() : (demandeInvite?.nom || '');
    if (!nom) { afficher(ecranDemandeInvite({ etape: 1, erreur: 'Écris ton prénom : le responsable saura qui demande.' }), 'invite'); return; }
    await ecrire('inviteNom', nom);
    b.disabled = true; b.textContent = 'Envoi du code…';
    try { const r = await demanderCode(urlInvitation, nom); demandeInvite = { ...r, nom }; afficher(ecranDemandeInvite({ etape: 2, minutes: r.minutes, message: 'Code envoyé au responsable.' }), 'invite'); setTimeout(() => app.querySelector('#inv-code')?.focus(), 50); }
    catch (x) { afficher(ecranDemandeInvite({ etape: demandeInvite ? 2 : 1, nom, erreur: `Pas de code envoyé : ${x.message}.` }), 'invite'); }
    return;
  }
  if (a === 'invite-valider') {
    const code = (app.querySelector('#inv-code')?.value || '').replace(/\D/g, '');
    if (code.length !== 6) { afficher(ecranDemandeInvite({ etape: 2, minutes: demandeInvite?.minutes, erreur: 'Le code a 6 chiffres.' }), 'invite'); return; }
    b.disabled = true; b.textContent = 'Vérification…';
    try {
      await validerCode(urlInvitation, demandeInvite?.demande, code);
      urlInvitation = ''; demandeInvite = null; await ecrire('inviteUrl', '');
      afficher(`<div class="scr cb"><div class="scr__corps" style="justify-content:center">${enTeteMarque()}<h1 class="titre-1">Bienvenue</h1><div class="carte"><div class="titre-2">Chargement des produits…</div><div class="note" style="margin-top:8px">Une minute au plus.</div></div></div></div>`, 'invite');
      try { await prendreExports({ forcer: true }); } catch (x) { console.error('[V2/Invité] produits :', x.message); }
      surveillerInvite(); accueil(); toast(`Session ouverte pour ${resteInvite(finInvite())}`);
    } catch (x) { afficher(ecranDemandeInvite({ etape: 2, minutes: demandeInvite?.minutes, erreur: x.message.replace(/^./, c => c.toUpperCase()) + '.' }), 'invite'); }
    return;
  }
  if (a === 'invite-quitter') { await terminerInvite(); return; }
  if (a === 'invite-lien') {
    const lien = lienInvitation(); if (!lien) return;
    const zone = app.querySelector('[data-msg-invite]');
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title: 'Accès invité', text: 'Ouvre ce lien sur ton téléphone, puis touche « Mode invité ».', url: lien }); return; }
    } catch (x) { if (x && x.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(lien); zone.innerHTML = '<div class="note">Lien copié : colle-le dans un message.</div>'; }
    catch (x) { zone.innerHTML = `<div class="note" style="word-break:break-all">${esc(lien)}</div>`; }
    return;
  }
  if (a === 'invite-arreter') {
    const zone = app.querySelector('[data-msg-invite]');
    try { const n = await arreterInvites(); zone.innerHTML = `<div class="note">${n ? `${n} session(s) arrêtée(s).` : 'Aucune session en cours.'} Les téléphones invités s'effacent à leur prochain appel.</div>`; }
    catch (x) { zone.innerHTML = `<div class="bandeau bandeau--erreur"><span>${esc(x.message)}</span></div>`; }
    return;
  }
  if (a === 'mode') { if (b.dataset.mode === 'inventaire') { if (estAdmin()) return actionInventaire('inventaire', b, nav); return pasEncore('inventaire'); } return ouvrirMode(b.dataset.mode); }
  if (a === 'at-onglet') { choisirOnglet(b.dataset.o); aTraiter(); document.querySelector('.scr__corps').scrollTop = 0; return; }
  if (a === 'at-voir') {
    const id = b.dataset.id, x = (cacheAT.elements || []).find(y => y.id === id); if (!x) return;
    const texte = b.textContent; b.disabled = true; b.textContent = 'Ouverture…';
    try {
      const f = await fichierFacture(id);
      b.disabled = false; b.textContent = texte;
      console.log(`[V2/ATraiter] aperçu : ${f.name}, ${f.size} octets, ${f.type}`);
      await ouvrirVisionneuse(f, nomVu(x), () => actionFacture('fac-ouvrir', { dataset: { id, date: x.date || '' } }, nav));
    } catch (er) { console.error('[V2/ATraiter] aperçu impossible :', er.message); aTraiter(`Aperçu impossible : ${er.message}.`); }
    return;
  }
  if (a === 'at-traiter') {
    const id = b.dataset.id, date = b.dataset.date || '';
    b.disabled = true;
    try {
      if (estEnCours(id) && await reprendreEnCours(id, nav)) return;
      await actionFacture('fac-ouvrir', { dataset: { id, date } }, nav);
    } catch (er) { console.error('[V2/ATraiter] ouverture impossible :', er.message); aTraiter(`Ouverture impossible : ${er.message}.`); }
    return;
  }
  if (a === 'at-reessayer') {
    b.disabled = true; b.textContent = 'Je réessaie…';
    const n = ++seqAT;
    try { cacheAT = await majATraiter(); erreurAT = ''; } catch (x) { if (n === seqAT) erreurAT = MSG_ERREUR_DRIVE; console.error('[V2/ATraiter] échec :', x.message); }
    aTraiter(); chargerEnFond(); return;
  }
  if (a === 'tester-script') {
    const zone = app.querySelector('[data-msg-test]'); zone.innerHTML = '<div class="note">Test du script…</div>';
    const r = await testerScript();
    zone.innerHTML = r.ok ? `<div class="bandeau" style="background:var(--succes-fond);color:var(--succes)">${icone('check', 'cb-ico cb-ico--24')}<span>${esc(r.message)}</span></div>`
      : `<div class="bandeau bandeau--erreur">${icone('alerte', 'cb-ico cb-ico--24')}<span>${esc(r.message)}</span></div>`;
    return;
  }
  if (a === 'ouvrir-fiche') { const p = trouver(b.dataset.e); return p && fiche(p); }
  if (a === 'scanner') return scanner(mode);
  if (a === 'scanner-achat') return scanner('achat');
  if (a === 'donnees') return donnees();
  if (a === 'liste') { liste(); return syncFond(true); }
  if (a === 'reglages') { reglages(); if (b.dataset.vers) document.getElementById(b.dataset.vers)?.scrollIntoView({ block: 'start' }); return; }
  if (a === 'a-traiter') { aTraiter(); chargerEnFond(); return; }
  if (a === 'rafraichir') {
    b.disabled = true; b.innerHTML = 'Je regarde le Drive…';
    try { await envoyerMarques(); } catch (x) { }
    const nR = ++seqAT;
    try { cacheAT = await rafraichirMaintenant(); erreurAT = ''; aTraiter(cacheAT.occupe ? 'Un passage était déjà en cours : la liste est celle du dernier passage.' : ''); toast(cacheAT.ajoutes ? `${cacheAT.ajoutes} nouvelle(s) facture(s)` : 'Rien de nouveau sur le Drive'); }
    catch (x) { if (nR === seqAT) erreurAT = MSG_ERREUR_DRIVE; console.error('[V2/ATraiter] échec :', x.message); aTraiter(); }
    chargerEnFond();
    return;
  }
  if (a === 'traite') {
    const id = b.dataset.id; b.disabled = true;
    try {
      const meta = await retirerEnCours(id);
      cacheAT = await marquerTraite(id, true, quiNom()); aTraiter();
      toast('Facture marquée traitée', async () => { await restaurerEnCours(id, meta); try { cacheAT = await marquerTraite(id, false); } catch (x) { } aTraiter(); });
    }
    catch (x) { b.disabled = false; toast(`Pas enregistré : ${x.message}`); }
    return;
  }
  if (a === 'relier') {
    const zone = app.querySelector('[data-msg-drive]'); zone.innerHTML = '<div class="note">Test de la liaison…</div>';
    try { await relier(app.querySelector('#drv-url').value, app.querySelector('#drv-cle').value); reglages(); toast('Relié au Drive'); syncFond(true); caissiersEnPersonnes().then(() => demarrerSynchro()); }
    catch (x) { zone.innerHTML = `<div class="bandeau bandeau--erreur">${icone('alerte', 'cb-ico cb-ico--24')}<span>${esc(x.message)}</span></div>`; }
    return;
  }
  if (a === 'delier') { await arreterNotifications(); await delier(); cacheAT = { derniere: null, elements: [] }; await ecrire('aTraiter', cacheAT); return reglages(); }
  if (a === 'fin-reglages') { const n = (app.querySelector('#nom-app')?.value || '').trim().slice(0, 30); if (n !== nomApp()) { await nommerAppareil(n); fixerAppareil({ id: appareilId(), nom: n }); synchroniser().catch(() => { }); } nomAppareil = n; return accueil(); }
  if (a === 'exports-drive') {
    b.disabled = true; b.innerHTML = 'Lecture des exports du Drive…';
    try { const f = await prendreExports({ forcer: true }); donnees(); toast(f.map(r => `${nomImport(r)} : ${r.lignes.toLocaleString('fr-FR')} lignes`).join(' · ') || 'Aucun export trouvé'); }
    catch (x) { donnees(`Impossible de lire les exports : ${x.message}.`); }
    return;
  }
  if (a === 'reprendre-v1') { const n = await reprendreV1(); donnees(); toast(`${n.toLocaleString('fr-FR')} produits repris de l'appli actuelle`); return; }
  if (a === 'semaines') { etat.reglages.semaines = +b.dataset.n; await sauverReglages(); return reglages(); }
  if ((a === 'plus' || a === 'moins') && courant) {
    courant.qte = Math.max(0, courant.qte + (a === 'plus' ? 1 : -1));
    const q = app.querySelector('[data-qte]'); if (q) q.textContent = courant.qte;
    return;
  }
  if (a === 'ajouter' && courant) {
    const p = courant.produit, c = calculAchat(p, meta(), etat.reglages);
    const avant = etat.liste.slice();
    const i = etat.liste.findIndex(x => x.e === p.e);
    const ligne = { e: p.e, lib: p.lib, qte: courant.qte, raison: courant.raison || (c.parSemaine != null ? `il en part ${c.parSemaine < 1 ? "moins d'un" : Math.round(c.parSemaine)} par semaine` : ''), date: new Date().toISOString() };
    if (i >= 0) etat.liste[i] = ligne; else etat.liste.push(ligne);
    delete etat.listeSupprimes[p.e];
    await sauverListe(); planifierSync();
    toast(`${courant.qte} × ${joli(p.lib)} ajouté à la liste`, async () => { etat.liste = avant; if (i < 0) etat.listeSupprimes[p.e] = new Date().toISOString(); await sauverListe(); planifierSync(); });
    return;
  }
  if (a === 'retirer') {
    const avant = etat.liste.slice(), suppAvant = { ...etat.listeSupprimes }; const x = etat.liste.splice(+b.dataset.i, 1)[0];
    etat.listeSupprimes[x.e] = new Date().toISOString();
    await sauverListe(); liste(); planifierSync();
    toast(`${joli(x.lib)} retiré`, async () => { etat.liste = avant.map(l => l.e === x.e ? { ...l, date: new Date().toISOString() } : l); etat.listeSupprimes = suppAvant; await sauverListe(); liste(); planifierSync(); });
    return;
  }
  if (a === 'vider') {
    const avant = etat.liste.slice(), suppAvant = { ...etat.listeSupprimes }, maintenant = new Date().toISOString();
    for (const l of avant) etat.listeSupprimes[l.e] = maintenant;
    etat.liste = []; await sauverListe(); liste(); planifierSync();
    toast('Liste vidée', async () => { const t = new Date().toISOString(); etat.liste = avant.map(l => ({ ...l, date: t })); etat.listeSupprimes = suppAvant; await sauverListe(); liste(); planifierSync(); });
  }
});

brancherFacture(app, nav);

ecouterDouchette(code => { if (!document.querySelector('.scan-plein')) resultat(code); });

// ---------- mode invité : fin de session ----------
// L'invité ne fait que des étiquettes : tout le reste est refusé (et le serveur ne lui donne que les produits).
const INTERDIT_INVITE = /^(inventaire|inv-.*|invf-.*|invg-.*|noms|nom-.*|prix|prix-.*|hebdo|rapport|rap-.*|dormants|dor-.*|nouveaux|suivi-.*|etiq-refaire-.*|etiq-lettre|etiq-rayon|etiq-rayon-.*|factures|fac-.*|a-traiter|at-.*|rafraichir|traite|reglages|fin-reglages|relier|delier|tester-script|donnees|exports-drive|reprendre-v1|mode|scanner|scanner-achat|liste|ouvrir-fiche|vider|retirer|affiches|af-.*|inconnus|inc-.*|crees|cre-.*|caisse-.*|conseil|cons-.*|besoins-.*|ramadan|ram-.*|affluence|aff-.*|objectif|chiffres|chiffres-.*|panier|ensemble|ens-.*|pertes|per-.*|invite-lien|invite-arreter|messages|msg-.*|rup-.*|qui|qui-.*|app-.*|pers-.*|verrou-.*|prix-changer|ventes|ven-.*)$/;
let minuteurInvite = null;
function surveillerInvite() {
  clearInterval(minuteurInvite);
  minuteurInvite = setInterval(() => {
    if (!estInvite()) return clearInterval(minuteurInvite);
    if (Date.now() >= finInvite()) return terminerInvite();
    const z = document.querySelector('[data-reste]'); if (z) z.textContent = resteInvite(finInvite());
  }, 20000);
}
/** Fin des 6 heures, session coupée par le responsable, ou « Quitter » : tout ce que le téléphone a reçu est effacé. */
async function terminerInvite() {
  clearInterval(minuteurInvite);
  console.log('[V2/Invité] fin de session : effacement des données');
  await toutEffacer();
  await chargerConfig();
  urlInvitation = '';
  afficher(ecranInviteFini(), 'invite-fini');
}
// ---------- inventoriste : fin de journée, inventaire fermé ou « Quitter » ----------
async function terminerInventaire(volontaire = false) {
  const reste = await dernierEnvoi();
  if (volontaire && reste > 0 && !confirmerQuitter) { confirmerQuitter = true; toast(`${reste} comptage(s) pas encore envoyé(s) : retrouve du réseau, ou touche encore « Quitter » pour les perdre.`); setTimeout(() => { confirmerQuitter = false; }, 8000); return; }
  console.log('[V2/Inventaire] fin de session : effacement des données');
  oublierCourant(); await toutEffacer(); await chargerConfig(); await chargerComptage(); urlInventaire = '';
  afficher(`<div class="scr cb"><div class="scr__corps" style="justify-content:center"><h1 class="titre-1">Merci</h1><div class="carte"><div class="titre-2">L'inventaire est fini pour toi aujourd'hui.</div><div class="note" style="margin-top:8px">Tes comptages sont envoyés et ce téléphone a été effacé. Demain, rouvre le lien et tape le nouveau code.</div></div></div></div>`, 'inv-fini');
}
let confirmerQuitter = false;
siInventaireFini(() => { if (estInventoriste()) terminerInventaire(); });
siInconnuChange(() => planifierSync());
siInviteFini(() => { if (estInvite()) terminerInvite(); });
// Version 12 : appareil coupé dans les Réglages d'un autre téléphone → le script refuse cet identifiant ; ce téléphone s'efface.
let coupe = false;
siCoupe(async () => {
  if (coupe) return; coupe = true;
  console.log('[V2/Appareils] appareil coupé : effacement des données');
  await arreterNotifications(false); reinitialiserNotifications(); oublierSynchro(); await toutEffacer(); await chargerConfig(); await chargerCrees(); await chargerQui(); await chargerMessages(); await chargerRuptures(); await chargerFacture(); await chargerEtiquettes();
  afficher(`<div class="scr cb"><div class="scr__corps" style="justify-content:center"><h1 class="titre-1">Appareil coupé</h1><div class="carte"><div class="titre-2">Ce téléphone a été coupé par le responsable.</div><div class="note" style="margin-top:8px">Ses données ont été effacées. Le travail du magasin est gardé dans le Drive. Pour le reprendre, le responsable le rétablit dans Réglages › Appareils connectés, puis saisit la clé ici.</div></div></div><div class="scr__bas"><button class="btn btn--principal" data-action="reglages">Réglages</button></div></div>`, 'coupe');
  coupe = false;
});
// Après chaque synchronisation qui a reçu quelque chose, l'écran ouvert se met à jour (sauf pendant la saisie).
let tick = 0;
surSynchro(({ recus, local } = {}) => { // l'écran Messages se met à jour lui-même, bulle par bulle, même pendant la saisie
  if (local || !recus) return;
  const tape = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (tape || document.querySelector('.scan-plein, .toast-zone')) return;
  if (ecranCourant === 'accueil') accueil();
  else if (ecranCourant === 'ruptures') ecranRuptures();
});
setInterval(async () => {
  if (document.visibilityState !== 'visible' || !estAdmin() || !navigator.onLine) return;
  envoyerMediasEnAttente();
  if (++tick % 4) return; // liste d'achat et produits inconnus : une fois par minute (ils ont leur propre document)
  try { if (await synchroniserListe() && ecranCourant === 'liste') liste(); } catch (x) { }
  try { await synchroniserInconnus(); } catch (x) { }
  try { if (await synchroniserStatuts()) rafraichirCrees(nav); } catch (x) { }
}, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && estInvite() && Date.now() >= finInvite()) terminerInvite(); });

// ---------- synchronisation en fond ----------
let syncT = null, dernierSync = 0, syncEnCours = false;
function planifierSync() { clearTimeout(syncT); syncT = setTimeout(() => syncFond(true), 3000); }
async function syncFond(force = false) {
  if (!estRelie() || syncEnCours || !navigator.onLine) return;
  if (!force && Date.now() - dernierSync < 120000) return;
  syncEnCours = true; dernierSync = Date.now();
  try {
    if (!estInvite()) { try { await envoyerMarques(); } catch (x) { } const n = ++seqAT; try { const v = await majATraiter(); if (n === seqAT) { cacheAT = v; erreurAT = ''; } } catch (x) { if (n === seqAT) erreurAT = MSG_ERREUR_DRIVE; console.error('[V2/ATraiter] échec :', x.message); } }
    try {
      const faits = await prendreExports();
      if (faits.length) toast(`Mis à jour depuis le Drive : ${faits.map(r => nomImport(r).toLowerCase()).join(' et ')}`);
    } catch (x) { }
    if (estAdmin()) { try { await synchroniserVentes(); } catch (x) { console.warn('[V2/Ventes]', x.message); } try { await majRapport(); } catch (x) { console.warn('[V2/Rapport]', x.message); } try { await majCrees(); } catch (x) { console.warn('[V2/Crees]', x.message); } try { await majAchatPlus(); } catch (x) { console.warn('[V2/Achat]', x.message); } try { await majABC(); } catch (x) { console.warn('[V2/ABC]', x.message); } }
    try { if (await lire('listeAEnvoyer', false) || force || ecranCourant === 'liste') await synchroniserListe(); } catch (x) { }
    if (!estInvite()) { try { if (await lire('inconnusAEnvoyer', false) || force) await synchroniserInconnus(); } catch (x) { } }
  } finally {
    syncEnCours = false;
    if (ecranCourant === 'accueil') accueil();
    else if (ecranCourant === 'crees') rafraichirCrees(nav);
    else if (ecranCourant === 'liste') liste();
    else if (ecranCourant === 'atraiter') { aTraiter(); chargerEnFond(); }
  }
}
window.addEventListener('online', () => syncFond(true));
// une feuille de sous-zone scannée avec l'appareil photo pendant que l'appli est ouverte (même onglet)
window.addEventListener('hashchange', () => {
  const f = filDuLien(location.hash); if (f) { history.replaceState(null, '', location.pathname + location.search); ouvrirConversation(f); return; }
  const z = zoneDuQr(location.hash); if (!z) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (estInventoriste() || (estAdmin() && inventaireCourant() && !inventaireCourant().ferme)) allerZone(z, nav); else zoneVenue = z;
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncFond(); });

/** Une notification touchée : sa conversation, par-dessus ce qui était ouvert. En mode caisse, l'écran Caisse reste (les messages y sont cachés). */
async function ouvrirConversation(f) {
  if (!pilotPret) { filVenu = f; return; }
  if (!estAdmin() || modeCaisse()) return;
  fermerAide(); document.getElementById('visionneuse')?.remove(); 
  const scan = document.querySelector('.scan-plein .mode__fermer'); if (scan) { scan.click(); await new Promise(r => setTimeout(r, 300)); } // la caméra s'éteint, l'écran d'avant se redessine
  await ouvrirFil(f, nav);
}

// ---------- démarrage ----------
(async () => {
  await charger();
  await chargerConfig();
  // lien d'invitation (#invite=…) : gardé tant que le code n'est pas validé, puis retiré de l'adresse
  const venue = urlDuLien(), venueInv = urlInventaireDuLien();
  if (venue && !estAdmin()) { urlInvitation = venue; await ecrire('inviteUrl', venue); }
  else if (!estRelie()) { const u = await lire('inviteUrl', ''); if (urlValide(u)) urlInvitation = u; }
  if (venueInv && !estAdmin() && !estInventoriste()) { urlInventaire = venueInv; urlInvitation = ''; await ecrire('inventaireUrl', venueInv); }
  else if (!estRelie() && !estInventoriste()) { const u = await lire('inventaireUrl', ''); if (urlValide(u)) urlInventaire = u; }
  zoneVenue = zoneDuQr(location.hash); filVenu = filDuLien(location.hash);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (estInvite() && finInvite() <= Date.now()) { await terminerInvite(); return; }
  if (estInvite()) surveillerInvite();
  await chargerEtiquettes();
  await chargerNoms();
  await chargerComptage();
  await chargerVentes(); await chargerRapport(); await chargerSuivi(); await chargerDecisions(); await chargerFiches(); await chargerABC(); await chargerPilotage(); await chargerPanier(); await chargerPertes(); await chargerModuleVentes();
  await chargerFacture(); await chargerCodesLus(); await chargerCrees();
  await chargerAffiches();
  await chargerConseil(); await chargerAchatPlus();
  await chargerInconnus();
  await chargerCaisse();
  await chargerLectures();
  cacheAT = await aTraiterEnCache();
  await chargerQui(); nomAppareil = nomApp(); fixerAppareil({ id: appareilId(), nom: nomAppareil });
  await chargerRuptures(); await chargerMessages();
  if (estAdmin()) await caissiersEnPersonnes();
  await installerAide({
    public: () => modeCaisse() ? 'caisse' : estInventoriste() ? 'inventaire' : estInvite() ? 'invite' : 'tous',
    langueDeLaPersonne: () => (utilisateur() ? langueDe(utilisateur().id) : ''),
    fixerLangueDeLaPersonne: l => (utilisateur() && !modeCaisse() ? fixerLangue(utilisateur().id, l) : null),
    envoyerAuResponsable: texte => envoyerAuResponsable(texte),
    toast: (t, f) => toast(t, f)
  });
  installerGrand({
    peutNaviguer, nomAppareil: () => nomApp(),
    compteurs: () => ({ aTraiter: nouveaux(), messages: nonLus(), liste: etat.liste.length, refaire: aRefaire().length, crees: nbCrees(), rapport: !!rapportDuMatin() }),
    ouvrirCode: code => { mode = 'magasin'; resultat(code); },
    chercher: q => { rechercherMD(q); const i = app.querySelector('#md-rech'); if (i) { i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); } else ouvrirMode(MD.mode === 'achat' ? 'achat' : 'magasin'); },
    changement: () => accueil()
  });
  brancherVentes(app, nav);
  await accueil();
  await installerNotifications({ ouvrir: ouvrirConversation });
  demarrerSynchro();
  pilotPret = true; if (filVenu) { const f = filVenu; filVenu = ''; await ouvrirConversation(f); }
  if (zoneVenue && (estInventoriste() || (estAdmin() && inventaireCourant() && !inventaireCourant().ferme))) { const z = zoneVenue; zoneVenue = ''; allerZone(z, nav); }
  syncFond(true);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { });
})();
