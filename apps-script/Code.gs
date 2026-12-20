/**
 * Corbeille V2 — liaison Google Drive (Apps Script).
 *
 * INSTALLATION (une fois, sur script.google.com, connecté au compte du magasin) :
 *  1. Nouveau projet « Corbeille liaison Drive », coller ce fichier à la place de Code.gs.
 *  2. Paramètres du projet › Propriétés du script › ajouter CLE_APPLI = une phrase secrète longue
 *     (au moins 24 caractères). Ne jamais l'écrire ailleurs que là et dans les Réglages de l'appli.
 *  3. Exécuter la fonction installer() une fois et accepter les autorisations Drive.
 *  4. Déployer › Nouveau déploiement › Application Web :
 *       Exécuter en tant que : moi
 *       Qui a accès : Tout le monde
 *     Copier l'adresse qui finit par /exec et la saisir dans l'appli : Réglages › Liaison avec le Drive.
 *
 * MODE INVITÉ (version 5) : après avoir recollé ce fichier, exécuter une fois installer() et accepter la nouvelle
 * autorisation « Envoyer des e-mails en votre nom » (le code d'accès part sur l'adresse du compte du magasin,
 * ou sur la propriété MAIL_ADMIN si elle existe). Puis Déployer › Gérer les déploiements › Modifier › Nouvelle version.
 *
 * INVENTAIRE CONNECTÉ (version 7) : recoller ce fichier, puis Déployer › Gérer les déploiements › Modifier › Nouvelle version.
 * Aucune nouvelle autorisation : les inventoristes entrent avec le code du jour affiché sur l'écran du gérant (pas d'e-mail).
 *
 * VENTES NF525 (version 8) : recoller ce fichier, redéployer (Nouvelle version). Le script lit, en lecture seule, le dossier
 * SAUVEGARDES STOREPOS › NF525 › DONNEES_ANALYSE (rempli chaque matin par le PC du magasin) et range un résumé des ventes
 * par jour et par produit dans APPLI V2 (fichiers jours-AAAAMM.json). Le premier passage prépare tout l'historique en quelques
 * passages du déclencheur de 15 minutes. SAUVEFISCAL (archives légales) n'est jamais ouvert.
 *
 * DONNÉES DE LA SEMAINE (version 9) : recoller ce fichier, redéployer (Nouvelle version). Aucune nouvelle autorisation.
 * Le déclencheur de 15 minutes refait une fois chaque mois de tickets pour ranger, en plus, dans APPLI V2 : resume-AAAAMM.json
 * (heures, tickets, panier, paires de produits achetés ensemble), annee-AAAA.json (ventes par semaine), index-produits.json
 * (première et dernière vente de chaque code-barres) et ramadan-jours.json. Compter une à deux heures la première fois.
 *
 * FICHE PRODUIT (version 10) : recoller ce fichier, redéployer (Nouvelle version). Aucune nouvelle autorisation, rien de nouveau
 * dans le Drive : l'action heuresProduits lit, à la demande et en lecture seule, les lignes de tickets des 3 derniers mois
 * pour donner les heures de vente d'un produit (meilleure tranche horaire sur sa fiche).
 *
 * PANIER (version 11) : recoller ce fichier, redéployer (Nouvelle version). Aucune nouvelle autorisation. Le déclencheur de 15 minutes
 * refait une fois chaque mois de tickets pour ajouter à resume-AAAAMM.json la taille des paniers (tickets de 1, 2, 3 à 5, 6 à 10 et
 * plus de 10 articles). Pendant ce temps (une à deux heures), tout le reste continue de marcher avec les résumés déjà faits.
 *
 * TROIS TÉLÉPHONES SYNCHRONISÉS (version 12) : recoller ce fichier, redéployer (Nouvelle version). Aucune nouvelle autorisation.
 * Les téléphones reliés avec la clé (Papa, Moi, Caisse) partagent leur travail (prix en attente, planche, étiquettes à refaire,
 * liste d'achat, noms, ruptures, réglages communs, personnes, messages) dans des fichiers partage-<nom>.json de APPLI V2, et les photos
 * des messages dans photo-<id>.json (APPLI V2, effacées au bout de 90 jours). Chaque téléphone a un identifiant : Réglages ›
 * Appareils connectés › « Couper cet appareil » fait refuser cet identifiant, même avec la clé.
 *
 * MESSAGES VOCAUX (version 13) : recoller ce fichier, puis Déployer › Gérer les déploiements › Modifier › Nouvelle version.
 * Aucune nouvelle autorisation. Un message vocal est un fichier audio-<id>.json de APPLI V2 (2 minutes au plus), comme les photos.
 * « Supprimer pour tout le monde » remplace le message par une marque datée (« Message supprimé ») et vide sa photo ou son vocal.
 * Photos et vocaux sont vidés au bout de 90 jours. Tant que ce script n'est pas redéployé, l'appli marche comme avant, sans vocaux.
 *
 * NOTIFICATIONS (version 14) : les téléphones sonnent quand un message ou une tâche arrive. Dans cet ordre :
 *  1. Paramètres du projet › Propriétés du script : NOTIF_URL = l'adresse du relais (https://pilot-notif.….workers.dev) et NOTIF_CLE = une
 *     phrase secrète de 24 caractères ou plus, la même que le secret NOTIF_CLE du relais chez Cloudflare. Jamais ailleurs.
 *  2. Recoller ce fichier, l'enregistrer, exécuter UNE FOIS installer() et accepter la nouvelle autorisation « Se connecter à un service
 *     externe » (sans elle, Google refuserait aussi le reste de l'appli après le redéploiement).
 *  3. Déployer › Gérer les déploiements › Modifier › Nouvelle version.
 * Les abonnements des téléphones sont dans notif-abonnements.json (APPLI V2). Sans NOTIF_URL ou NOTIF_CLE, tout le reste marche comme avant.
 *
 * CHANGER LA CLÉ : écrire la nouvelle valeur dans la propriété CLE_NOUVELLE, puis exécuter rotationCle().
 * L'ancienne clé reste acceptée 7 jours, le temps de mettre à jour chaque appareil.
 *
 * RÈGLES (voir CLAUDE.md) :
 *  - FACTURES ACHAT et EXPORTS STOREPOS sont en LECTURE SEULE : rien n'y est déplacé, renommé, supprimé ni écrit.
 *  - Ce script n'écrit que dans le dossier « APPLI V2 », rangé dans « APPLI ETIQUETTES CORBEILLE ».
 *  - Le secret n'apparaît jamais dans un journal ni dans une réponse.
 */

const VERSION = 14;
const NOM_FACTURES = 'FACTURES ACHAT';
const NOM_EXPORTS = 'EXPORTS STOREPOS';
const NOM_APPLI = 'APPLI ETIQUETTES CORBEILLE';
const NOM_V2 = 'APPLI V2';
const FICHIER_A_TRAITER = 'a-traiter.json';
const JOURS_CLE_PRECEDENTE = 7;
const FENETRE_JOURS = 90;
const JOURS_TRAITEES = 365; // les factures traitées restent consultables (archives) bien après les 90 jours
const NOM_CACHE = 'FACTURES_CACHE';
const FICHIER_INDEX_CACHE = 'factures-cache.json';
const ID_VALIDE = /^[A-Za-z0-9_-]{10,80}$/;
// Mode invité : une session de 6 h ouverte par un code à 6 chiffres envoyé au responsable.
const DUREE_INVITE_MS = 6 * 3600e3;
const DUREE_CODE_MS = 15 * 60e3;
const ESSAIS_CODE = 5;
const DEMANDES_PAR_HEURE = 5;
const ACTIONS_INVITE = new Set(['ping', 'exports', 'fichier']); // l'invité fait des étiquettes : il ne reçoit que les produits et leurs prix
const DOCS_INVITE = new Set();
// Inventaire (version 7) : un code du jour, affiché chez le gérant, ouvre une session jusqu'à minuit pour compter.
const DUREE_CODE_INV_MS = 30 * 60e3;
const ECHECS_INV_MAX = 15;                // codes faux acceptés par quart d'heure, tous téléphones confondus
const ACTIONS_INVENTAIRE = new Set(['ping', 'invEtat', 'invProduits', 'invEnvoyer', 'invLire']);
// Ventes NF525 (version 8) : lecture seule de DONNEES_ANALYSE, résumé par jour et par produit dans APPLI V2.
const NOMS_ANALYSE = ['SAUVEGARDES STOREPOS', 'NF525', 'DONNEES_ANALYSE'];
const MOIS_LIGNES = /^LIGNES_TICKETS_(\d{6})\.txt$/;
const EXTENSIONS_FACTURE = /\.(pdf|jpe?g|png|heic)$/i;
const EXTENSIONS_EXPORT = /\.(xlsx|csv|txt)$/i;
// Partage entre les téléphones du magasin (version 12) : une liste fermée de collections, fusionnées élément par élément.
const COLLECTIONS = ['modifs', 'entrees', 'imports-faits', 'planche', 'etiq-noms', 'etiq-force', 'etiq-historique', 'etiq-imprime',
  'etiq-changements', 'etiq-ignores', 'noms-vus', 'dluo', 'ruptures', 'reglages', 'personnes', 'messages', 'lus'];
const JOURS_MARQUES = 60;     // une suppression (marque) est gardée 60 jours, puis oubliée
const JOURS_MESSAGES = 90;    // messages, lectures et photos gardés 90 jours
const ID_ELEMENT = /^[^\u0000-\u001f]{1,120}$/; // identifiant d'un élément : code-barres, nom de facture, identifiant de message…
const ID_RESERVE = new Set(['__proto__', 'constructor', 'prototype']);
const ID_APPAREIL = /^[a-z0-9-]{8,40}$/;
const ID_PHOTO = /^[a-z0-9-]{8,40}$/;
const TAILLE_ELEMENT = 20000; // un élément (un message, un prix…) : 20 000 caractères au plus
const TAILLE_PHOTO = 450000;  // photo réduite à 800 px en JPEG : environ 100 à 200 ko en base64
const TAILLE_AUDIO = 2600000; // vocal de 2 minutes : environ 800 ko en base64 à 40 kb/s ; limite = 2 minutes à 128 kb/s
const DUREE_AUDIO = 125;      // secondes (2 minutes, et un peu de marge pour l'arrêt de l'enregistrement)
const TYPES_AUDIO = new Set(['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/aac']);
const NOM_MEDIA = /^(photo|audio)-[a-z0-9-]{8,40}$/;
const DELAI_VIDER_MS = 6000;  // « Annuler » pendant 6 secondes : avant cela, la photo ou le vocal d'un message supprimé reste

// Notifications (version 14) : le relais Cloudflare « pilot-notif » (notif-worker/worker.js), seul service extérieur appelé par ce script.
const FICHIER_NOTIF = 'notif-abonnements.json';
const NOTIF_MAX = 30;                // téléphones abonnés, au plus
const NOTIF_CLE_MIN = 24;
const NOTIF_TEXTE = 60;              // début du message montré dans la notification
const NOTIF_GROUPE_MS = 10000;       // messages envoyés à la suite : une seule sonnerie, la notification est mise à jour
const NOTIF_AGE_MAX_MS = 24 * 3600e3; // un message resté hors ligne plus d'un jour arrive sans sonner
const NOTIF_PAUSE_MS = 60000;        // relais en panne : on ne l'attend pas à chaque message
const SERVICES_PUSH = /^https:\/\/(([\w-]+\.)*push\.apple\.com|fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)\/[\x21-\x7e]{1,900}$/;
const ID_PERSONNE = /^[A-Za-z0-9_-]{1,60}$/;

const props = () => PropertiesService.getScriptProperties();

// ---------------------------------------------------------------- entrée Web

function doPost(e) {
  let req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return repondre({ ok: false }); }
  try {
    // Deux seules actions sans clé : demander un code invité, et l'échanger contre une session de 6 h.
    if (req.action === 'inviteDemande') return repondre(inviteDemande(req.nom));
    if (req.action === 'inviteValider') return repondre(inviteValider(req.demande, req.code));
    if (req.action === 'invEntrer') return repondre(invEntrer(req.code, req.prenom));
  } catch (x) { return repondre({ ok: false, erreur: 'réessaie dans un instant' }); }
  let invite = null, inventoriste = null;
  if (req.jetonInv) {
    inventoriste = sessionInventaire(req.jetonInv);
    if (!inventoriste) return repondre({ ok: false, inventaire: 'fini' });
    if (!ACTIONS_INVENTAIRE.has(req.action)) return repondre({ ok: false });
  } else if (req.jeton) {
    invite = sessionInvite(req.jeton);
    if (!invite) return repondre({ ok: false, invite: 'fini' }); // session finie ou coupée : l'appli invitée s'efface
    if (!ACTIONS_INVITE.has(req.action)) return repondre({ ok: false });
    if ((req.action === 'lire' || req.action === 'ecrire') && !DOCS_INVITE.has(req.doc)) return repondre({ ok: false });
  } else if (!cleValide(req.cle)) return repondre({ ok: false });
  let appareil = null;
  if (!invite && !inventoriste && req.idAppareil) {
    appareil = appareilVu(req.idAppareil, req.nomAppareil);
    if (appareil && appareil.coupe) return repondre({ ok: false, coupe: true }); // appareil coupé dans Réglages : refusé même avec la clé
  }
  try {
    switch (req.action) {
      case 'ping': return repondre(inventoriste ? { ok: true, version: VERSION, inventaire: true, fin: inventoriste.fin } : invite ? { ok: true, version: VERSION, invite: true, fin: invite.fin } : { ok: true, version: VERSION });
      case 'invOuvrir': return repondre(invOuvrir(req.inv, req.produits));
      case 'invZones': return repondre(invZones(req.zones));
      case 'invCode': return repondre(invCode());
      case 'invFermer': return repondre(invFermer());
      case 'invEtat': return repondre({ ok: true, inv: lireJson('inventaire.json', null) });
      case 'invProduits': return repondre({ ok: true, produits: lireJson('inventaire-produits.json', []) });
      case 'invEnvoyer': return repondre(invEnvoyer(req.appareil, req.lignes, inventoriste ? inventoriste.prenom : 'Gérant', !inventoriste));
      case 'invLire': return repondre(invLire(req.depuis));
      case 'inviteArreter': return repondre(arreterInvites());
      case 'aTraiter': return repondre({ ok: true, ...lireATraiter() });
      case 'rafraichir': return repondre({ ok: true, ...rafraichir() });
      case 'traiter': return repondre({ ok: true, ...marquer(req.id, req.etat, req.par) });
      case 'exports': return repondre({ ok: true, fichiers: listerExports() });
      case 'fichier': return repondre({ ok: true, ...lireExport(req.id) });
      case 'factures': return repondre({ ok: true, factures: listerFactures(req.mot, req.max, req.jours) });
      case 'facture': return repondre({ ok: true, ...lireFacture(req.id) });
      case 'cacheLire': return repondre({ ok: true, cache: lireCacheFactures(req.ids) });
      case 'cacheEcrire': return repondre(ecrireCacheFacture(req.id, req.fournisseur, req.montant, req.nb));
      case 'ventes': return repondre(ventes(req.periodes));
      case 'ventesJours': return repondre(ventesJours(req.du, req.au, req.e));
      case 'ventesSemaines': return repondre(ventesSemaines(req.e, req.semaines));
      case 'heures': return repondre(heures(req.du, req.au));
      case 'heuresProduits': return repondre(heuresProduits(req.e, req.mois));
      case 'statsMois': return repondre(statsMois(req.mois, req.paires));
      case 'indexProduits': return repondre(indexProduits());
      case 'ramadanJours': return repondre(ramadanJours(req.annees));
      case 'partage': return repondre(partage(req.versions, req.envoi, appareil));
      case 'photoEcrire': return repondre(photoEcrire(req.id, req.jpeg));
      case 'photoLire': return repondre(photoLire(req.id));
      case 'audioEcrire': return repondre(audioEcrire(req.id, req.audio, req.mime, req.duree));
      case 'audioLire': return repondre(audioLire(req.id));
      case 'mediaVider': return repondre({ ok: true, vides: viderMedias(15000) });
      case 'appareils': return repondre({ ok: true, appareils: avecNotif(listeAppareils()), moi: appareil ? appareil.id : '' });
      case 'notifEtat': return repondre(notifEtat(appareil));
      case 'notifAbonner': return repondre(notifAbonner(appareil, req.abonnement, req.personne, req.texte));
      case 'notifDesabonner': return repondre(notifDesabonner(appareil));
      case 'notifTester': return repondre(notifTester(appareil));
      case 'appareilCouper': return repondre(appareilCouper(req.id, req.coupe, appareil));
      case 'lire': return repondre({ ok: true, ...lireDoc(req.doc) });
      case 'ecrire': return repondre(ecrireDoc(req.doc, req.valeur, req.version));
      default: return repondre({ ok: false, erreur: 'action inconnue' });
    }
  } catch (x) {
    return repondre({ ok: false, erreur: String(x && x.message || x).slice(0, 200) });
  }
}

function doGet() { return repondre({ ok: false }); }

function repondre(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------- secret partagé

function egalTempsConstant(a, b) {
  a = String(a || ''); b = String(b || '');
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function cleValide(cle) {
  const p = props();
  const actuelle = p.getProperty('CLE_APPLI');
  if (!actuelle || !cle) return false;
  let ok = egalTempsConstant(cle, actuelle);
  const prec = p.getProperty('CLE_PRECEDENTE'), jusqu = Number(p.getProperty('CLE_PRECEDENTE_JUSQU') || 0);
  if (prec && Date.now() < jusqu) ok = egalTempsConstant(cle, prec) || ok;
  return ok;
}

function rotationCle() {
  const p = props();
  const nouvelle = p.getProperty('CLE_NOUVELLE');
  if (!nouvelle || nouvelle.length < 24) throw new Error('Écris d\'abord une nouvelle clé de 24 caractères ou plus dans la propriété CLE_NOUVELLE.');
  p.setProperty('CLE_PRECEDENTE', p.getProperty('CLE_APPLI') || '');
  p.setProperty('CLE_PRECEDENTE_JUSQU', String(Date.now() + JOURS_CLE_PRECEDENTE * 864e5));
  p.setProperty('CLE_APPLI', nouvelle);
  p.deleteProperty('CLE_NOUVELLE');
  console.log('Clé changée. L\'ancienne reste acceptée ' + JOURS_CLE_PRECEDENTE + ' jours.');
}

function purgerClePrecedente() {
  const p = props();
  const jusqu = Number(p.getProperty('CLE_PRECEDENTE_JUSQU') || 0);
  if (jusqu && Date.now() >= jusqu) { p.deleteProperty('CLE_PRECEDENTE'); p.deleteProperty('CLE_PRECEDENTE_JUSQU'); }
}

// ---------------------------------------------------------------- dossiers (lecture seule sauf APPLI V2)

function dossier(nomPropriete, nom, parent) {
  const id = props().getProperty(nomPropriete);
  if (id) return DriveApp.getFolderById(id);
  const it = parent ? parent.getFoldersByName(nom) : DriveApp.getFoldersByName(nom);
  if (!it.hasNext()) throw new Error('dossier introuvable : ' + nom);
  const f = it.next();
  props().setProperty(nomPropriete, f.getId());
  return f;
}
const dossierFactures = () => dossier('ID_FACTURES', NOM_FACTURES);   // lecture seule
const dossierAppli = () => dossier('ID_APPLI', NOM_APPLI);
const dossierExports = () => dossier('ID_EXPORTS', NOM_EXPORTS, dossierAppli()); // lecture seule

/** Seul dossier où ce script écrit. */
function dossierV2() {
  const id = props().getProperty('ID_V2');
  if (id) return DriveApp.getFolderById(id);
  const parent = dossierAppli();
  const it = parent.getFoldersByName(NOM_V2);
  const f = it.hasNext() ? it.next() : parent.createFolder(NOM_V2);
  props().setProperty('ID_V2', f.getId());
  return f;
}

/** Cache des lectures de factures : APPLI V2/FACTURES_CACHE/{idFacture}.json. Seul endroit, avec APPLI V2, où ce script écrit. */
function dossierCache() {
  const id = props().getProperty('ID_CACHE');
  if (id) return DriveApp.getFolderById(id);
  const parent = dossierV2();
  const it = parent.getFoldersByName(NOM_CACHE);
  const f = it.hasNext() ? it.next() : parent.createFolder(NOM_CACHE);
  props().setProperty('ID_CACHE', f.getId());
  return f;
}

/** Le fichier JSON « nom » de APPLI V2, toujours le même : son id est gardé dans les propriétés.
 *  (S'il en existe deux du même nom, créés par deux appels simultanés, on prend le plus récent et on s'y tient :
 *  avant ce correctif, lectures et écritures pouvaient tomber tantôt sur l'un, tantôt sur l'autre.) */
function fichierJson(nom, creer) {
  const cle = 'ID_JSON_' + nom, id = props().getProperty(cle);
  if (id) { try { return DriveApp.getFileById(id); } catch (x) { props().deleteProperty(cle); } }
  const it = dossierV2().getFilesByName(nom);
  let f = null;
  while (it.hasNext()) { const g = it.next(); if (!f || g.getLastUpdated() > f.getLastUpdated()) f = g; }
  if (!f && creer) f = dossierV2().createFile(nom, creer, 'application/json');
  if (f) props().setProperty(cle, f.getId());
  return f;
}
function lireJson(nom, defaut) {
  const f = fichierJson(nom, null);
  if (!f) return defaut;
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (x) { return defaut; }
}
function ecrireJson(nom, valeur) {
  const texte = JSON.stringify(valeur);
  const f = fichierJson(nom, texte);
  if (f.getBlob().getDataAsString('UTF-8') !== texte) f.setContent(texte);
}

// ---------------------------------------------------------------- factures → À traiter

/** Date d'une facture : la dernière date AAAA-MM-JJ du nom, sinon la date de création. Jamais la date de modification
 *  (les anciennes factures importées en bloc ont une date de modification récente). */
function dateDuNom(nom, creeIso) {
  const m = String(nom).match(/20\d{2}[-_.]\d{2}[-_.]\d{2}/g);
  if (m) return m[m.length - 1].replace(/[_.]/g, '-');
  return String(creeIso || '').slice(0, 10);
}
const limiteJours = jours => new Date(Date.now() - (jours || FENETRE_JOURS) * 864e5).toISOString().slice(0, 10);

/** Parcourt FACTURES ACHAT en lecture seule et ajoute à « À traiter » les factures des 90 derniers jours (date du nom). */
function chercherFactures() {
  const etat = lireJson(FICHIER_A_TRAITER, { derniere: null, elements: [] });
  const connus = new Set(etat.elements.map(x => x.id));
  const debut = new Date().toISOString();
  const limite = limiteJours();
  const seuil = limite + 'T00:00:00'; // premier tri côté Drive ; le vrai filtre est la date du nom, ci-dessous
  let ajoutes = 0;
  const parcourir = (dossierCourant, chemin, profondeur) => {
    const fichiers = dossierCourant.searchFiles('modifiedDate > "' + seuil + '" and trashed = false');
    while (fichiers.hasNext()) {
      const f = fichiers.next();
      if (connus.has(f.getId())) {
        const k = etat.elements.find(y => y.id === f.getId());
        const maj = f.getLastUpdated().toISOString();
        if (k && k.maj !== maj) k.maj = maj; // le PDF a changé : le cache de lecture n'est plus valable (empreinte)
        continue;
      }
      const nom = f.getName();
      if (!EXTENSIONS_FACTURE.test(nom)) continue;
      const cree = f.getDateCreated().toISOString();
      const date = dateDuNom(nom, cree);
      if (date < limite) continue;
      etat.elements.push({
        id: f.getId(), type: 'facture', nom, dossier: chemin, date,
        cree, maj: f.getLastUpdated().toISOString(),
        url: 'https://drive.google.com/file/d/' + f.getId() + '/view', etat: 'nouveau'
      });
      connus.add(f.getId()); ajoutes++;
    }
    if (profondeur >= 4) return;
    const sous = dossierCourant.getFolders();
    while (sous.hasNext()) { const d = sous.next(); parcourir(d, chemin ? chemin + ' › ' + d.getName() : d.getName(), profondeur + 1); }
  };
  parcourir(dossierFactures(), '', 0);
  etat.elements = gardeRecents(etat.elements);
  etat.derniere = debut;
  ecrireJson(FICHIER_A_TRAITER, etat);
  return { ajoutes };
}

/** À traiter : 90 derniers jours (date du nom). Traitées : un an, pour les archives. Sert aussi à vider ce qui a été stocké avant ce filtre. */
function gardeRecents(elements) {
  const limite = limiteJours();
  const limiteTraitees = new Date(Date.now() - JOURS_TRAITEES * 864e5).toISOString();
  return elements.filter(x => {
    x.date = x.date || dateDuNom(x.nom, x.cree);
    if (x.etat === 'traite') return String(x.traiteLe || x.cree) >= limiteTraitees;
    return x.date >= limite;
  });
}

function lireATraiter() {
  const etat = lireJson(FICHIER_A_TRAITER, { derniere: null, elements: [] });
  etat.elements = gardeRecents(etat.elements); // le filtre se fait ici : 90 jours, jamais le Drive entier
  etat.elements.sort((a, b) => (a.etat === b.etat ? 0 : a.etat === 'nouveau' ? -1 : 1) || b.date.localeCompare(a.date));
  return etat;
}

/** « Rafraîchir maintenant » : même passage que le déclencheur, protégé par un verrou. */
function rafraichir() {
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(20000)) return { ...lireATraiter(), occupe: true };
  try { const r = chercherFactures(); return { ...lireATraiter(), ajoutes: r.ajoutes }; }
  finally { verrou.releaseLock(); }
}

function marquer(id, etatVoulu, par) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    const etat = lireJson(FICHIER_A_TRAITER, { derniere: null, elements: [] });
    const x = etat.elements.find(y => y.id === id);
    if (x) {
      x.etat = etatVoulu === 'traite' ? 'traite' : 'nouveau';
      x.traiteLe = x.etat === 'traite' ? new Date().toISOString() : null;
      x.traitePar = x.etat === 'traite' ? String(par || '').slice(0, 40) : null;
      ecrireJson(FICHIER_A_TRAITER, etat);
    }
    return lireATraiter();
  } finally { verrou.releaseLock(); }
}

// ---------------------------------------------------------------- lecture d'une facture (lecture seule)

/** Parcourt FACTURES ACHAT et ses sous-dossiers (getFolders / getFiles uniquement) ; `visiteur` reçoit chaque fichier. */
function parcourirFactures(visiteur) {
  const marche = (d, chemin, prof) => {
    const fi = d.getFiles();
    while (fi.hasNext()) { if (visiteur(fi.next(), chemin) === false) return false; }
    if (prof >= 4) return true;
    const sous = d.getFolders();
    while (sous.hasNext()) { const s = sous.next(); if (marche(s, chemin ? chemin + ' › ' + s.getName() : s.getName(), prof + 1) === false) return false; }
    return true;
  };
  marche(dossierFactures(), '', 0);
}

/** Date d'une facture, comme dans la V1 : la dernière date AAAA-MM-JJ du nom, sinon la date de création. */
function dateFacture(f, nom) { return dateDuNom(nom, f.getDateCreated().toISOString()); }

/** Les factures des `jours` derniers jours (90 par défaut), les plus récentes d'abord, filtrées par un mot du nom ou du dossier.
 *  Le tri et le filtre se font ici : le Drive entier ne transite jamais vers l'appli. */
function listerFactures(mot, max, jours) {
  const m = String(mot || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const limite = new Date(Date.now() - (Number(jours) || 90) * 864e5).toISOString().slice(0, 10);
  const out = [];
  parcourirFactures((f, chemin) => {
    const nom = f.getName();
    if (!EXTENSIONS_FACTURE.test(nom)) return true;
    const date = dateFacture(f, nom);
    if (date < limite) return true;
    if (m && (nom + chemin).toUpperCase().replace(/[^A-Z0-9]/g, '').indexOf(m) < 0) return true;
    out.push({ id: f.getId(), nom, dossier: chemin, date });
    return true;
  });
  out.sort((a, b) => b.date.localeCompare(a.date) || b.nom.localeCompare(a.nom));
  return out.slice(0, Math.min(Number(max) || 150, 300));
}

// ---------------------------------------------------------------- cache de lecture des factures (écrit dans APPLI V2 seulement)

/** Lectures déjà faites pour ces factures. Valables seulement si l'empreinte (date de modification du PDF) n'a pas changé. */
function lireCacheFactures(ids) {
  const voulus = new Set((Array.isArray(ids) ? ids : []).filter(i => ID_VALIDE.test(String(i))).slice(0, 200));
  if (!voulus.size) return {};
  const maj = {};
  lireJson(FICHIER_A_TRAITER, { elements: [] }).elements.forEach(x => { if (voulus.has(x.id)) maj[x.id] = x.maj; });
  // Lecture rapide : l'index factures-cache.json (une seule lecture) ; les fichiers FACTURES_CACHE/{id}.json restent la trace par facture.
  const index = lireJson(FICHIER_INDEX_CACHE, {}), out = {};
  for (const id of voulus) { const v = index[id]; if (v && id in maj && v.empreinte === maj[id]) out[id] = { fournisseur: v.fournisseur, montant: v.montant, nb: v.nb }; }
  return out;
}

/** Garde la lecture faite par l'appli (le script ne sait pas lire un PDF sans écrire dans le Drive : c'est l'appli qui lit, comme la V1). */
function ecrireCacheFacture(id, fournisseur, montant, nb) {
  if (!ID_VALIDE.test(String(id))) return { ok: false, erreur: 'identifiant invalide' };
  const el = lireJson(FICHIER_A_TRAITER, { elements: [] }).elements.find(x => x.id === id);
  if (!el) return { ok: true, ignore: true }; // pas une facture de « À traiter » : rien à garder
  const m = Number(montant), n = Number(nb);
  const valeur = {
    empreinte: el.maj,
    fournisseur: String(fournisseur || '').slice(0, 60),
    montant: isFinite(m) ? Math.round(m * 100) / 100 : null,
    nb: isFinite(n) ? Math.round(n) : null,
    ecrit: new Date().toISOString()
  };
  const verrou = LockService.getScriptLock();
  if (verrou.tryLock(10000)) { try { const index = lireJson(FICHIER_INDEX_CACHE, {}); index[id] = valeur; ecrireJson(FICHIER_INDEX_CACHE, index); } finally { verrou.releaseLock(); } }
  const dossierC = dossierCache(), texte = JSON.stringify(valeur);
  const it = dossierC.getFilesByName(id + '.json');
  if (it.hasNext()) it.next().setContent(texte); else dossierC.createFile(id + '.json', texte, 'application/json');
  return { ok: true };
}

/** Contenu d'une facture de FACTURES ACHAT (lecture seule : getBlob). Un identifiant hors de ce dossier est refusé. */
function lireFacture(id) {
  // Accès direct par l'identifiant (lecture seule), puis contrôle que le fichier est bien rangé sous FACTURES ACHAT.
  // Avant : parcours de tout le dossier à chaque ouverture (30 secondes et plus).
  if (!ID_VALIDE.test(String(id || ''))) throw new Error('facture non autorisée');
  let f = null;
  try { f = DriveApp.getFileById(id); } catch (x) { throw new Error('facture non autorisée'); }
  if (!dansFactures(f)) throw new Error('facture non autorisée');
  if (f.getSize() > 20 * 1024 * 1024) throw new Error('fichier trop gros');
  return { nom: f.getName(), type: f.getMimeType(), base64: Utilities.base64Encode(f.getBlob().getBytes()) };
}
/** Le fichier est-il sous FACTURES ACHAT (6 niveaux au plus) ? getParents est une lecture. */
function dansFactures(f) {
  const racine = dossierFactures().getId();
  let niveau = [f];
  for (let i = 0; i < 6 && niveau.length; i++) {
    const suivant = [];
    for (const x of niveau) { const it = x.getParents(); while (it.hasNext()) { const d = it.next(); if (d.getId() === racine) return true; suivant.push(d); } }
    niveau = suivant;
  }
  return false;
}

// ---------------------------------------------------------------- exports StorePOS (lecture seule)

function listerExports() {
  const out = [];
  const it = dossierExports().getFiles(); // fichiers directs seulement : ANCIENS est ignoré
  while (it.hasNext()) {
    const f = it.next();
    if (!EXTENSIONS_EXPORT.test(f.getName())) continue;
    out.push({ id: f.getId(), nom: f.getName(), maj: f.getLastUpdated().toISOString(), taille: f.getSize() });
  }
  out.sort((a, b) => b.maj.localeCompare(a.maj));
  return out;
}

/** Ne renvoie que des fichiers posés directement dans EXPORTS STOREPOS. */
function lireExport(id) {
  if (!listerExports().some(x => x.id === id)) throw new Error('fichier non autorisé');
  const f = DriveApp.getFileById(id);
  return { nom: f.getName(), maj: f.getLastUpdated().toISOString(), base64: Utilities.base64Encode(f.getBlob().getBytes()) };
}

// ---------------------------------------------------------------- documents partagés entre appareils

function nomDoc(doc) {
  if (!/^[a-z0-9-]{1,40}$/.test(String(doc || ''))) throw new Error('document non autorisé');
  return 'doc-' + doc + '.json';
}
function lireDoc(doc) {
  const d = lireJson(nomDoc(doc), { version: 0, valeur: null, maj: null });
  return { version: d.version, valeur: d.valeur, maj: d.maj };
}
/** Écriture avec contrôle de version : si un autre appareil a écrit entre-temps, on refuse et l'appli fusionne. */
function ecrireDoc(doc, valeur, version) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    const nom = nomDoc(doc);
    const d = lireJson(nom, { version: 0, valeur: null, maj: null });
    if (Number(version) !== d.version) return { ok: false, conflit: true, version: d.version, valeur: d.valeur };
    const nouveau = { version: d.version + 1, valeur, maj: new Date().toISOString() };
    ecrireJson(nom, nouveau);
    return { ok: true, version: nouveau.version };
  } finally { verrou.releaseLock(); }
}

// ---------------------------------------------------------------- appareils et partage entre téléphones (version 12)

/** Registre des appareils dans les propriétés du script (comme les sessions invitées) : pas d'écriture Drive à chaque appel.
 *  { id: { nom, premier, vu, coupe } }. La date « vu » n'est réécrite qu'une fois par minute. */
function appareilVu(id, nom) {
  id = String(id || '');
  if (!ID_APPAREIL.test(id)) return null;
  const propre = String(nom || '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 30);
  const A = lireProp('APPAREILS', {}), a = A[id], m = Date.now();
  if (a && a.coupe) return { id, ...a };
  if (a && m - Date.parse(a.vu) < 60e3 && (!propre || propre === a.nom)) return { id, ...a };
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(3000)) return a ? { id, ...a } : { id, nom: propre };
  try {
    const B = lireProp('APPAREILS', {}), b = B[id] || { nom: propre || 'Appareil', premier: new Date().toISOString() };
    if (propre) b.nom = propre;
    b.vu = new Date().toISOString();
    B[id] = b;
    const ids = Object.keys(B);
    if (ids.length > 30) { ids.sort((x, y) => String(B[x].vu).localeCompare(String(B[y].vu))); for (const k of ids.slice(0, ids.length - 30)) if (!B[k].coupe) delete B[k]; }
    ecrireProp('APPAREILS', B);
    return { id, ...b };
  } finally { verrou.releaseLock(); }
}
function listeAppareils() {
  const A = lireProp('APPAREILS', {});
  return Object.keys(A).map(id => ({ id, nom: A[id].nom, premier: A[id].premier, vu: A[id].vu, coupe: !!A[id].coupe })).sort((a, b) => String(b.vu).localeCompare(String(a.vu)));
}
/** Couper (ou rétablir) un appareil : le script refuse ensuite son identifiant, même avec la clé. On ne coupe pas le téléphone qu'on tient. */
function appareilCouper(id, coupe, moi) {
  id = String(id || '');
  if (!ID_APPAREIL.test(id)) return { ok: false, erreur: 'appareil inconnu' };
  if (moi && moi.id === id && coupe) return { ok: false, erreur: 'tu ne peux pas couper le téléphone que tu tiens' };
  const verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    const A = lireProp('APPAREILS', {});
    if (!A[id]) return { ok: false, erreur: 'appareil inconnu' };
    if (coupe) { A[id].coupe = new Date().toISOString(); } else delete A[id].coupe;
    ecrireProp('APPAREILS', A);
    if (coupe) { try { retirerAbonnements((x, k) => k === id); } catch (x) { console.error('notifications : abonnement du téléphone coupé pas encore retiré'); } } // il est de toute façon écarté à l'envoi
    return { ok: true, appareils: avecNotif(listeAppareils()) };
  } finally { verrou.releaseLock(); }
}

const nomPartage = nom => 'partage-' + nom + '.json';
/** Un élément envoyé par un téléphone : t (date en ms, celle du téléphone), par (prénom), app (appareil), v (valeur) ou sup (supprimé). */
function elementPropre(e) {
  if (!e || typeof e !== 'object' || !(Number(e.t) > 0)) return null;
  const x = { t: Math.round(Number(e.t)), par: String(e.par || '').slice(0, 30), app: String(e.app || '').slice(0, 40) };
  if (e.sup) { x.sup = 1; for (const k of ['photo', 'audio']) if (ID_PHOTO.test(String(e[k] || ''))) x[k] = String(e[k]); }
  else { const texte = JSON.stringify(e.v === undefined ? null : e.v); if (texte.length > TAILLE_ELEMENT) return null; x.v = JSON.parse(texte); }
  return x;
}
const plusRecent = (a, b) => !b || a.t > b.t || (a.t === b.t && String(a.app) > String(b.app));
/** Message « supprimé pour tout le monde » (v.efface) : la suppression gagne toujours, même contre un téléphone resté hors ligne qui
 *  coche « Fait » plus tard. Seul « Annuler » la défait (v.retabli = date de cette suppression). */
function fusionMessage(x, avant) {
  if (!avant || !avant.v || x.sup || !x.v) return x;
  if (avant.v.efface && !x.v.efface && x.v.retabli !== avant.v.efface.t) return plusRecent(x, avant) ? { t: x.t + 1, par: avant.par, app: avant.app, v: avant.v } : x;
  if (x.v.efface && !avant.v.efface && avant.v.retabli !== x.v.efface.t && avant.t >= x.t) x.t = avant.t + 1;
  return x;
}
/** Fusion élément par élément : la modification la plus récente gagne ; une suppression est une marque datée, pas un effacement.
 *  Chaque élément gardé porte n = la version du fichier où il a été écrit : un téléphone ne reçoit que ce qui a changé depuis sa version. */
function partage(versions, envoi, appareil) {
  versions = versions && typeof versions === 'object' ? versions : {};
  const charges = {};
  const fichierPartage = nom => charges[nom] || (charges[nom] = lireJson(nomPartage(nom), { version: 0, el: {} }));
  const aEcrire = envoi && typeof envoi === 'object' ? Object.keys(envoi).filter(n => COLLECTIONS.indexOf(n) >= 0) : [];
  let V = lireProp('PARTAGE_V', {});
  const neufs = []; // messages jamais vus : ceux qui feront sonner les autres téléphones
  if (aEcrire.length) {
    const verrou = LockService.getScriptLock();
    verrou.waitLock(30000);
    try {
      V = lireProp('PARTAGE_V', {});
      for (const nom of aEcrire) {
        const d = lireJson(nomPartage(nom), { version: 0, el: {} }); charges[nom] = d;
        let change = false;
        const lot = envoi[nom] || {};
        for (const id of Object.keys(lot).slice(0, 5000)) {
          if (!ID_ELEMENT.test(id) || ID_RESERVE.has(id)) continue;
          let x = elementPropre(lot[id]); if (!x) continue;
          if (nom === 'messages') x = fusionMessage(x, d.el[id]);
          if (!plusRecent(x, d.el[id])) continue;
          if (nom === 'messages' && !d.el[id] && x.v && !x.v.efface) neufs.push({ id, v: x.v, app: x.app });
          if (!change) { d.version++; change = true; }
          x.n = d.version; d.el[id] = x;
        }
        if (change) { ecrireJson(nomPartage(nom), d); V[nom] = d.version; }
      }
      ecrireProp('PARTAGE_V', V);
    } finally { verrou.releaseLock(); }
  }
  const out = {};
  for (const nom of COLLECTIONS) {
    const vs = Number(V[nom] || 0), vc = Number(versions[nom] || 0);
    if (vs === vc) continue;
    const d = fichierPartage(nom), depuis = vc > d.version ? 0 : vc; // version du téléphone plus haute (fichier refait) : on renvoie tout
    const el = {};
    for (const id of Object.keys(d.el)) if (d.el[id].n > depuis) el[id] = d.el[id];
    out[nom] = { version: d.version, tout: depuis === 0, el };
  }
  // après le verrou et une fois les messages rangés : un relais en panne n'empêche jamais un message de partir
  if (neufs.length) { try { notifierMessages(neufs, appareil, fichierPartage); } catch (x) { console.error('notifications : ' + (x && x.name || 'erreur')); } }
  return { ok: true, version: VERSION, changements: out, appareil: appareil ? appareil.id : '' };
}
/** Déclencheur : oublie les marques de plus de 60 jours, les messages et lectures de plus de 90 jours, et vide leurs photos et vocaux.
 *  Les fichiers sont vidés d'abord, sans verrou et dans un temps compté ; un message dont la photo ou le vocal n'a pas encore pu être
 *  vidé est gardé jusqu'au passage suivant : aucun fichier plein n'est oublié dans le dossier. */
function purgerPartage() {
  viderMedias(60000);
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(5000)) return;
  try {
    const V = lireProp('PARTAGE_V', {}), m = Date.now();
    for (const nom of COLLECTIONS) {
      if (!V[nom]) continue;
      const d = lireJson(nomPartage(nom), null); if (!d) continue;
      let change = false;
      for (const id of Object.keys(d.el)) {
        const x = d.el[id];
        if (elementVieux(nom, x, m) && !(nom === 'messages' && mediasDe(x).length)) { delete d.el[id]; change = true; }
      }
      if (change) ecrireJson(nomPartage(nom), d); // la version ne bouge pas : les téléphones font le même ménage de leur côté
    }
  } finally { verrou.releaseLock(); }
}
function elementVieux(nom, x, m) {
  return !!((x.sup && x.t < m - JOURS_MARQUES * 864e5) || ((nom === 'messages' || nom === 'lus') && x.t < m - JOURS_MESSAGES * 864e5));
}
/** Les fichiers (photo-<id>, audio-<id>) qu'un élément de la collection « messages » porte encore. */
function mediasDe(x) {
  const v = x.v || {}, l = [];
  for (const k of ['photo', 'audio']) for (const id of [x[k], v[k]]) if (id) l.push(k + '-' + id);
  if (Array.isArray(v.vider)) for (const n of v.vider) l.push(String(n));
  return l.filter(n => NOM_MEDIA.test(n));
}
/** Vide (setContent) les photos et vocaux des messages supprimés ou trop vieux. Appelé par l'appli 7 secondes après une suppression, et par
 *  le déclencheur. Le choix est fait ici, d'après les messages : l'appli ne peut pas demander de vider un fichier précis. */
function viderMedias(budgetMs) {
  const debut = Date.now(), d = lireJson(nomPartage('messages'), null); if (!d) return 0;
  const aVider = x => mediasDe(x).length && (x.sup || (x.v && x.v.efface && x.t < debut - DELAI_VIDER_MS) || elementVieux('messages', x, debut));
  const faits = new Set();
  for (const id of Object.keys(d.el)) {
    if (!aVider(d.el[id])) continue;
    for (const nom of mediasDe(d.el[id])) {
      if (Date.now() - debut > budgetMs) break;
      try { const f = fichierMedia(nom); if (f) f.setContent('{"efface":true}'); faits.add(nom); } catch (x) { console.error('média : ' + x.message); } // retenté au prochain passage
    }
  }
  if (!faits.size) return 0;
  const verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try { // les messages ont pu changer pendant ce temps : on relit, et on ne retire que les fichiers vraiment vidés
    const e = lireJson(nomPartage('messages'), null); if (!e) return faits.size;
    let change = false;
    for (const id of Object.keys(e.el)) {
      const x = e.el[id]; if (!aVider(x)) continue;
      for (const k of ['photo', 'audio']) { if (x[k] && faits.has(k + '-' + x[k])) { delete x[k]; change = true; } if (x.v && x.v[k] && faits.has(k + '-' + x.v[k])) { delete x.v[k]; change = true; } }
      if (x.v && Array.isArray(x.v.vider)) { const reste = x.v.vider.filter(n => !faits.has(n) && NOM_MEDIA.test(String(n))); if (reste.length !== x.v.vider.length) { if (reste.length) x.v.vider = reste; else delete x.v.vider; change = true; } }
    }
    if (change) ecrireJson(nomPartage('messages'), e); // la version ne bouge pas
  } finally { verrou.releaseLock(); }
  return faits.size;
}
function fichierMedia(nom) { const it = dossierV2().getFilesByName(nom + '.json'); return it.hasNext() ? it.next() : null; }
/** Range une photo ou un vocal : un fichier JSON dans APPLI V2, jamais ailleurs (le verrou évite deux fichiers du même nom). */
function ecrireMedia(nom, contenu) {
  const texte = JSON.stringify(contenu), verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    const f = fichierMedia(nom);
    if (f) f.setContent(texte); else dossierV2().createFile(nom + '.json', texte, 'application/json');
    return { ok: true };
  } finally { verrou.releaseLock(); }
}
function lireMedia(nom) { const f = fichierMedia(nom); if (!f) return null; try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (x) { return {}; } }
/** Photo d'un message : JPEG en base64, déjà réduit par le téléphone. */
function photoEcrire(id, jpeg) {
  id = String(id || ''); jpeg = String(jpeg || '');
  if (!ID_PHOTO.test(id) || jpeg.length > TAILLE_PHOTO || !/^\/9j\/[A-Za-z0-9+/=]+$/.test(jpeg)) return { ok: false, erreur: 'photo refusée' };
  return ecrireMedia('photo-' + id, { id, jpeg, t: new Date().toISOString() });
}
function photoLire(id) {
  id = String(id || ''); if (!ID_PHOTO.test(id)) return { ok: false };
  const d = lireMedia('photo-' + id); if (!d) return { ok: false, erreur: 'photo introuvable' };
  return d.jpeg ? { ok: true, jpeg: d.jpeg } : d.efface ? { ok: false, erreur: 'photo effacée' } : { ok: false };
}
/** Message vocal (version 13) : 2 minutes au plus, taille et type contrôlés ici aussi. */
function audioEcrire(id, audio, mime, duree) {
  id = String(id || ''); audio = String(audio || ''); mime = String(mime || '').split(';')[0]; duree = Number(duree);
  if (!ID_PHOTO.test(id) || !TYPES_AUDIO.has(mime) || !audio || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) return { ok: false, erreur: 'vocal refusé' };
  if (!(duree > 0) || duree > DUREE_AUDIO || audio.length > TAILLE_AUDIO) return { ok: false, erreur: 'vocal refusé : trop long (2 minutes au plus)' };
  return ecrireMedia('audio-' + id, { id, mime, duree, audio, t: new Date().toISOString() });
}
function audioLire(id) {
  id = String(id || ''); if (!ID_PHOTO.test(id)) return { ok: false };
  const d = lireMedia('audio-' + id); if (!d) return { ok: false, erreur: 'vocal introuvable' };
  return d.audio ? { ok: true, audio: d.audio, mime: d.mime, duree: d.duree } : d.efface ? { ok: false, erreur: 'vocal effacé' } : { ok: false };
}

// ---------------------------------------------------------------- notifications (version 14)

/** { el: { appareil: { personne, endpoint, p256dh, auth, texte, t } } } : un abonnement par téléphone. */
function lireAbonnements() { const d = lireJson(FICHIER_NOTIF, null); return d && d.el ? d : { el: {} }; }
/** Retire les abonnements choisis par `test`. À appeler sous le verrou. */
function retirerAbonnements(test) {
  const d = lireAbonnements(); let n = 0;
  for (const k of Object.keys(d.el)) if (test(d.el[k], k)) { delete d.el[k]; n++; }
  if (n) ecrireJson(FICHIER_NOTIF, d);
  return n;
}
function avecNotif(appareils) {
  let el = {}; try { el = lireAbonnements().el; } catch (x) { }
  return appareils.map(a => ({ ...a, notif: !!el[a.id] && !a.coupe }));
}
/** Les deux réglages du gérant, ou ce qui manque. L'adresse peut avoir été collée avec « / » ou « /envoyer » à la fin. */
function reglageNotif() {
  const p = props(), m = /^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(?=\/|$)/i.exec(String(p.getProperty('NOTIF_URL') || '').trim()), cle = String(p.getProperty('NOTIF_CLE') || '').trim();
  if (!m) return { manque: 'url' };
  if (!cle) return { manque: 'cle' };
  if (cle.length < NOTIF_CLE_MIN) return { manque: 'courte' };
  return { url: m[0], cle };
}
/** Un appel au relais. Il répond en 5 secondes environ au plus (délai fixé dans le Worker). Jamais de secret ni d'adresse dans le journal. */
function appelRelais(R, corps) {
  try {
    const r = UrlFetchApp.fetch(R.url + '/envoyer', { method: 'post', contentType: 'application/json', headers: { 'X-Pilot-Cle': encodeURIComponent(R.cle) }, payload: JSON.stringify(corps), muteHttpExceptions: true, followRedirects: false });
    let j = null; try { j = JSON.parse(r.getContentText()); } catch (x) { }
    return { code: r.getResponseCode(), j: j || {} };
  } catch (x) { return { code: 0, j: {}, autorisation: /permission|autoris|script\.external_request/i.test(String(x && x.message)) }; }
}
const raisonRelais = r => r.autorisation ? 'autorisation' : r.code === 403 ? 'cle-differente' : r.code === 503 ? 'cle-relais' : 'relais';
function oublierExpires(expires) {
  const S = new Set(Array.isArray(expires) ? expires : []); if (!S.size) return;
  const verrou = LockService.getScriptLock(); if (!verrou.tryLock(3000)) return; // retenté au prochain envoi
  try { retirerAbonnements(x => S.has(x.endpoint)); } finally { verrou.releaseLock(); }
}
const versRelais = (x, plus) => ({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth }, ...plus });

/** Réglages de l'appli : est-ce prêt, sinon ce qui manque ; la clé publique pour s'abonner ; ce téléphone est-il abonné. */
function notifEtat(appareil) {
  const x = appareil ? lireAbonnements().el[appareil.id] : null, out = { ok: true, version: VERSION, configure: false, abonne: !!x, texte: x ? x.texte !== false : true };
  const R = reglageNotif(); if (R.manque) return { ...out, raison: R.manque };
  const r = appelRelais(R, { abonnements: [] }); if (r.code !== 200 || !r.j.ok) return { ...out, raison: raisonRelais(r) };
  let cle = '';
  try { cle = String(JSON.parse(UrlFetchApp.fetch(R.url + '/cle-publique', { muteHttpExceptions: true, followRedirects: false }).getContentText()).cle || ''); } catch (x2) { }
  if (!/^[A-Za-z0-9_-]{87}$/.test(cle)) return { ...out, raison: 'relais' };
  props().deleteProperty('NOTIF_PAUSE');
  return { ...out, configure: true, cle };
}
/** Abonner ce téléphone (ou mettre à jour la personne qui l'utilise, ou le choix « montrer le texte »). */
function notifAbonner(appareil, abo, personne, texte) {
  if (!appareil) return { ok: false, erreur: 'téléphone inconnu' };
  const k = (abo && abo.keys) || {}, sans = t => String(t || '').replace(/=+$/, '');
  const x = { personne: String(personne || ''), endpoint: String((abo && abo.endpoint) || ''), p256dh: sans(k.p256dh), auth: sans(k.auth), texte: texte !== false };
  if (!SERVICES_PUSH.test(x.endpoint) || !/^[A-Za-z0-9_-]{87}$/.test(x.p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(x.auth) || !ID_PERSONNE.test(x.personne)) return { ok: false, erreur: 'abonnement refusé' };
  const verrou = LockService.getScriptLock(); verrou.waitLock(20000);
  try {
    const d = lireAbonnements(), avant = d.el[appareil.id];
    if (avant && ['personne', 'endpoint', 'p256dh', 'auth', 'texte'].every(c => avant[c] === x[c])) return { ok: true };
    for (const i of Object.keys(d.el)) if (i !== appareil.id && d.el[i].endpoint === x.endpoint) delete d.el[i]; // le même téléphone, relié à nouveau : il ne sonne qu'une fois
    d.el[appareil.id] = { ...x, t: new Date().toISOString() };
    const ids = Object.keys(d.el).sort((a, b) => String(d.el[a].t).localeCompare(String(d.el[b].t)));
    for (const i of ids.slice(0, Math.max(0, ids.length - NOTIF_MAX))) delete d.el[i];
    ecrireJson(FICHIER_NOTIF, d);
    return { ok: true };
  } finally { verrou.releaseLock(); }
}
function notifDesabonner(appareil) {
  if (!appareil) return { ok: false, erreur: 'téléphone inconnu' };
  const verrou = LockService.getScriptLock(); verrou.waitLock(20000);
  try { retirerAbonnements((x, k) => k === appareil.id); return { ok: true }; } finally { verrou.releaseLock(); }
}
/** « Envoyer une notification de test » : à ce téléphone seulement. */
function notifTester(appareil) {
  const x = appareil ? lireAbonnements().el[appareil.id] : null; if (!x) return { ok: false, raison: 'pas-abonne' };
  const R = reglageNotif(); if (R.manque) return { ok: false, raison: R.manque };
  const r = appelRelais(R, { abonnements: [versRelais(x, {})], titre: 'PILOT', texte: 'Les notifications marchent sur ce téléphone.', url: '#message=magasin', tag: 'test' });
  if (r.code !== 200 || !r.j.ok) return { ok: false, raison: raisonRelais(r) };
  oublierExpires(r.j.expires);
  return r.j.envoyes ? { ok: true } : { ok: false, raison: (r.j.expires || []).length ? 'expire' : 'service' };
}

/** Ce que dit la notification : le début du message, ou ce qu'il contient. */
function texteNotif(v) {
  const L = Array.from(String(v.texte || '').replace(/\s+/g, ' ').trim()), s = Math.max(0, Math.round(Number(v.duree) || 0));
  const t = L.length ? L.slice(0, NOTIF_TEXTE).join('') + (L.length > NOTIF_TEXTE ? '…' : '')
    : v.audio ? '🎤 Message vocal (' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ')' : v.photo ? '📷 Photo' : v.lib ? Array.from(String(v.lib)).slice(0, NOTIF_TEXTE).join('') : 'Nouveau message';
  return v.tache ? 'Nouvelle tâche : ' + t : t;
}
/** Les messages qui viennent d'arriver font sonner leurs destinataires : fil Magasin = tous les autres téléphones ; message à une personne =
 *  ses téléphones. Jamais le téléphone qui envoie, ni un autre téléphone de la même personne. Une notification par conversation. */
function notifierMessages(neufs, appareil, fichierPartage) {
  const R = reglageNotif(); if (R.manque) return;
  const m = Date.now(), p = props(); if (m < Number(p.getProperty('NOTIF_PAUSE') || 0)) return;
  const groupes = {};
  for (const x of neufs) {
    const v = x.v, t = Date.parse(v.t);
    if (!(t > m - NOTIF_AGE_MAX_MS) || !ID_PERSONNE.test(String(v.de || '')) || !ID_PERSONNE.test(String(v.a || ''))) continue;
    const cle = v.a + '|' + v.de, g = groupes[cle] || (groupes[cle] = { a: String(v.a), de: String(v.de), app: x.app, n: 0, t: 0, v: null });
    g.n++; if (t >= g.t) { g.t = t; g.v = v; }
  }
  if (!Object.keys(groupes).length) return;
  const el = lireAbonnements().el, A = lireProp('APPAREILS', {}); if (!Object.keys(el).length) return;
  const recent = lireProp('NOTIF_RECENT', {}), expires = [];
  for (const k of Object.keys(recent)) if (!(m - recent[k].t < NOTIF_GROUPE_MS)) delete recent[k];
  const M = fichierPartage('messages').el, lus = fichierPartage('lus').el;
  /** Pastille de l'icône : les messages que cette personne n'a pas lus. */
  const nonLus = q => Object.keys(M).filter(id => { const v = M[id].v, l = lus[id + '|' + q]; return v && !v.efface && v.de !== q && (v.a === 'magasin' || v.a === q) && !elementVieux('messages', M[id], m) && !(l && !l.sup); }).length;
  for (const cle of Object.keys(groupes)) {
    const g = groupes[cle], cibles = Object.keys(el).filter(id => id !== g.app && !(appareil && id === appareil.id) && !(A[id] && A[id].coupe) && el[id].personne !== g.de && (g.a === 'magasin' || el[id].personne === g.a));
    if (!cibles.length) continue;
    const avant = recent[cle], n = g.n + (avant ? avant.n : 0), t = texteNotif(g.v), conv = g.a === 'magasin' ? 'magasin' : g.de;
    recent[cle] = { t: m, n };
    const r = appelRelais(R, { abonnements: cibles.map(id => versRelais(el[id], { badge: nonLus(el[id].personne), ...(el[id].texte === false ? { texte: n > 1 ? n + ' nouveaux messages' : 'Nouveau message' } : {}) })),
      titre: String(g.v.deNom || 'PILOT').slice(0, 40), texte: cibles.some(id => el[id].texte !== false) ? (n > 1 ? n + ' messages : ' + t : t) : '', url: '#message=' + conv, tag: 'msg-' + conv, silencieux: !!avant });
    if (r.code !== 200) { // relais en panne ou mal réglé : le message est déjà rangé, on n'insiste pas pendant une minute
      console.error('notifications : relais, réponse ' + r.code); p.setProperty('NOTIF_PAUSE', String(m + NOTIF_PAUSE_MS)); break;
    }
    expires.push(...(r.j.expires || []));
  }
  ecrireProp('NOTIF_RECENT', recent);
  oublierExpires(expires);
}

// ---------------------------------------------------------------- mode invité (aucune écriture dans le Drive : tout est dans les propriétés du script)

/** Empreinte SHA-256 : ni le code ni le jeton ne sont gardés en clair. */
function empreinte(t) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t), Utilities.Charset.UTF_8));
}
function lireProp(nom, defaut) { try { return JSON.parse(props().getProperty(nom) || '') || defaut; } catch (x) { return defaut; } }
function ecrireProp(nom, v) { props().setProperty(nom, JSON.stringify(v)); }
function mailAdmin() { return props().getProperty('MAIL_ADMIN') || Session.getEffectiveUser().getEmail(); }

/** Un invité demande l'accès : un code à 6 chiffres part par e-mail au responsable. Le code n'est jamais renvoyé à l'appli. */
function inviteDemande(nom) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    const maintenant = Date.now();
    const journal = lireProp('INVITE_JOURNAL', []).filter(t => maintenant - t < 3600e3);
    if (journal.length >= DEMANDES_PAR_HEURE) return { ok: false, erreur: 'trop de demandes : réessaie dans une heure' };
    const qui = String(nom || '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 30) || 'Un invité';
    const demandes = lireProp('INVITE_DEMANDES', {});
    for (const k of Object.keys(demandes)) if (demandes[k].exp < maintenant) delete demandes[k];
    const id = Utilities.getUuid().replace(/-/g, '');
    const code = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000).padStart(6, '0');
    demandes[id] = { h: empreinte(id + code), exp: maintenant + DUREE_CODE_MS, essais: 0, nom: qui };
    journal.push(maintenant);
    ecrireProp('INVITE_DEMANDES', demandes); ecrireProp('INVITE_JOURNAL', journal);
    const heure = Utilities.formatDate(new Date(), 'Europe/Paris', 'HH:mm');
    MailApp.sendEmail(mailAdmin(), `Code invité : ${code}`,
      `${qui} demande un accès invité à l'appli (${heure}).\n\nCode : ${code}\n\nDonne-lui ce code seulement si tu le connais. ` +
      `Il est valable 15 minutes et ouvre une session de 6 heures sur son téléphone pour scanner des produits, faire une planche d'étiquettes et l'imprimer. Rien d'autre : ni factures, ni achats, ni réglages.\n\n` +
      `Pour couper tout de suite toutes les sessions invitées : Réglages › Arrêter les sessions invitées.`);
    return { ok: true, demande: id, minutes: DUREE_CODE_MS / 60e3 };
  } finally { verrou.releaseLock(); }
}

/** L'invité tape le code : s'il est bon, il reçoit un jeton valable 6 h. 5 essais au plus par code. */
function inviteValider(id, code) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    const demandes = lireProp('INVITE_DEMANDES', {});
    const d = demandes[String(id || '')];
    if (!d || d.exp < Date.now()) { if (d) { delete demandes[id]; ecrireProp('INVITE_DEMANDES', demandes); } return { ok: false, erreur: 'code expiré : demande un nouveau code' }; }
    d.essais++;
    if (!egalTempsConstant(empreinte(id + String(code || '').replace(/\D/g, '')), d.h)) {
      if (d.essais >= ESSAIS_CODE) { delete demandes[id]; ecrireProp('INVITE_DEMANDES', demandes); return { ok: false, erreur: 'trop d\'essais : demande un nouveau code' }; }
      ecrireProp('INVITE_DEMANDES', demandes);
      return { ok: false, erreur: `code faux (encore ${ESSAIS_CODE - d.essais} essai${ESSAIS_CODE - d.essais > 1 ? 's' : ''})` };
    }
    delete demandes[id]; ecrireProp('INVITE_DEMANDES', demandes);
    const jeton = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    const fin = Date.now() + DUREE_INVITE_MS;
    const sessions = purgerSessions(lireProp('INVITE_SESSIONS', {}));
    sessions[empreinte(jeton)] = { fin, nom: d.nom };
    ecrireProp('INVITE_SESSIONS', sessions);
    return { ok: true, jeton, fin, nom: d.nom };
  } finally { verrou.releaseLock(); }
}

function purgerSessions(s) { const m = Date.now(); for (const k of Object.keys(s)) if (s[k].fin < m) delete s[k]; return s; }
/** Session invitée encore valable pour ce jeton, sinon null. */
function sessionInvite(jeton) {
  if (!/^[a-f0-9]{64}$/.test(String(jeton || ''))) return null;
  const s = lireProp('INVITE_SESSIONS', {})[empreinte(jeton)];
  return s && s.fin > Date.now() ? s : null;
}
/** Réglages › Arrêter les sessions invitées (avec la clé du magasin seulement). */
function arreterInvites() {
  const n = Object.keys(purgerSessions(lireProp('INVITE_SESSIONS', {}))).length;
  props().deleteProperty('INVITE_SESSIONS'); props().deleteProperty('INVITE_DEMANDES');
  return { ok: true, arretees: n };
}

// ---------------------------------------------------------------- inventaire connecté (version 7)
// Tout s'écrit dans APPLI V2 : inventaire.json (zones), inventaire-produits.json (codes et noms, sans aucun prix),
// et un fichier de comptages par téléphone (inv-<inventaire>-<appareil>.json) : deux téléphones n'écrivent jamais le même fichier.
// Code et jetons : empreintes SHA-256 dans les propriétés du script.

const nettoyerTexte = (t, n) => String(t || '').replace(/[^\p{L}\p{N} '.,()&/+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
function finDeJournee() {
  const j = Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
  const fin = new Date(j + 'T23:59:00+01:00').getTime();
  return fin > Date.now() ? fin : Date.now() + 3600e3;
}
function zonesPropres(zones) {
  const z = (Array.isArray(zones) ? zones : []).slice(0, 200).map(x => ({ id: nettoyerTexte(x.id, 20), nom: nettoyerTexte(x.nom, 40), parent: nettoyerTexte(x.parent || '', 20) })).filter(x => x.id && x.nom);
  return z;
}
/** Le gérant ouvre (ou rouvre) l'inventaire : zones et liste des produits (code-barres et nom seulement). */
function invOuvrir(inv, produits) {
  const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
  try {
    const id = nettoyerTexte(inv && inv.id, 20); if (!/^[A-Za-z0-9-]{4,20}$/.test(id)) return { ok: false, erreur: 'inventaire sans identifiant' };
    const avant = lireJson('inventaire.json', null);
    const doc = { id, nom: nettoyerTexte(inv.nom, 60) || 'Inventaire', debut: avant && avant.id === id ? avant.debut : new Date().toISOString(), zones: zonesPropres(inv.zones), ferme: false, maj: new Date().toISOString() };
    ecrireJson('inventaire.json', doc);
    if (Array.isArray(produits)) ecrireJson('inventaire-produits.json', produits.slice(0, 20000).map(p => [String(p[0]).replace(/\D/g, '').slice(0, 14), nettoyerTexte(p[1], 60)]).filter(p => p[0]));
    if (!avant || avant.id !== id) props().deleteProperty('INV_APPAREILS');
    return { ok: true, inv: doc };
  } finally { verrou.releaseLock(); }
}
function invZones(zones) {
  const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
  try {
    const doc = lireJson('inventaire.json', null); if (!doc) return { ok: false, erreur: 'pas d\'inventaire ouvert' };
    doc.zones = zonesPropres(zones); doc.maj = new Date().toISOString(); ecrireJson('inventaire.json', doc);
    return { ok: true, inv: doc };
  } finally { verrou.releaseLock(); }
}
/** Nouveau code du jour : 6 chiffres, valable 30 minutes pour entrer. Renvoyé au gérant seulement (appel avec la clé). */
function invCode() {
  const doc = lireJson('inventaire.json', null); if (!doc || doc.ferme) return { ok: false, erreur: 'pas d\'inventaire ouvert' };
  const code = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000).padStart(6, '0');
  const exp = Date.now() + DUREE_CODE_INV_MS;
  ecrireProp('INV_CODE', { h: empreinte('inv' + code), exp, inv: doc.id });
  return { ok: true, code, exp };
}
/** Un inventoriste tape le code du jour et son prénom : session jusqu'à minuit. */
function invEntrer(code, prenom) {
  const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
  try {
    const m = Date.now();
    const echecs = lireProp('INV_ECHECS', []).filter(t => m - t < 15 * 60e3);
    if (echecs.length >= ECHECS_INV_MAX) return { ok: false, erreur: 'trop d\'essais : attends un quart d\'heure' };
    const c = lireProp('INV_CODE', null), qui = nettoyerTexte(prenom, 30);
    if (!qui) return { ok: false, erreur: 'écris ton prénom' };
    if (!c || c.exp < m || !egalTempsConstant(empreinte('inv' + String(code || '').replace(/\D/g, '')), c.h)) {
      echecs.push(m); ecrireProp('INV_ECHECS', echecs);
      return { ok: false, erreur: c && c.exp < m ? 'code expiré : demande le nouveau code au gérant' : 'code faux' };
    }
    const jeton = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    const fin = finDeJournee();
    const s = purgerSessions(lireProp('INV_SESSIONS', {}));
    s[empreinte(jeton)] = { fin, prenom: qui, inv: c.inv };
    ecrireProp('INV_SESSIONS', s);
    return { ok: true, jeton, fin, prenom: qui, inv: c.inv };
  } finally { verrou.releaseLock(); }
}
function sessionInventaire(jeton) {
  if (!/^[a-f0-9]{64}$/.test(String(jeton || ''))) return null;
  const s = lireProp('INV_SESSIONS', {})[empreinte(jeton)];
  if (!s || s.fin <= Date.now()) return null;
  const doc = lireJson('inventaire.json', null);
  return doc && !doc.ferme && doc.id === s.inv ? s : null;
}
const DECISIONS = new Set(['garder', 'ok', 'recompter']); // version 9 : décisions du gérant (une ligne de plus, rien n'est écrasé)
const ligneValide = l => l && /^[A-Za-z0-9-]{8,40}$/.test(String(l.id)) && /^\d{4,14}$/.test(String(l.e)) && Number.isInteger(l.q) && l.q >= 0 && l.q <= 99999;
/** Les comptages d'un téléphone : ajoutés à son propre fichier, sans doublon (un paquet renvoyé deux fois ne compte qu'une fois). */
function invEnvoyer(appareil, lignes, qui, gerant) {
  if (!/^[a-z0-9]{8,40}$/.test(String(appareil || ''))) return { ok: false, erreur: 'appareil inconnu' };
  const doc = lireJson('inventaire.json', null); if (!doc || doc.ferme) return { ok: false, erreur: 'inventaire fermé' };
  const nom = 'inv-' + doc.id + '-' + appareil + '.json';
  const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
  try {
    const apps = lireProp('INV_APPAREILS', []); if (apps.indexOf(appareil) < 0) { apps.push(appareil); ecrireProp('INV_APPAREILS', apps.slice(-200)); }
    const f = lireJson(nom, { qui, lignes: [] }), vus = {};
    f.lignes.forEach(l => { vus[l.id] = 1; });
    let n = 0;
    for (const l of (Array.isArray(lignes) ? lignes : []).slice(0, 500)) {
      if (!ligneValide(l) || vus[l.id]) continue;
      f.lignes.push({ id: String(l.id), e: String(l.e), q: l.q, z: nettoyerTexte(l.z, 20), t: String(l.t || new Date().toISOString()).slice(0, 30), qui, rem: l.rem ? String(l.rem).slice(0, 40) : undefined, ann: l.ann ? String(l.ann).slice(0, 40) : undefined, dec: gerant && DECISIONS.has(l.dec) ? l.dec : undefined });
      vus[l.id] = 1; n++;
    }
    f.qui = qui;
    if (n) ecrireJson(nom, f);
    return { ok: true, ajoutees: n, total: f.lignes.length };
  } finally { verrou.releaseLock(); }
}
/** Tous les comptages, téléphone par téléphone ; `depuis` = { appareil: nombre déjà reçu } pour ne renvoyer que la suite. */
function invLire(depuis) {
  const doc = lireJson('inventaire.json', null); if (!doc) return { ok: true, inv: null, appareils: {} };
  const out = {}, d = depuis || {};
  for (const a of lireProp('INV_APPAREILS', [])) {
    const f = lireJson('inv-' + doc.id + '-' + a + '.json', null); if (!f) continue;
    const n = Math.max(0, Number(d[a]) || 0);
    out[a] = { qui: f.qui, total: f.lignes.length, lignes: f.lignes.slice(n) };
  }
  return { ok: true, inv: doc, appareils: out };
}
/** Clôture : plus personne n'entre ni ne compte. Les fichiers restent dans APPLI V2. */
function invFermer() {
  const verrou = LockService.getScriptLock(); verrou.waitLock(30000);
  try {
    const doc = lireJson('inventaire.json', null);
    if (doc) { doc.ferme = true; doc.fin = new Date().toISOString(); ecrireJson('inventaire.json', doc); }
    props().deleteProperty('INV_SESSIONS'); props().deleteProperty('INV_CODE');
    return { ok: true };
  } finally { verrou.releaseLock(); }
}

// ---------------------------------------------------------------- ventes NF525 (version 8)
// DONNEES_ANALYSE est en LECTURE SEULE (comme EXPORTS STOREPOS) : getFoldersByName, getFiles, getName, getId, getLastUpdated, getBlob.
// Le résumé jours-AAAAMM.json (APPLI V2) donne, pour chaque jour du mois, [quantité, CA TTC] par code-barres. La quantité est
// la « quantité mesure » (champ 16 : kg pour les pesées), comme l'export Vente PLU ; les retours (type 2) sont négatifs et s'ajoutent tels quels.

function dossierAnalyse() {
  const id = props().getProperty('ID_ANALYSE');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) { props().deleteProperty('ID_ANALYSE'); } }
  let it = DriveApp.getFoldersByName(NOMS_ANALYSE[0]); if (!it.hasNext()) return null;
  let d = it.next();
  for (const n of NOMS_ANALYSE.slice(1)) { it = d.getFoldersByName(n); if (!it.hasNext()) return null; d = it.next(); }
  props().setProperty('ID_ANALYSE', d.getId());
  return d;
}
function fichiersMois() {
  const d = dossierAnalyse(); if (!d) return [];
  const it = d.getFoldersByName('LIGNES_PAR_MOIS'); if (!it.hasNext()) return [];
  const out = [], f = it.next().getFiles();
  while (f.hasNext()) { const x = f.next(), m = MOIS_LIGNES.exec(x.getName()); if (m) out.push({ mois: m[1], f: x, maj: x.getLastUpdated().toISOString() }); }
  return out.sort((a, b) => a.mois.localeCompare(b.mois));
}
/** Une ligne de ticket → [jour, ean, quantité, CA TTC], ou null. */
function ligneTicket(l) {
  const c = l.split(';'); if (c.length < 23) return null; // avant novembre 2023 : 23 champs (sans le montant de TVA)
  const e = c[3].trim(), j = c[18].slice(0, 8), q = parseFloat(c[15]), ca = parseFloat(c[14]);
  if (!e || !/^\d{8}$/.test(j) || isNaN(q) || isNaN(ca)) return null;
  return [j, e, q, ca];
}
const arrondi = (x, n) => Math.round(x * Math.pow(10, n)) / Math.pow(10, n);
/** Résume les mois nouveaux ou modifiés, dans la limite de `budgetMs`. Renvoie le nombre de mois encore à préparer.
 *  Un seul passage sur les lignes du mois donne deux fichiers : jours-AAAAMM.json (ventes par jour et par code-barres, format
 *  de la version 8) et, depuis la version 9, resume-AAAAMM.json (heures, tickets, panier, paires de produits achetés ensemble). */
const MARQUE_V = '#9';
// Version 11 : les résumés sont refaits une fois pour la taille des paniers ; un résumé « #9 » reste lisible en attendant.
const MARQUE_T = '+11';
function preparerJours(budgetMs, refaire) {
  const t0 = Date.now(), etat = lireProp('VENTES_MOIS', {});
  let reste = 0;
  const annees = lireProp('ANNEES_A_FAIRE', []);
  for (const m of fichiersMois()) {
    if (etat[m.mois] === m.maj + MARQUE_V + MARQUE_T) continue;
    // un mois déjà résumé en version 9 (même fichier de tickets) n'est refait que par le déclencheur, jamais pendant un appel de l'appli
    if (!refaire && etat[m.mois] === m.maj + MARQUE_V) continue;
    if (Date.now() - t0 > budgetMs) { reste++; continue; }
    const r = resumerMois(m.f.getBlob().getDataAsString('windows-1252').split(/\r?\n/));
    ecrireJson('jours-' + m.mois + '.json', { mois: m.mois, maj: m.maj, jours: r.jours });
    ecrireJson('resume-' + m.mois + '.json', { mois: m.mois, maj: m.maj, ...r.resume });
    const memesJours = etat[m.mois] === m.maj + MARQUE_V; // refait seulement pour la taille des paniers : années et index inchangés
    etat[m.mois] = m.maj + MARQUE_V + MARQUE_T; ecrireProp('VENTES_MOIS', etat);
    const an = m.mois.slice(0, 4); if (!memesJours && annees.indexOf(an) < 0) { annees.push(an); ecrireProp('ANNEES_A_FAIRE', annees); }
  }
  return reste;
}
const MAX_PAIRES = 500, MAX_ARTICLES_PAIRES = 40;
/** Les lignes d'un mois → { jours, resume }. Un ticket = n° de ticket + n° de caisse. */
function resumerMois(lignes) {
  const jours = {}, tickets = {}, heuresJ = {}, parJour = {};
  let lignesN = 0, unites = 0, ca = 0;
  for (const l of lignes) {
    const c = l.split(';'); if (c.length < 23) continue;
    const x = ligneTicket(l); if (!x) continue;
    const [j, e, q, v] = x;
    const J = jours[j] || (jours[j] = {}), s = J[e] || (J[e] = [0, 0]);
    s[0] += q; s[1] += v;
    const tk = c[1] + '|' + c[19], h = c[18].slice(8, 10);
    let T = tickets[tk];
    if (!T) { T = tickets[tk] = { j, h, ca: 0, n: 0, e: {} }; }
    T.ca += v;
    if (c[17] !== '2' && q > 0) { T.n++; T.e[e] = 1; lignesN++; if (/^unit/i.test(c[16])) unites += q; }
    ca += v;
  }
  for (const j of Object.keys(jours)) for (const e of Object.keys(jours[j])) { const v = jours[j][e]; v[0] = arrondi(v[0], 3); v[1] = arrondi(v[1], 2); }
  const paires = {}, eanTickets = {};
  // taille des paniers (version 11) : tickets de 1, 2, 3 à 5, 6 à 10, plus de 10 articles, et leur CA TTC
  const tailles = [0, 0, 0, 0, 0], taillesCa = [0, 0, 0, 0, 0];
  let nT = 0;
  for (const k of Object.keys(tickets)) {
    const T = tickets[k]; if (!T.n && Math.abs(T.ca) < 0.005) continue;
    nT++;
    const ct = T.n <= 1 ? 0 : T.n === 2 ? 1 : T.n <= 5 ? 2 : T.n <= 10 ? 3 : 4; tailles[ct]++; taillesCa[ct] += T.ca;
    const H = heuresJ[T.j] || (heuresJ[T.j] = {}), hh = H[T.h] || (H[T.h] = [0, 0]);
    hh[0] += T.ca; hh[1]++;
    const P = parJour[T.j] || (parJour[T.j] = [0, 0, 0]); P[0]++; P[1] += T.ca; P[2] += T.n;
    const es = Object.keys(T.e).sort();
    for (const e of es) eanTickets[e] = (eanTickets[e] || 0) + 1;
    if (es.length < 2 || es.length > MAX_ARTICLES_PAIRES) continue;
    for (let i = 0; i < es.length; i++) for (let k2 = i + 1; k2 < es.length; k2++) { const p = es[i] + '|' + es[k2]; paires[p] = (paires[p] || 0) + 1; }
  }
  for (const j of Object.keys(heuresJ)) for (const h of Object.keys(heuresJ[j])) heuresJ[j][h][0] = arrondi(heuresJ[j][h][0], 2);
  for (const j of Object.keys(parJour)) parJour[j][1] = arrondi(parJour[j][1], 2);
  const top = Object.keys(paires).filter(p => paires[p] >= 2).sort((a, b) => paires[b] - paires[a]).slice(0, MAX_PAIRES).map(p => { const [a, b] = p.split('|'); return [a, b, paires[p]]; });
  // présence de chaque code-barres dans le mois : [premier jour, dernier jour, nombre de jours de vente]
  const pres = {};
  for (const j of Object.keys(jours).sort()) for (const e of Object.keys(jours[j])) {
    if (!(jours[j][e][0] > 0)) continue;
    const p = pres[e]; if (!p) pres[e] = [j, j, 1]; else { p[1] = j; p[2]++; }
  }
  return { jours, resume: {
    tickets: nT, ca: arrondi(ca, 2), lignes: lignesN, unites: arrondi(unites, 3),
    articlesParTicket: nT ? arrondi(lignesN / nT, 2) : null, panier: nT ? arrondi(ca / nT, 2) : null,
    heures: heuresJ, parJour, eanTickets, paires: top, pres, tailles, taillesCa: taillesCa.map(x => arrondi(x, 2)) } };
}

/** Lundi (AAAAMMJJ) de la semaine d'un jour AAAAMMJJ. */
function lundi(j) {
  const d = new Date(Date.UTC(+j.slice(0, 4), +j.slice(4, 6) - 1, +j.slice(6, 8)));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}
function decalerJour(j, n) {
  const d = new Date(Date.UTC(+j.slice(0, 4), +j.slice(4, 6) - 1, +j.slice(6, 8)) + n * 864e5);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}
/** Une année : ventes par semaine (lundi → [quantité, CA]) et présence de chaque code-barres. Relue depuis les jours-AAAAMM.json. */
function preparerAnnee(an) {
  const etat = lireProp('VENTES_MOIS', {}), sem = {}, pres = {}, mois = {};
  for (let m = 1; m <= 12; m++) {
    const k = an + String(m).padStart(2, '0'); if (!etat[k]) continue;
    const M = lireJson('jours-' + k + '.json', null); if (!M) continue;
    mois[k] = etat[k];
    for (const j of Object.keys(M.jours).sort()) {
      const L = lundi(j);
      for (const e of Object.keys(M.jours[j])) {
        const v = M.jours[j][e], S = sem[e] || (sem[e] = {}), w = S[L] || (S[L] = [0, 0]);
        w[0] += v[0]; w[1] += v[1];
        if (v[0] > 0) { const p = pres[e]; if (!p) pres[e] = [j, j, 1]; else { p[1] = j; p[2]++; } }
      }
    }
  }
  for (const e of Object.keys(sem)) for (const L of Object.keys(sem[e])) { const w = sem[e][L]; w[0] = arrondi(w[0], 3); w[1] = arrondi(w[1], 2); }
  ecrireJson('annee-' + an + '.json', { annee: an, mois, sem, pres });
}
/** Après les mois : années, index des produits, Ramadan. Chaque étape vérifie le budget de temps. */
function preparerTout(budgetMs) {
  const t0 = Date.now();
  const reste = preparerJours(budgetMs, true);
  const annees = lireProp('ANNEES_A_FAIRE', []);
  let faites = 0;
  while (annees.length && Date.now() - t0 < budgetMs) {
    preparerAnnee(annees[0]); annees.shift(); ecrireProp('ANNEES_A_FAIRE', annees); faites++;
  }
  if (faites) props().deleteProperty('INDEX_PRET');
  if (!annees.length && !props().getProperty('INDEX_PRET') && Date.now() - t0 < budgetMs) { preparerIndex(); props().setProperty('INDEX_PRET', '1'); }
  if (!reste && !annees.length && Date.now() - t0 < budgetMs) preparerRamadan();
  return { moisAPreparer: reste, anneesAPreparer: annees.length };
}
function anneesDisponibles() {
  const ans = {}; for (const k of Object.keys(lireProp('VENTES_MOIS', {}))) ans[k.slice(0, 4)] = 1;
  return Object.keys(ans).sort();
}
/** index-produits.json : code-barres → [première vente, dernière vente, nombre de jours de vente], sur tout l'historique. */
function preparerIndex() {
  const idx = {};
  for (const an of anneesDisponibles()) {
    const A = lireJson('annee-' + an + '.json', null); if (!A) continue;
    for (const e of Object.keys(A.pres)) { const p = A.pres[e], x = idx[e]; if (!x) idx[e] = p.slice(); else { if (p[0] < x[0]) x[0] = p[0]; if (p[1] > x[1]) x[1] = p[1]; x[2] += p[2]; } }
  }
  ecrireJson('index-produits.json', { maj: new Date().toISOString(), index: idx });
}
// Ramadan : premier jour de jeûne et Aïd (comme v2/donnees/ramadan.json). Le résumé prend aussi les 6 semaines d'avant.
const RAMADANS = [['2023', '20230323', '20230421'], ['2024', '20240311', '20240410'], ['2025', '20250301', '20250330'], ['2026', '20260218', '20260320']];
const JOURS_AVANT_RAMADAN = 42;
/** ramadan-jours.json : pour chaque Ramadan, le CA et les tickets de chaque jour, et les quantités jour par jour des produits vendus au moins 3 jours. */
function preparerRamadan() {
  const etat = lireProp('VENTES_MOIS', {}), avant = lireJson('ramadan-jours.json', null);
  const sig = RAMADANS.map(r => { const du = decalerJour(r[1], -JOURS_AVANT_RAMADAN), au = decalerJour(r[2], 2), ms = {}; for (let j = du; j <= au; j = decalerJour(j, 28)) ms[j.slice(0, 6)] = 1; ms[au.slice(0, 6)] = 1; return Object.keys(ms).map(m => etat[m] || '').join(','); }).join(';');
  if (avant && avant.sig === sig) return;
  const ca = {}; for (const x of caJours()) ca[x[0]] = x;
  const caches = {}, mois = m => (m in caches) ? caches[m] : (caches[m] = etat[m] ? lireJson('jours-' + m + '.json', null) : null);
  const out = { sig, maj: new Date().toISOString(), avant: JOURS_AVANT_RAMADAN, ramadans: {} };
  for (const [an, debut, aid] of RAMADANS) {
    const du = decalerJour(debut, -JOURS_AVANT_RAMADAN), au = decalerJour(aid, 2), dates = [];
    for (let j = du; j <= au; j = decalerJour(j, 1)) dates.push(j);
    const prod = {}, jours = [];
    dates.forEach((j, i) => {
      const c = ca[j]; jours.push([j, c ? c[1] : 0, c ? c[5] : 0]);
      const M = mois(j.slice(0, 6)), J = M && M.jours[j]; if (!J) return;
      for (const e of Object.keys(J)) { const a = prod[e] || (prod[e] = new Array(dates.length).fill(0)); a[i] = J[e][0]; }
    });
    for (const e of Object.keys(prod)) if (prod[e].filter(q => q > 0).length < 3) delete prod[e];
    out.ramadans[an] = { debut: jourIso(debut), aid: jourIso(aid), du: jourIso(du), au: jourIso(au), jours, produits: prod };
  }
  ecrireJson('ramadan-jours.json', out);
}

/** Codes-barres demandés par l'appli (texte, 4 à 14 chiffres), au plus `n`. */
function eansDemandes(e, n) { return (Array.isArray(e) ? e : e ? [e] : []).map(x => String(x).replace(/\D/g, '')).filter(x => x.length >= 4 && x.length <= 14).slice(0, n); }
const dateValide = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const MAX_JOURS_DETAIL = 120;
/** Ventes jour par jour, par code-barres (tous, ou ceux demandés), sur au plus 120 jours. */
function ventesJours(du, au, e) {
  if (!dateValide(du) || !dateValide(au) || au < du) return { ok: false, erreur: 'période invalide' };
  const d = jourCompact(du), a = jourCompact(au);
  if ((Date.parse(au) - Date.parse(du)) / 864e5 + 1 > MAX_JOURS_DETAIL) return { ok: false, erreur: 'au plus ' + MAX_JOURS_DETAIL + ' jours' };
  const etat = lireProp('VENTES_MOIS', {}), voulus = eansDemandes(e, 500), filtre = voulus.length ? new Set(voulus) : null;
  const ca = caJours(), dernier = ca.length ? jourIso(ca[ca.length - 1][0]) : null, jours = {}, enAttente = [];
  for (let m = d.slice(0, 6); m <= a.slice(0, 6); m = decalerJour(m + '01', 32).slice(0, 6)) {
    if (!etat[m]) { enAttente.push(m); continue; }
    const M = lireJson('jours-' + m + '.json', null); if (!M) { enAttente.push(m); continue; }
    for (const j of Object.keys(M.jours)) {
      if (j < d || j > a) continue;
      if (!filtre) { jours[j] = M.jours[j]; continue; }
      const J = {}; for (const x of Object.keys(M.jours[j])) if (filtre.has(x)) J[x] = M.jours[j][x];
      jours[j] = J;
    }
  }
  return { ok: true, du, au, dernier, enAttente, jours, caJours: ca.filter(x => x[0] >= d && x[0] <= a) };
}
/** Ventes par semaine (lundi) de quelques codes-barres sur 2 ans, avec la même semaine l'an dernier (52 semaines avant). */
function ventesSemaines(e, nb) {
  const voulus = eansDemandes(e, 30); if (!voulus.length) return { ok: false, erreur: 'aucun code-barres' };
  const n = Math.min(Math.max(Number(nb) || 104, 4), 156);
  const ca = caJours(); if (!ca.length) return { ok: false, erreur: 'pas de tickets' };
  const dernier = ca[ca.length - 1][0], fin = lundi(dernier), lundis = [];
  for (let i = n - 1; i >= 0; i--) lundis.push(decalerJour(fin, -7 * i));
  const premier = decalerJour(lundis[0], -364), sem = {};
  for (const an of anneesDisponibles()) {
    if (an < premier.slice(0, 4) || an > dernier.slice(0, 4)) continue;
    const A = lireJson('annee-' + an + '.json', null); if (!A) return { ok: true, pret: false, enAttente: [an] };
    for (const x of voulus) { const S = A.sem[x]; if (!S) continue; const o = sem[x] || (sem[x] = {}); for (const L of Object.keys(S)) { const w = o[L] || (o[L] = [0, 0]); w[0] += S[L][0]; w[1] += S[L][1]; } }
  }
  const out = {};
  for (const x of voulus) {
    const o = sem[x] || {};
    out[x] = lundis.map(L => { const w = o[L] || [0, 0], p = o[decalerJour(L, -364)] || [0, 0]; return [arrondi(w[0], 3), arrondi(w[1], 2), arrondi(p[0], 3)]; });
  }
  return { ok: true, pret: true, dernier: jourIso(dernier), lundis: lundis.map(jourIso), semaines: out };
}
/** Affluence : pour chaque jour, CA TTC et nombre de tickets par heure (« 09 » → [CA, tickets]), sur au plus 400 jours. */
function heures(du, au) {
  if (!dateValide(du) || !dateValide(au) || au < du || (Date.parse(au) - Date.parse(du)) / 864e5 > 400) return { ok: false, erreur: 'période invalide (400 jours au plus)' };
  const d = jourCompact(du), a = jourCompact(au), etat = lireProp('VENTES_MOIS', {}), out = {}, enAttente = [];
  for (let m = d.slice(0, 6); m <= a.slice(0, 6); m = decalerJour(m + '01', 32).slice(0, 6)) {
    const R = String(etat[m] || '').indexOf(MARQUE_V) > 0 ? lireJson('resume-' + m + '.json', null) : null;
    if (!R) { enAttente.push(m); continue; }
    for (const j of Object.keys(R.heures)) if (j >= d && j <= a) out[j] = R.heures[j];
  }
  return { ok: true, du, au, enAttente, heures: out };
}
/** Version 10 : heures de vente de quelques produits (10 au plus), lues à la demande dans les lignes de tickets des `nbMois`
 *  derniers mois (3 par défaut, 6 au plus). DONNEES_ANALYSE reste en lecture seule (getBlob), rien n'est écrit.
 *  Réponse : pour chaque code-barres, heure (« 09 ») → [quantité vendue, lignes de ticket], retours exclus. */
function heuresProduits(e, nbMois) {
  const voulus = eansDemandes(e, 10); if (!voulus.length) return { ok: false, erreur: 'aucun code-barres' };
  const n = Math.min(Math.max(Number(nbMois) || 3, 1), 6), F = fichiersMois().slice(-n), out = {};
  for (const x of voulus) out[x] = {};
  let du = '', au = '';
  for (const m of F) {
    const lignes = m.f.getBlob().getDataAsString('windows-1252').split(/\r?\n/);
    for (const l of lignes) {
      const c = l.split(';'); if (c.length < 23) continue;
      const j = c[18].slice(0, 8); if (!/^\d{8}$/.test(j)) continue;
      if (!du || j < du) du = j; if (j > au) au = j;
      const H = out[c[3].trim()]; if (!H || c[17] === '2') continue;
      const q = parseFloat(c[15]); if (!(q > 0)) continue;
      const h = c[18].slice(8, 10), w = H[h] || (H[h] = [0, 0]); w[0] = arrondi(w[0] + q, 3); w[1]++;
    }
  }
  return { ok: true, du: du ? jourIso(du) : null, au: au ? jourIso(au) : null, mois: F.map(m => m.mois), heures: out };
}
/** Chiffres de chaque mois (tickets, CA, articles par ticket, panier moyen, tickets par jour, taille des paniers depuis la
 *  version 11) ; les paires pour les derniers mois seulement : 3 (paires = true) ou le nombre demandé, 6 au plus. */
function statsMois(mois, paires) {
  const nP = paires === true ? 3 : Math.max(0, Math.min(6, Math.floor(Number(paires) || 0)));
  const etat = lireProp('VENTES_MOIS', {}), tous = Object.keys(etat).sort();
  const voulus = Array.isArray(mois) && mois.length ? mois.map(String).filter(m => /^\d{6}$/.test(m)) : tous;
  const out = {}, enAttente = [];
  voulus.slice(-60).forEach((m, i, L) => {
    const R = String(etat[m] || '').indexOf(MARQUE_V) > 0 ? lireJson('resume-' + m + '.json', null) : null;
    if (!R) { enAttente.push(m); return; }
    out[m] = { tickets: R.tickets, ca: R.ca, lignes: R.lignes, unites: R.unites, articlesParTicket: R.articlesParTicket, panier: R.panier, parJour: R.parJour,
      tailles: R.tailles || null, taillesCa: R.taillesCa || null };
    if (nP && i >= L.length - nP) { out[m].paires = R.paires; out[m].eanTickets = R.eanTickets; }
  });
  return { ok: true, enAttente, mois: out };
}
function indexProduits() {
  const I = lireJson('index-produits.json', null);
  return I ? { ok: true, pret: true, maj: I.maj, index: I.index } : { ok: true, pret: false, index: {} };
}
function ramadanJours(annees) {
  const R = lireJson('ramadan-jours.json', null); if (!R) return { ok: true, pret: false, ramadans: {} };
  const voulus = Array.isArray(annees) && annees.length ? annees.map(String) : Object.keys(R.ramadans), out = {};
  for (const a of voulus) if (R.ramadans[a]) out[a] = R.ramadans[a];
  return { ok: true, pret: true, maj: R.maj, avant: R.avant, ramadans: out };
}
/** CA officiel par jour : CA_JOUR_REGLEMENTS, complété par CA_JOUR_MENSUELLES pour les jours absents (une seule ligne par date). */
function caJours() {
  const d = dossierAnalyse(); if (!d) return [];
  const lire = nom => { const it = d.getFilesByName(nom); return it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8').split(/\r?\n/) : []; };
  const par = {};
  const ajouter = (lignes, mens) => {
    const h = (lignes[0] || '').split(';'), ix = n => h.indexOf(n);
    for (const l of lignes.slice(1)) {
      const c = l.split(';'), j = c[ix('date')]; if (!/^\d{8}$/.test(j || '') || par[j]) continue;
      const n = k => parseFloat(c[ix(k)]) || 0;
      par[j] = [j, n('ca_ttc'), arrondi(n('especes') + n('rendu_monnaie'), 2), n('carte'), n('autres'), n('nb_tickets')];
    }
  };
  ajouter(lire('CA_JOUR_REGLEMENTS.csv')); ajouter(lire('CA_JOUR_MENSUELLES.csv'));
  return Object.keys(par).sort().map(j => par[j]);
}
const jourIso = j => j.slice(0, 4) + '-' + j.slice(4, 6) + '-' + j.slice(6, 8);
const jourCompact = d => String(d).replace(/-/g, '');
/** Ventes par produit pour chaque période demandée [{cle, du, au}] (dates AAAA-MM-JJ), à partir des résumés jours-AAAAMM.json.
 *  Une période dont un mois n'est pas encore résumé n'est pas renvoyée (l'appli garde ses exports en attendant). */
function ventes(periodes) {
  const reste = preparerJours(20000), etat = lireProp('VENTES_MOIS', {});
  const ca = caJours(), au = ca.length ? jourIso(ca[ca.length - 1][0]) : null, debut = ca.length ? jourIso(ca[0][0]) : null;
  const caches = {}, out = {}, enAttente = [];
  const mois = m => { if (!(m in caches)) caches[m] = etat[m] ? lireJson('jours-' + m + '.json', null) : null; return caches[m]; };
  for (const p of (Array.isArray(periodes) ? periodes : []).slice(0, 20)) {
    if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(p.du) || !/^\d{4}-\d{2}-\d{2}$/.test(p.au) || p.au < p.du) continue;
    const du = jourCompact(p.du), a = jourCompact(p.au), q = {}, c = {};
    let complet = true, tot = 0;
    for (let y = +du.slice(0, 4), m = +du.slice(4, 6); y * 100 + m <= +a.slice(0, 6); m === 12 ? (y++, m = 1) : m++) {
      const k = String(y * 100 + m), M = mois(k);
      if (!M) { if (k >= '202207' && (!debut || k <= jourCompact(au).slice(0, 6))) complet = false; continue; }
      for (const j of Object.keys(M.jours)) {
        if (j < du || j > a) continue;
        const J = M.jours[j];
        for (const e of Object.keys(J)) { q[e] = (q[e] || 0) + J[e][0]; c[e] = (c[e] || 0) + J[e][1]; tot += J[e][1]; }
      }
    }
    if (!complet) { enAttente.push(String(p.cle)); continue; }
    for (const e of Object.keys(q)) { q[e] = arrondi(q[e], 3); c[e] = arrondi(c[e], 2); }
    out[String(p.cle).slice(0, 20)] = { du: p.du, au: p.au, q, ca: c, caTot: arrondi(tot, 2) };
  }
  return { ok: true, au, debut, moisPrets: Object.keys(etat).length, moisAPreparer: reste, enAttente, periodes: out, caJours: ca.slice(-800) };
}

// ---------------------------------------------------------------- installation et déclencheur

function passage15min() {
  purgerClePrecedente();
  try { const s = lireProp('INVITE_SESSIONS', null); if (s) ecrireProp('INVITE_SESSIONS', purgerSessions(s)); } catch (x) { }
  try { const s = lireProp('INV_SESSIONS', null); if (s) ecrireProp('INV_SESSIONS', purgerSessions(s)); } catch (x) { }
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(1000)) return;
  try { chercherFactures(); } finally { verrou.releaseLock(); }
  try { purgerPartage(); } catch (x) { console.error('partage : ' + x.message); }
  try { preparerTout(220000); } catch (x) { console.error('ventes NF525 : ' + x.message); }
}

function installer() {
  const p = props();
  if (!p.getProperty('CLE_APPLI')) throw new Error('Ajoute d\'abord la propriété CLE_APPLI (Paramètres du projet › Propriétés du script).');
  dossierFactures(); dossierExports(); dossierV2();
  console.log('Adresse qui reçoit les codes invités : ' + mailAdmin());
  if (!p.getProperty('DEPUIS')) p.setProperty('DEPUIS', String(Date.now() - 7 * 864e5));
  const existe = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'passage15min');
  if (!existe) ScriptApp.newTrigger('passage15min').timeBased().everyMinutes(15).create();
  chercherFactures();
  console.log('Installé : dossiers trouvés, déclencheur toutes les 15 minutes, premier passage fait.');
}
