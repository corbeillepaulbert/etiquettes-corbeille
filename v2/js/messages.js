// Messages entre les téléphones du magasin (version 12, refaits comme WhatsApp avec la version 13) : un fil commun « Magasin » et des
// messages à une personne. Texte, message vocal (vocal.js), produit joint (carte qui ouvre la fiche), photo réduite à 800 px, réponse
// citée, « à faire » avec « Fait ». Lu / écouté par personne. Messages, photos et vocaux gardés 90 jours.
// Appui long sur une bulle : répondre, copier, WhatsApp, supprimer pour moi (ce téléphone) ou pour tout le monde (marque datée `efface`
// à la place du contenu, partagée comme le reste ; le script vide ensuite la photo ou le vocal).
// Appli fermée : le téléphone sonne si les notifications sont activées (notifications.js, script version 14). Sinon : pastille sur la
// tuile, bandeau à l'ouverture, et « Envoyer aussi sur WhatsApp ».
import { lire, ecrire, ecrireSansSuivi, etat, trouver } from './donnees.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { ouvrirScanner } from './moteur/scan.js';
import { appel, estAdmin } from './drive.js';
import { quiId, quiNom, utilisateur, personnes, personne, nomDe } from './qui.js';
import { pastille, synchroniser, surSynchro, exclusif, estEnAttente, derniereSynchro, versionScript, presser } from './synchro.js';
import { chargerMedias, ajouterMedia, chercher, envoyerMedias, enFile, refusDe, enMemoire, local, oublierMedia, vocalEcoute, TAILLE_AUDIO_MAX } from './medias.js';
import * as V from './vocal.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const JOURS = 90, MAGASIN = 'magasin', PAR_PAGE = 60, GROUPE_MS = 5 * 60e3, ANNULER_MS = 6000;
let M = {}, L = {};             // messages ; lectures : `${id}|${personne}` -> date, `${id}|${personne}|ecoute` pour un vocal écouté
let CACHES = {};                // « Supprimer pour moi » : id -> date, sur ce téléphone seulement
const ENVOL = {};               // messages affichés tout de suite, pas encore écrits sur le téléphone
let fil = MAGASIN, NAV = null, pages = 1, colle = true, avis = '', plus = false, annulable = null;
const BR = {};                  // un brouillon par conversation : changer de fil n'envoie jamais à la mauvaise personne
const brouillon = f => BR[f] || (BR[f] = { texte: '', produit: null, photo: null, tache: false, pour: '', rep: '', vocal: null });
const B = () => brouillon(fil);
const hasard = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const nouvelId = () => 'm-' + Date.now().toString(36) + '-' + hasard().slice(0, 6);

export async function chargerMessages() {
  M = { ...(await lire('messages', {})), ...ENVOL }; L = await lire('lus', {}); CACHES = await lire('messagesCaches', {});
}
let pret = false;
async function preparer() { if (pret) return; pret = true; await chargerMedias(); V.fixerVitesse(await lire('vitesseVocal', 1)); rapide = await lire('msgRapide', rapide); }

const recents = () => { const lim = new Date(Date.now() - JOURS * 864e5).toISOString(); return Object.entries(M).map(([id, x]) => ({ id, ...x })).filter(x => x.t >= lim && !CACHES[x.id]).sort((a, b) => a.t.localeCompare(b.t)); };
const pourMoi = x => x.a === MAGASIN || x.a === quiId() || x.de === quiId();
const duFil = (x, f) => f === MAGASIN ? x.a === MAGASIN : (x.de === quiId() && x.a === f) || (x.de === f && x.a === quiId());
const estLu = x => !!x.efface || x.de === quiId() || !!L[`${x.id}|${quiId()}`];
/** Un message en quelques mots (bandeau, tableau de bord, réponse citée). */
const resume = x => x.efface ? 'Message supprimé' : x.texte || (x.audio ? `Message vocal (${V.minutes(x.duree)})` : x.lib ? joli(x.lib) : x.photo ? 'Photo' : '');
export const nonLus = (f = null) => recents().filter(x => pourMoi(x) && !estLu(x) && (!f || duFil(x, f))).length;
/** Grand écran : les derniers messages pas encore lus (les plus récents d'abord). */
export const apercuNonLus = (n = 4) => recents().filter(x => pourMoi(x) && !estLu(x)).reverse().slice(0, n).map(x => ({ deNom: x.deNom || nomDe(x.de), texte: resume(x), lib: x.lib, t: x.t }));
export const tachesPourMoi = () => recents().filter(x => x.tache && !x.fait && (x.tache.pour === quiId() || !x.tache.pour)).length;

/** Tuile de l'accueil, avec le nombre de messages non lus. */
export function tuileMessages() {
  if (!estAdmin()) return '';
  const n = nonLus(), t = tachesPourMoi();
  return `<button class="tuile tuile--messages" data-action="messages">${icone('message')}<div><b>Messages${n ? ` <em class="msg-pastille" aria-label="${n} non lus">${n}</em>` : ''}</b><span${n || t ? '' : ' class="desc"'}>${n ? `${n} nouveau${n > 1 ? 'x' : ''}` : 'Le fil du magasin'}${t ? ` · ${t} à faire` : ''}</span></div></button>`;
}
/** Petit bandeau à l'ouverture de l'appli quand des messages attendent. */
export function bandeauMessages() {
  const n = nonLus(); if (!n || !estAdmin()) return '';
  const dernier = recents().filter(x => pourMoi(x) && !estLu(x)).pop();
  return `<button class="bandeau msg-bandeau" data-action="messages" style="width:100%;border:0;font:inherit;text-align:left">${icone('message', 'cb-ico cb-ico--24')}<span><b>${n} message${n > 1 ? 's' : ''} pas encore lu${n > 1 ? 's' : ''}</b>${dernier ? ` · ${esc(dernier.deNom || nomDe(dernier.de))} : ${esc(resume(dernier).slice(0, 60))}` : ''}</span></button>`;
}

// ---------- écrire dans la collection partagée ----------
/** Change le fichier des messages (ou des lectures) sans jamais croiser ce qui arrive des autres téléphones au même moment. */
const changer = (cle, fn) => exclusif(async () => { const v = { ...(await lire(cle, {})) }; fn(v); await ecrire(cle, v); if (cle === 'messages') M = { ...v, ...ENVOL }; else L = v; });
async function poser(id, x) { ENVOL[id] = x; M = { ...M, [id]: x }; majFil(); try { await changer('messages', v => { v[id] = x; }); } finally { if (ENVOL[id] === x) delete ENVOL[id]; } majFil(); pousser(); }
async function retirer(id) { const Q = { ...M }; delete Q[id]; M = Q; majFil(); await changer('messages', v => { delete v[id]; }); majFil(); pousser(); }
/** Envoi tout de suite (le message, puis sa photo ou son vocal). */
const pousser = () => synchroniser().then(envoyerMediasEnAttente).catch(() => { });
const PREPARES = new Set();     // photos et vocaux rangés juste avant leur message : l'envoi automatique ne doit pas les croire abandonnés
const porte = (type, id) => PREPARES.has(id) || Object.values(M).some(x => !x.efface && (type === 'photo' ? x.photo : x.audio) === id);
export async function envoyerMediasEnAttente() {
  await preparer();
  // seulement juste après une synchronisation réussie : un message supprimé ailleurs entre-temps n'envoie plus rien
  if (!derniereSynchro() || Date.now() - Date.parse(derniereSynchro()) > 60000) return;
  if (await envoyerMedias(porte)) majFil();
}

// ---------- bulles ----------
const hhmm = iso => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const heure = iso => { const d = new Date(iso), auj = new Date().toDateString() === d.toDateString(); return (auj ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ') + hhmm(iso); };
function jour(iso) {
  const d = new Date(iso), auj = new Date(), hier = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() - 1);
  if (d.toDateString() === auj.toDateString()) return 'Aujourd\'hui';
  if (d.toDateString() === hier.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
}
const texteWhatsApp = x => [x.tache ? `À faire${x.tache.pourNom ? ' (' + x.tache.pourNom + ')' : ''} :` : '', x.texte || (x.audio ? `Je t'ai laissé un message vocal dans PILOT (${V.minutes(x.duree)}).` : ''), x.lib ? `Produit : ${joli(x.lib)}${x.e ? ' (' + x.e + ')' : ''}` : '', `— ${x.deNom || ''}`].filter(Boolean).join('\n');

let LU = { L: null, par: {} };  // qui a lu (et écouté) chaque message, rangé une fois par changement
function lecteurs(x, ecoute = false) {
  if (LU.L !== L) { LU = { L, par: {} }; for (const k of Object.keys(L)) { const [id, p, e] = k.split('|'), o = LU.par[id] || (LU.par[id] = { lu: [], ec: [] }); (e ? o.ec : o.lu).push(p); } }
  const o = LU.par[x.id]; return o ? (ecoute ? o.ec : o.lu).filter(p => p !== x.de) : [];
}
/** Pour mes messages : horloge (pas encore parti), coche (parti), deux coches bleues (lu, ou écouté pour un vocal). */
function suivi(x) {
  const type = x.audio ? 'audio' : 'photo', media = x.audio || x.photo;
  if (estEnAttente('messages', x.id) || ENVOL[x.id] || (media && enFile(type, media))) return `<span class="msg__suivi" aria-label="pas encore parti">${icone('frais', 'cb-ico cb-ico--24')}</span>`;
  const ec = x.audio ? lecteurs(x, true).length : 0, lu = lecteurs(x).length, n = ec || lu;
  if (!n) return `<span class="msg__suivi" aria-label="parti">${icone('check', 'cb-ico cb-ico--24')}</span>`;
  return `<span class="msg__suivi msg__suivi--lu">${icone('check2', 'cb-ico cb-ico--24')}${ec ? 'Écouté' : 'Lu'}${x.a === MAGASIN && n > 1 ? ` par ${n}` : ''}</span>`;
}
function vocal(x) {
  return `<div class="voc" data-voc="${esc(x.audio)}" data-id="${esc(x.id)}">
    <button class="voc__jouer" data-action="msg-vocal" data-id="${esc(x.id)}" aria-label="Écouter le message vocal, ${V.minutes(x.duree)}">${icone('lecture')}</button>
    <div class="voc__onde" data-voc-onde role="progressbar" aria-label="Avancement">${V.barres(x.onde)}</div>
    <button class="voc__vitesse" data-action="msg-vitesse" aria-label="Vitesse de lecture">×1</button>
    <span class="voc__duree">${V.minutes(x.duree)}</span></div>`;
}
function citation(id, dansBulle) {
  const x = M[id], nom = x ? (x.de === quiId() ? 'Toi' : x.deNom || nomDe(x.de)) : '';
  const corps = `<b>${esc(nom || 'Réponse')}</b><small>${esc(x && !CACHES[id] ? resume(x).slice(0, 90) : 'Ce message n\'est plus là')}</small>`;
  return dansBulle ? `<button class="msg__cite" data-action="msg-aller" data-id="${esc(id)}">${corps}</button>` : `<div class="msg__cite">${corps}</div>`;
}
function bulle(x, suite) {
  const moi = x.de === quiId(), o = x.e ? trouver(x.e) : null, cls = `msg ${moi ? 'msg--moi' : ''} ${suite ? 'msg--suite' : ''}`;
  const qui = !moi && !suite && fil === MAGASIN ? `<div class="msg__qui">${esc(x.deNom || nomDe(x.de))}</div>` : '';
  if (x.efface) return `<div class="${cls} msg--efface" data-msg="${esc(x.id)}" tabindex="0">${qui}<div class="msg__texte">${icone('interdit', 'cb-ico cb-ico--24')}Message supprimé${x.efface.id !== x.de ? ` par ${esc(x.efface.par)}` : ''}</div><div class="msg__pied"><span>${hhmm(x.t)}</span></div></div>`;
  const refus = (x.audio && refusDe('audio', x.audio)) || (x.photo && refusDe('photo', x.photo));
  return `<div class="${cls}" data-msg="${esc(x.id)}" tabindex="0">${qui}
    ${x.rep ? citation(x.rep.id, true) : ''}
    ${x.tache ? `<div class="msg__tache">${icone(x.fait ? 'check' : 'alerte', 'cb-ico cb-ico--24')}<span>À faire${x.tache.pourNom ? ` par ${esc(x.tache.pourNom)}` : ''}${x.fait ? ` · fait par ${esc(x.fait.par)} ${esc(heure(x.fait.t))}` : ''}</span></div>` : ''}
    ${x.photo ? `<div class="msg__photo" data-photo="${esc(x.photo)}"></div>` : ''}
    ${x.audio ? vocal(x) : ''}
    ${x.texte ? `<div class="msg__texte">${esc(x.texte)}</div>` : ''}
    ${x.e ? `<button class="msg__produit" data-action="ouvrir-fiche" data-e="${esc(x.e)}">${icone('etiquette', 'cb-ico cb-ico--24')}<span><b>${esc(joli((o && o.lib) || x.lib || x.e))}</b><small>${o ? (o.prix != null ? euros(o.prix) : 'Prix à définir') : 'pas dans les produits chargés'} · ${esc(x.e)}</small></span></button>` : ''}
    ${refus ? `<div class="msg__refus">Pas envoyé : ${esc(refus)}</div>` : ''}
    ${x.tache ? `<div class="msg__actions"><button class="btn ${x.fait ? 'btn--discret' : 'btn--secondaire'}" data-action="msg-fait" data-id="${esc(x.id)}">${x.fait ? 'Pas encore fait' : 'Fait'}</button></div>` : ''}
    <div class="msg__pied"><span>${hhmm(x.t)}</span>${moi ? suivi(x) : ''}</div></div>`;
}

// ---------- le fil : seules les bulles qui changent sont refaites (rien ne saute, un vocal en cours continue) ----------
const ecranOuvert = () => document.querySelector('#app .msg-ecran');
/** La conversation affichée en ce moment ('' si l'écran Messages est fermé) : elle n'a pas besoin de sonner. */
export const filOuvert = () => (ecranOuvert() ? fil : '');
const corps = () => document.querySelector('.msg-ecran .scr__corps');
const enBas = () => { const c = corps(); if (c) c.scrollTop = c.scrollHeight; };
function morceaux() {
  const tous = recents().filter(x => duFil(x, fil)), ici = tous.slice(-PAR_PAGE * pages), out = [];
  if (tous.length > ici.length) out.push(['avant', '<button class="btn btn--secondaire msg-avant" data-action="msg-avant">Voir les messages d\'avant</button>']);
  if (!tous.length) out.push(['vide', `<div class="msg-vide">${fil === MAGASIN ? 'Aucun message dans le fil du magasin pour l\'instant.' : `Aucun message avec ${esc(nomDe(fil))}.`}</div>`]);
  let prec = null;
  for (const x of ici) {
    const j = jour(x.t), neuf = !prec || jour(prec.t) !== j;
    if (neuf) out.push(['j-' + new Date(x.t).toDateString(), `<div class="msg-jour"><span>${esc(j)}</span></div>`]);
    out.push([x.id, bulle(x, !neuf && prec.de === x.de && Date.parse(x.t) - Date.parse(prec.t) < GROUPE_MS)]);
    if (annulable && annulable.id === x.id) out.push(['annuler', '<div class="msg-annuler"><button class="btn btn--discret" data-action="msg-annuler">Annuler l\'envoi</button></div>']);
    prec = x;
  }
  return out;
}
export function majFil() {
  const liste = document.querySelector('.msg-ecran .msg-liste'); if (!liste) return;
  const ici = new Map([...liste.children].map(e => [e.dataset.k, e])), voulu = morceaux(); let avant = null, arrivee = 0;
  const premier = !liste.children.length;
  for (const [k, html] of voulu) {
    let e = ici.get(k);
    if (!e || e.msgHtml !== html) {
      const m = document.createElement('div'); m.innerHTML = html; const n = m.firstElementChild; n.dataset.k = k; n.msgHtml = html;
      if (e) e.replaceWith(n); else if (!premier && M[k] && M[k].de !== quiId()) arrivee++;
      e = n; remplirPhoto(n.querySelector('[data-photo]'));
    }
    ici.delete(k);
    const apres = avant ? avant.nextElementSibling : liste.firstElementChild;
    if (e !== apres) liste.insertBefore(e, apres);
    avant = e;
  }
  for (const e of ici.values()) e.remove();
  const gens = conversations(), z = document.querySelector('.msg-ecran .msg-fils'); if (z && z.msgHtml !== gens) { z.innerHTML = gens; z.msgHtml = gens; }
  peindreLecture();
  if (colle) enBas(); else if (arrivee) { const d = document.querySelector('.msg-descendre'); if (d) d.classList.add('msg-descendre--neuf'); }
  if (arrivee) activite = performance.now();
  if (document.visibilityState === 'visible') marquerLus();
  precharger();
}
const conversations = () => [{ id: MAGASIN, prenom: 'Magasin' }, ...personnes().filter(p => p.id !== quiId())].map(p => {
  const n = p.id === fil ? 0 : nonLus(p.id);
  return `<button class="msg-fil ${fil === p.id ? 'msg-fil--actif' : ''}" data-action="msg-fil" data-f="${esc(p.id)}" role="tab" aria-selected="${fil === p.id}">${esc(p.prenom)}${n ? `<em class="msg-pastille" aria-label="${n} non lus">${n}</em>` : ''}</button>`;
}).join('');

function remplirPhoto(z) {
  if (!z) return;
  const id = z.dataset.photo, mettre = j => { z.innerHTML = `<img src="data:image/jpeg;base64,${j}" alt="Photo du message">`; };
  const j = enMemoire('photo', id); if (j) { mettre(j); return; }
  z.innerHTML = '<span class="note">Photo…</span>';
  chercher('photo', id).then(r => { if (!z.isConnected) return; if (r.v) mettre(r.v); else { z.innerHTML = `<span class="note">${esc(r.erreur)}.</span>`; if (!r.final) z.dataset.attend = '1'; } });
}
/** À chaque synchronisation : photos pas encore arrivées, et les derniers vocaux reçus, pris d'avance (lecture immédiate et hors ligne). */
let precharge = false;
async function precharger() {
  for (const z of document.querySelectorAll('.msg-ecran [data-photo][data-attend]')) { delete z.dataset.attend; remplirPhoto(z); }
  if (precharge || !navigator.onLine) return; precharge = true;
  try { for (const z of [...document.querySelectorAll('.msg-ecran [data-voc]')].slice(-12).reverse()) { if (!ecranOuvert()) break; await chercher('audio', z.dataset.voc); } } finally { precharge = false; }
}

async function marquerLus() {
  const moi = quiId(), neufs = recents().filter(x => duFil(x, fil) && !estLu(x)); if (!neufs.length) return;
  const t = new Date().toISOString(), cles = neufs.map(x => `${x.id}|${moi}`);
  L = { ...L }; for (const k of cles) L[k] = t;
  await changer('lus', v => { for (const k of cles) v[k] = t; });
}

// ---------- l'écran ----------
export async function ecranMessages(nav, message = '') {
  NAV = nav; await preparer(); avis = message; colle = true; pages = 1; activite = performance.now();
  if (fil !== MAGASIN && !personne(fil)) fil = MAGASIN;
  nav.afficher(`<div class="scr cb msg-ecran" data-ecran="messages">${barreMode('magasin', 'Messages', true)}
  <div class="msg-haut"><div class="msg-fils" role="tablist" aria-label="Conversations"></div>${pastille()}</div>
  <div class="scr__corps">
    ${!utilisateur() ? `<button class="bandeau bandeau--alerte" data-action="qui" style="width:100%;border:0;font:inherit;text-align:left">${icone('personne', 'cb-ico cb-ico--24')}<span>Choisis qui tu es : tes messages porteront ton prénom.</span></button>` : ''}
    <details class="note msg-ferme"><summary>Et quand l'appli est fermée ?</summary>
      <div>Le téléphone sonne si les notifications sont activées dessus, dans Réglages › Notifications. Sinon, les nouveaux messages apparaissent dès qu'on ouvre l'appli. Pour un message très urgent, appuie longtemps dessus, puis touche « Envoyer aussi sur WhatsApp ». Les messages, les photos et les vocaux sont gardés 90 jours.</div>
      <button class="btn btn--secondaire" data-action="reglages" data-vers="bloc-notif" style="width:100%;margin-top:8px">${icone('cloche', 'cb-ico cb-ico--24')}Régler les notifications</button></details>
    <div class="msg-liste" role="log" aria-live="polite"></div>
  </div>
  <div class="msg-bas"><button class="msg-descendre" data-action="msg-descendre" aria-label="Aller au dernier message" hidden>${icone('bas')}</button><div class="msg-joint" data-msg-joint></div>
    <div class="msg-saisie" data-msg-saisie>
      <button class="msg-rond" data-action="msg-plus" aria-label="Joindre un produit, demander quelque chose" aria-expanded="false">${icone('nouveau')}</button>
      <textarea class="champ" id="msg-texte" rows="1" maxlength="1000" placeholder="Message" aria-label="Ton message"></textarea>
      <label class="msg-rond" aria-label="Joindre une photo">${icone('photo')}<input type="file" accept="image/*" hidden data-msg-photo id="msg-photo"></label>
      <button class="msg-rond msg-rond--plein" data-msg-micro aria-label="Message vocal">${icone('micro')}</button>
      <button class="msg-rond msg-rond--plein" data-action="msg-envoyer" aria-label="Envoyer" hidden>${icone('envoyer')}</button>
    </div>
    <div class="msg-vocal" data-msg-vocal hidden></div></div></div>`, 'messages');
  brancher(); majSaisie(true); majFil(); enBas();
}

/** La zone d'écriture : réponse citée, produit, photo, tâche ; micro quand il n'y a rien à envoyer, « Envoyer » sinon. */
function majSaisie(reprendreTexte = false) {
  const e = ecranOuvert(); if (!e) return;
  const b = B(), z = e.querySelector('[data-msg-joint]'), t = e.querySelector('#msg-texte');
  z.innerHTML = `${avis ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>${esc(avis)}</span></div>` : ''}
    ${b.rep ? `<div class="msg-joint__l">${citation(b.rep, false)}<button class="msg-rond" data-action="msg-sans-rep" aria-label="Ne plus répondre à ce message">${icone('x')}</button></div>` : ''}
    ${b.produit ? `<div class="msg-joint__l"><div class="msg__produit msg__produit--joint">${icone('etiquette', 'cb-ico cb-ico--24')}<span><b>${esc(joli(b.produit.lib))}</b><small>${esc(b.produit.e)}</small></span></div><button class="msg-rond" data-action="msg-sans-produit" aria-label="Retirer le produit">${icone('x')}</button></div>` : ''}
    ${b.photo ? `<div class="msg-joint__l"><div class="msg__photo"><img src="data:image/jpeg;base64,${b.photo.jpeg}" alt="Photo jointe"></div><button class="msg-rond" data-action="msg-sans-photo" aria-label="Retirer la photo">${icone('x')}</button></div>` : ''}
    ${plus || b.tache ? `<div class="msg-plus">${plus ? `<div class="duo"><button class="btn btn--secondaire" data-action="msg-produit">${icone('scan', 'cb-ico cb-ico--24')}Joindre un produit</button><label class="btn btn--secondaire" for="msg-photo">${icone('photo', 'cb-ico cb-ico--24')}Joindre une photo</label></div>` : ''}
      <label class="msg-case"><input type="checkbox" data-msg-tache ${b.tache ? 'checked' : ''}><span>C'est une chose à faire</span></label>
      ${b.tache ? `<label class="fort" for="msg-pour">Pour qui ?</label><select class="champ" id="msg-pour"><option value="">N'importe qui</option>${personnes().map(p => `<option value="${esc(p.id)}" ${b.pour === p.id || (!b.pour && fil === p.id) ? 'selected' : ''}>${esc(p.prenom)}</option>`).join('')}</select>` : ''}</div>` : ''}`;
  z.hidden = !z.textContent.trim() && !z.querySelector('img');
  const c = z.querySelector('[data-msg-tache]'); if (c) c.onchange = () => { b.tache = c.checked; majSaisie(); };
  const s = z.querySelector('#msg-pour'); if (s) s.onchange = () => { b.pour = s.value; };
  e.querySelector('[data-action="msg-plus"]').setAttribute('aria-expanded', String(plus));
  if (reprendreTexte) t.value = b.texte;
  t.placeholder = fil === MAGASIN ? 'À tout le magasin' : `À ${nomDe(fil)}`;
  hauteurTexte(); boutonsSaisie(); majVocal();
  if (colle) enBas();
}
function boutonsSaisie() {
  const e = ecranOuvert(), b = B(), plein = !!(b.texte.trim() || b.produit || b.photo);
  e.querySelector('[data-action="msg-envoyer"]').hidden = !plein; e.querySelector('[data-msg-micro]').hidden = plein;
}
function hauteurTexte() { const t = document.getElementById('msg-texte'); t.style.height = 'auto'; t.style.height = Math.min(134, t.scrollHeight + 4) + 'px'; }

function brancher() {
  const e = ecranOuvert(), t = e.querySelector('#msg-texte'), c = corps(), d = e.querySelector('.msg-descendre');
  t.oninput = () => { B().texte = t.value; hauteurTexte(); boutonsSaisie(); };
  t.onkeydown = k => { if (k.key === 'Enter' && !k.shiftKey && !k.isComposing && matchMedia('(hover:hover) and (pointer:fine)').matches) { k.preventDefault(); envoyerTexte(); } }; // au Mac : Entrée envoie
  const garder = k => k.preventDefault(); // toucher « Envoyer » ne referme pas le clavier
  e.querySelector('[data-action="msg-envoyer"]').addEventListener('mousedown', garder);
  const f = e.querySelector('[data-msg-photo]');
  f.onchange = async () => {
    const fichier = f.files[0]; f.value = ''; if (!fichier) return;
    try { B().photo = { jpeg: await reduire(fichier) }; plus = false; avis = ''; } catch (x) { avis = `Photo illisible : ${x.message}.`; }
    majSaisie();
  };
  c.onscroll = () => { const reste = c.scrollHeight - c.scrollTop - c.clientHeight; colle = reste < 60; d.hidden = reste < 300; if (colle) d.classList.remove('msg-descendre--neuf'); fermerAppui(); };
  // une photo qui arrive, le clavier qui s'ouvre, le champ qui grandit : on reste sur le dernier message
  const ro = new ResizeObserver(() => { if (!e.isConnected) return ro.disconnect(); if (colle) enBas(); }); ro.observe(c); ro.observe(e.querySelector('.msg-liste'));
  brancherAppuiLong(e.querySelector('.msg-liste')); brancherMicro(e.querySelector('[data-msg-micro]')); clavier();
  for (const n of ['pointerdown', 'input']) e.addEventListener(n, () => { activite = performance.now(); }, { passive: true });
}
/** Clavier de l'iPhone : la page ne rétrécit pas toute seule. L'écran prend la hauteur visible, la saisie reste collée au clavier. */
function clavier() {
  const e = ecranOuvert(), v = window.visualViewport; if (!e || !v) return;
  const ouvert = window.innerHeight - v.height > 120 && !document.documentElement.classList.contains('grand') && document.activeElement && document.activeElement.id === 'msg-texte';
  e.classList.toggle('msg-ecran--clavier', ouvert);
  e.style.height = ouvert ? v.height + 'px' : ''; e.style.top = ouvert ? v.offsetTop + 'px' : '';
  if (ouvert && colle) enBas();
}
if (window.visualViewport) { visualViewport.addEventListener('resize', clavier); visualViewport.addEventListener('scroll', clavier); }
document.addEventListener('focusout', () => setTimeout(clavier, 50));

/** Photo réduite à 800 px de côté, JPEG : environ 100 ko. */
async function reduire(fichier) {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('format non reconnu')); i.src = url; });
    const k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    let q = 0.75, d = cv.toDataURL('image/jpeg', q);
    while (d.length > 400000 && q > 0.3) { q -= 0.15; d = cv.toDataURL('image/jpeg', q); }
    return d.split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}

// ---------- envoyer ----------
let minuteurAnnuler = null;
/** Le message est dans le fil tout de suite ; « Annuler l'envoi » reste 6 secondes dessous. */
function proposerAnnuler(id, remettre) {
  clearTimeout(minuteurAnnuler); annulable = { id, remettre };
  minuteurAnnuler = setTimeout(() => { annulable = null; majFil(); }, ANNULER_MS);
}
function base() { return { de: quiId(), deNom: quiNom(), a: fil, aNom: fil === MAGASIN ? 'Magasin' : nomDe(fil), texte: '', t: new Date().toISOString() }; }
async function envoyerTexte() {
  const b = B(), texte = (document.getElementById('msg-texte')?.value || b.texte || '').trim().slice(0, 1000);
  if (!texte && !b.produit && !b.photo) { avis = 'Écris un message, ou joins un produit ou une photo.'; majSaisie(); return; }
  const id = nouvelId(), ou = fil, x = { ...base(), texte }, pour = b.tache ? (document.getElementById('msg-pour')?.value ?? b.pour) : '';
  if (b.produit) { x.e = b.produit.e; x.lib = b.produit.lib; }
  if (b.rep) x.rep = { id: b.rep };
  if (b.tache) x.tache = { pour, pourNom: pour ? nomDe(pour) : '' };
  const photo = b.photo; if (photo) x.photo = hasard();   // un identifiant neuf à chaque envoi : la photo d'un envoi annulé peut être vidée sans risque
  BR[ou] = null; avis = ''; plus = false; colle = true;
  proposerAnnuler(id, () => { BR[ou] = { ...b, texte }; });
  majSaisie(true);
  if (photo) { PREPARES.add(x.photo); await ajouterMedia('photo', x.photo, photo.jpeg); }
  const fini = poser(id, x); PREPARES.delete(x.photo); await fini;
}
async function envoyerVocal() {
  const b = B(), v = b.vocal, ou = fil; if (!v) return;
  const id = nouvelId(), audio = hasard(), x = { ...base(), audio, duree: v.duree, onde: v.onde };
  let b64; try { b64 = await V.enBase64(v.blob); } catch (e) { b64 = ''; }
  if (!b64 || b64.length > TAILLE_AUDIO_MAX) { avis = b64 ? 'Ce vocal est trop lourd. Refais-le plus court.' : 'L\'enregistrement est vide. Réessaie.'; b.vocal = null; majSaisie(); return; }
  if (b.rep) x.rep = { id: b.rep };
  b.vocal = null; b.rep = ''; avis = ''; colle = true;
  PREPARES.add(audio);
  try { await ajouterMedia('audio', audio, { b64, mime: v.mime, duree: v.duree }); }
  catch (e) { PREPARES.delete(audio); b.vocal = v; avis = 'La mémoire du téléphone est pleine : le vocal n\'a pas pu être gardé.'; majSaisie(); return; }
  proposerAnnuler(id, () => { const c = brouillon(ou); c.vocal = v; if (x.rep) c.rep = x.rep.id; });
  const fini = poser(id, x); PREPARES.delete(audio); majSaisie(); await fini;
}

// ---------- enregistrer un vocal ----------
// Toucher le micro : l'enregistrement commence, « Envoyer » ou « Supprimer l'enregistrement ». Garder le doigt appuyé marche aussi :
// relâcher envoie, glisser vers la gauche annule. Rien ne part jamais tout seul (2 minutes, appel reçu : le vocal attend « Envoyer »).
let R = { etat: 'repos', rec: null, niveaux: [], s: 0, doigt: false, gauche: false };
async function commencerVocal() {
  if (R.etat !== 'repos' || B().vocal) return;
  avis = ''; V.arreterLecture();
  if (!V.vocalPossible()) { avis = 'Cet appareil ne sait pas enregistrer de vocal. Mets l\'iPhone à jour (Réglages › Général), puis réessaie.'; majSaisie(); return; }
  if (versionScript() && versionScript() < 13) { avis = 'Les vocaux marcheront quand le script du Drive sera en version 13 (à faire par le responsable).'; majSaisie(); return; }
  if (!(await lire('microExplique', false))) { R = { ...R, etat: 'explique', doigt: false }; majVocal(); return; }
  await ouvrirMicro();
}
async function ouvrirMicro() {
  const ou = fil; R = { etat: 'ouvre', rec: null, niveaux: [], s: 0, doigt: R.doigt, gauche: false }; majVocal();
  try {
    const rec = await V.enregistrer({
      surNiveau: (n, s) => { R.niveaux.push(n); R.s = s; peindreEnregistrement(); },
      surFin: v => { R = { etat: 'repos', rec: null, niveaux: [], s: 0, doigt: false, gauche: false }; if (v.duree >= V.DUREE_MIN && v.blob.size) { brouillon(ou).vocal = v; avis = v.duree >= V.DUREE_MAX - 1 ? '2 minutes, c\'est le maximum. Touche « Envoyer », puis fais-en un autre.' : ''; } majSaisie(); }
    });
    if (R.etat !== 'ouvre' || !ecranOuvert()) { await rec.arreter(); R.etat = 'repos'; return; } // écran quitté pendant la question de l'iPhone
    R.rec = rec; R.etat = 'enregistre'; await ecrireSansSuivi('microExplique', true); majVocal();
  } catch (x) { console.warn('[V2/Vocal]', x && x.name, x && x.message); R = { etat: 'repos', rec: null, niveaux: [], s: 0, doigt: false, gauche: false }; avis = V.erreurMicro(x); majSaisie(); }
}
async function finirVocal(envoyer) {
  if (R.etat === 'enregistre') {
    const v = await R.rec.arreter(); R = { etat: 'repos', rec: null, niveaux: [], s: 0, doigt: false, gauche: false };
    if (v.duree < V.DUREE_MIN || !v.blob.size) { avis = envoyer ? 'C\'était trop court. Touche le micro, parle, puis touche « Envoyer ».' : ''; majSaisie(); return; }
    B().vocal = v;
  } else if (R.etat !== 'repos') { R = { ...R, etat: 'repos', doigt: false }; }
  if (envoyer) return envoyerVocal();
  const b = B(), v = b.vocal; b.vocal = null; avis = ''; majSaisie();
  if (v) NAV.toast('Enregistrement supprimé', () => { b.vocal = v; majSaisie(); });
}
function majVocal() {
  const e = ecranOuvert(); if (!e) return;
  const z = e.querySelector('[data-msg-vocal]'), v = B().vocal, actif = R.etat !== 'repos' || !!v;
  e.querySelector('.msg-bas').classList.toggle('msg-bas--vocal', actif); z.hidden = !actif;
  if (!actif) { z.innerHTML = ''; return; }
  if (R.etat === 'explique') { z.innerHTML = `<div class="msg-vocal__mot">Pour envoyer ta voix, l'iPhone va demander le micro : touche « Autoriser ».</div><div class="duo"><button class="btn btn--secondaire" data-action="msg-micro-non">Plus tard</button><button class="btn btn--principal" data-action="msg-micro-oui">${icone('micro', 'cb-ico cb-ico--24')}Continuer</button></div>`; return; }
  if (R.etat === 'ouvre') { z.innerHTML = '<div class="msg-vocal__mot">Le micro s\'ouvre…</div>'; return; }
  z.innerHTML = `<div class="msg-vocal__haut"><span class="msg-vocal__point${v ? ' msg-vocal__point--fini' : ''}"></span><b data-vocal-temps>${V.minutes(v ? v.duree : R.s)}</b><div class="voc__onde" data-vocal-onde>${v ? V.barres(v.onde) : ''}</div></div>
    <div class="msg-vocal__glisse" ${R.doigt ? '' : 'hidden'}>Relâche pour envoyer · glisse à gauche pour annuler</div>
    <div class="duo" ${R.doigt ? 'hidden' : ''}><button class="btn btn--secondaire" data-action="msg-vocal-non">${icone('corbeille', 'cb-ico cb-ico--24')}<span>Supprimer l'enregistrement</span></button><button class="btn btn--principal" data-action="msg-vocal-oui">${icone('envoyer', 'cb-ico cb-ico--24')}Envoyer</button></div>`;
}
function peindreEnregistrement() {
  const t = document.querySelector('[data-vocal-temps]'), o = document.querySelector('[data-vocal-onde]'); if (!t || !o) return;
  t.textContent = V.minutes(R.s);
  o.innerHTML = R.niveaux.slice(-V.BARRES).map(n => `<i class="onde-${Math.min(9, Math.round(n * 9))}"></i>`).join('');
}
/** Le micro : toucher = commencer ; garder appuyé = relâcher pour envoyer, glisser à gauche pour annuler. */
function brancherMicro(m) {
  let x0 = 0, t0 = 0, appui = false;
  const bouge = e => { if (R.doigt && R.etat === 'enregistre' && x0 - e.clientX > 80) { finAppui(); R.doigt = false; finirVocal(false); } };
  const leve = () => lacher(false), coupe = () => lacher(true); // interrompu par l'iPhone : l'enregistrement continue, sans envoyer
  // écoutés sur la page entière : le bouton est caché par le bandeau d'enregistrement pendant que le doigt est dessus
  const finAppui = () => { appui = false; document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerup', leve); document.removeEventListener('pointercancel', coupe); };
  function lacher(annule) {
    finAppui(); const tenu = R.doigt; R.doigt = false;
    if (tenu && !annule && R.etat === 'enregistre' && performance.now() - t0 > 800 && R.s >= V.DUREE_MIN) finirVocal(true); else majVocal();
  }
  m.addEventListener('pointerdown', e => {
    if (e.button || appui) return; appui = true; x0 = e.clientX; t0 = performance.now(); R.doigt = false;
    document.addEventListener('pointermove', bouge); document.addEventListener('pointerup', leve); document.addEventListener('pointercancel', coupe);
    commencerVocal(); setTimeout(() => { if (appui && (R.etat === 'enregistre' || R.etat === 'ouvre')) { R.doigt = true; majVocal(); } }, 450);
  });
  m.addEventListener('contextmenu', e => e.preventDefault());
  m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); commencerVocal(); } });
}

// ---------- écouter ----------
function peindreLecture() {
  const S = V.L;
  for (const z of document.querySelectorAll('.msg-ecran [data-voc]')) {
    const moi = z.dataset.voc === S.id, x = M[z.dataset.id]; if (!x) continue;
    const etatZ = moi ? (S.attend ? 'attend' : S.joue ? 'joue' : 'pause') : '';
    if (z.dataset.etat !== etatZ) { z.dataset.etat = etatZ; z.querySelector('.voc__jouer').innerHTML = icone(etatZ === 'joue' ? 'pause' : etatZ === 'attend' ? 'frais' : 'lecture'); z.querySelector('.voc__jouer').setAttribute('aria-label', etatZ === 'joue' ? 'Pause' : `Écouter le message vocal, ${V.minutes(x.duree)}`); }
    const part = moi && x.duree ? Math.min(1, S.t / x.duree) : 0, n = Math.round(part * V.BARRES), o = z.querySelector('[data-voc-onde]');
    if (o.dataset.n !== String(n)) { o.dataset.n = n; o.setAttribute('aria-valuenow', Math.round(part * 100)); [...o.children].forEach((b, i) => b.classList.toggle('passe', i < n)); }
    z.querySelector('.voc__duree').textContent = V.minutes(moi && (S.joue || S.t) ? S.t : x.duree);
    z.querySelector('.voc__vitesse').textContent = V.nomVitesse();
    z.classList.toggle('voc--neuf', x.de !== quiId() && !L[`${z.dataset.id}|${quiId()}|ecoute`]);
  }
}
V.brancherLecture(() => peindreLecture());
async function ecouter(id) {
  const x = M[id]; if (!x || !x.audio) return;
  if (R.etat !== 'repos') return; // on n'écoute pas pendant qu'on enregistre
  const err = await V.lireOuPause(x.audio, x.duree, () => chercher('audio', x.audio));
  if (err) { NAV.toast(err.replace(/[^.]$/, '$&.')); return; }
  vocalEcoute(x.audio);
  const k = `${id}|${quiId()}|ecoute`;
  if (x.de !== quiId() && !L[k]) { const t = new Date().toISOString(); L = { ...L, [k]: t }; peindreLecture(); await changer('lus', v => { v[k] = t; }); pousser(); }
}

// ---------- appui long : le menu d'un message ----------
let appuiT = null, avaler = 0;
const fermerAppui = () => { clearTimeout(appuiT); appuiT = null; document.querySelector('.msg--appui')?.classList.remove('msg--appui'); };
function brancherAppuiLong(liste) {
  let x0 = 0, y0 = 0;
  liste.addEventListener('pointerdown', e => { avaler = 0; const m = e.target.closest('[data-msg]'); if (!m || e.button) return; x0 = e.clientX; y0 = e.clientY; fermerAppui(); m.classList.add('msg--appui'); appuiT = setTimeout(() => { fermerAppui(); avaler = performance.now(); menu(m.dataset.msg); }, 450); });
  liste.addEventListener('pointermove', e => { if (appuiT && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) fermerAppui(); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) liste.addEventListener(n, () => { if (avaler) avaler = performance.now(); fermerAppui(); });
  liste.addEventListener('click', e => { // le clic qui suit un appui long n'ouvre pas la fiche du produit sous le doigt
    if (avaler && performance.now() - avaler < 600) { avaler = 0; e.preventDefault(); e.stopPropagation(); return; } avaler = 0;
    const o = e.target.closest('[data-voc-onde]'), v = o && o.closest('[data-voc]'); if (v && v.dataset.voc === V.L.id) { const r = o.getBoundingClientRect(); V.allerA((e.clientX - r.left) / r.width); }
  }, true);
  liste.addEventListener('contextmenu', e => { const m = e.target.closest('[data-msg]'); if (!m) return; e.preventDefault(); fermerAppui(); menu(m.dataset.msg); }); // clic droit au Mac
  liste.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-msg]')) { e.preventDefault(); menu(e.target.dataset.msg); } });
}
const peutEffacer = x => !x.efface && (x.de === quiId() || (personne(quiId()) || {}).role === 'responsable');
function menu(id) {
  const x = M[id], e = ecranOuvert(); if (!x || !e) return;
  fermerMenu(); if (document.activeElement) document.activeElement.blur();
  const noms = l => l.map(nomDe).filter(Boolean).join(', '), lus = x.de === quiId() ? noms(lecteurs(x)) : '', ec = x.de === quiId() && x.audio ? noms(lecteurs(x, true)) : '';
  const l = (a, i, t, cls = 'btn--secondaire') => `<button class="btn ${cls}" data-action="${a}" data-id="${esc(id)}">${icone(i, 'cb-ico cb-ico--24')}<span>${t}</span></button>`;
  const z = document.createElement('div'); z.className = 'msg-menu'; z.dataset.action = 'msg-menu-fermer';
  z.innerHTML = `<div class="msg-menu__boite" role="dialog" aria-label="Que faire de ce message ?">
    <div class="msg-menu__quoi"><b>${esc(x.de === quiId() ? 'Toi' : x.deNom || nomDe(x.de))}</b> · ${esc(resume(x).slice(0, 80))}${lus ? `<small>Lu par ${esc(lus)}</small>` : ''}${ec ? `<small>Écouté par ${esc(ec)}</small>` : ''}</div>
    ${x.efface ? '' : l('msg-repondre', 'repondre', 'Répondre')}
    ${x.texte && !x.efface ? l('msg-copier', 'copier', 'Copier') : ''}
    ${x.efface ? '' : `<a class="btn btn--secondaire" href="https://wa.me/?text=${encodeURIComponent(texteWhatsApp(x))}" target="_blank" rel="noopener">${icone('message', 'cb-ico cb-ico--24')}<span>Envoyer aussi sur WhatsApp</span></a>`}
    ${l('msg-effacer-moi', 'corbeille', 'Supprimer pour moi')}
    ${peutEffacer(x) ? l('msg-effacer-tous', 'corbeille', 'Supprimer pour tout le monde', 'btn--danger') : ''}
    <button class="btn btn--discret" data-action="msg-menu-fermer">Fermer</button></div>`;
  z.querySelector('.msg-menu__boite').addEventListener('click', k => { if (!k.target.closest('[data-action]:not(.msg-menu)')) k.stopPropagation(); });
  z.querySelector('a')?.addEventListener('click', () => setTimeout(fermerMenu, 100));
  e.appendChild(z);
}
const fermerMenu = () => document.querySelector('.msg-menu')?.remove();

/** Pour tout le monde : le contenu est remplacé par une marque datée ; chaque téléphone affiche « Message supprimé ».
 *  La photo ou le vocal est vidé par le script dès que « Annuler » n'est plus possible (et au plus tard au déclencheur de 15 minutes). */
async function effacerPourTous(id) {
  const x = M[id]; if (!x || !peutEffacer(x)) return;
  if (x.audio && V.L.id === x.audio) V.arreterLecture();
  const medias = [x.photo && 'photo-' + x.photo, x.audio && 'audio-' + x.audio].filter(Boolean), marque = Date.now();
  const n = { de: x.de, deNom: x.deNom, a: x.a, aNom: x.aNom, t: x.t, efface: { par: quiNom(), id: quiId(), t: marque } };
  if (medias.length) n.vider = medias;
  const vide = medias.length ? setTimeout(async () => { for (const m of medias) await oublierMedia(m.slice(0, 5), m.slice(6)); try { await synchroniser(); await appel('mediaVider'); } catch (e) { /* le déclencheur du script le fera */ } }, ANNULER_MS + 1500) : null;
  NAV.toast('Message supprimé pour tout le monde', async () => {
    clearTimeout(vide);
    for (const m of medias) { const v = await local(m.slice(0, 5), m.slice(6)); if (v) { PREPARES.add(m.slice(6)); await ajouterMedia(m.slice(0, 5), m.slice(6), v); } } // renvoyé si besoin : il n'était peut-être pas encore parti
    const fini = poser(id, { ...x, retabli: marque }); for (const m of medias) PREPARES.delete(m.slice(6)); await fini;
  });
  await poser(id, n);
}
async function effacerPourMoi(id) {
  CACHES = { ...CACHES, [id]: new Date().toISOString() };
  const lim = new Date(Date.now() - JOURS * 864e5).toISOString(); for (const k of Object.keys(CACHES)) if (CACHES[k] < lim) delete CACHES[k];
  if (M[id] && M[id].audio && V.L.id === M[id].audio) V.arreterLecture();
  majFil(); await ecrireSansSuivi('messagesCaches', CACHES);
  NAV.toast('Message supprimé sur ce téléphone', async () => { const c = { ...CACHES }; delete c[id]; CACHES = c; await ecrireSansSuivi('messagesCaches', CACHES); majFil(); });
}
/** Les photos et vocaux des messages supprimés par d'autres quittent aussi ce téléphone. */
const oublies = new Set();
function oublierEffaces() { for (const x of Object.values(M)) if (x.efface && x.vider && Date.now() - x.efface.t > 10000) for (const m of x.vider) if (/^(photo|audio)-/.test(m) && !oublies.has(m)) { oublies.add(m); oublierMedia(m.slice(0, 5), m.slice(6)); } }

// ---------- synchronisation : toutes les 5 s tant que l'écran sert, sinon toutes les 15 s ----------
// Quota Apps Script : 20 000 appels par jour pour tout le magasin. Le rythme de 5 s s'arrête 2 minutes après le dernier geste ou le
// dernier message reçu, et au bout de 1 000 passages en plus par jour et par téléphone (environ 2 h de conversation) : ensuite, 15 s.
const RAPIDE_MS = 120000, RAPIDES_PAR_JOUR = 1000;
let activite = 0, rapide = { jour: '', n: 0 };
presser(() => {
  if (!ecranOuvert() || performance.now() - activite > RAPIDE_MS) return false;
  const j = new Date().toDateString(); if (rapide.jour !== j) rapide = { jour: j, n: 0 };
  if (rapide.n >= RAPIDES_PAR_JOUR) return false;
  rapide.n++; if (rapide.n % 10 === 0) ecrireSansSuivi('msgRapide', rapide);
  return true;
});
surSynchro(() => { oublierEffaces(); majFil(); });
// on quitte l'écran : la lecture s'arrête ; un enregistrement en cours est gardé, prêt à envoyer au retour
new MutationObserver(() => { if (ecranOuvert()) return; if (V.L.id) V.arreterLecture(); if (R.etat === 'enregistre') { const b = B(); R.rec.arreter().then(v => { if (v.duree >= V.DUREE_MIN) b.vocal = v; }); } if (R.etat !== 'ouvre') R = { etat: 'repos', rec: null, niveaux: [], s: 0, doigt: false, gauche: false }; else R.etat = 'repos'; }).observe(document.getElementById('app'), { childList: true });

/** Une notification touchée : sa conversation s'ouvre (le fil Magasin si la personne n'existe plus). Un vocal en cours n'est pas coupé. */
export async function ouvrirFil(f, nav) {
  if (!estAdmin() || R.etat !== 'repos') return;
  fil = f === MAGASIN || personne(f) ? f : MAGASIN; plus = false; await ecranMessages(nav); synchroniser().catch(() => { });
}
export async function actionMessages(a, b, nav) {
  if (a !== 'messages' && !a.startsWith('msg-')) return false;
  NAV = nav; const id = b.dataset.id;
  if (a === 'messages') { fil = MAGASIN; plus = false; await ecranMessages(nav); return true; }
  if (!ecranOuvert()) return true;
  if (/^msg-(repondre|copier|effacer|menu)/.test(a)) fermerMenu();
  if (a === 'msg-fil') { if (R.etat !== 'repos') return true; fil = b.dataset.f; plus = false; await ecranMessages(nav); document.querySelector('.msg-fil--actif')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  else if (a === 'msg-avant') { const c = corps(), h = c.scrollHeight; pages++; colle = false; majFil(); c.scrollTop += c.scrollHeight - h; }
  else if (a === 'msg-descendre') { colle = true; enBas(); }
  else if (a === 'msg-plus') { plus = !plus; avis = ''; majSaisie(); }
  else if (a === 'msg-sans-produit') { B().produit = null; majSaisie(); }
  else if (a === 'msg-sans-photo') { B().photo = null; majSaisie(); }
  else if (a === 'msg-sans-rep') { B().rep = ''; majSaisie(); }
  else if (a === 'msg-produit') {
    if (!Object.keys(etat.produits).length) { avis = 'Charge d\'abord les produits.'; majSaisie(); return true; }
    plus = false;
    ouvrirScanner({ mode: 'magasin', titre: 'Scanne le produit à joindre', onCode: c => { const o = trouver(c); B().produit = { e: o ? o.e : c, lib: o ? o.lib : c }; ecranMessages(nav); return { ok: true, txt: c }; }, onFermer: () => ecranMessages(nav) });
  }
  else if (a === 'msg-envoyer') await envoyerTexte();
  else if (a === 'msg-annuler') { const n = annulable; annulable = null; clearTimeout(minuteurAnnuler); if (n) { n.remettre(); await retirer(n.id); majSaisie(true); } }
  else if (a === 'msg-micro-oui') await ouvrirMicro();
  else if (a === 'msg-micro-non') { R.etat = 'repos'; majSaisie(); }
  else if (a === 'msg-vocal-oui') await finirVocal(true);
  else if (a === 'msg-vocal-non') await finirVocal(false);
  else if (a === 'msg-vocal') await ecouter(id);
  else if (a === 'msg-vitesse') { V.vitesseSuivante(); peindreLecture(); await ecrireSansSuivi('vitesseVocal', V.L.vitesse); }
  else if (a === 'msg-repondre') { B().rep = id; avis = ''; majSaisie(); if (!B().vocal) document.getElementById('msg-texte')?.focus(); }
  else if (a === 'msg-copier') { try { await navigator.clipboard.writeText(M[id].texte); nav.toast('Texte copié'); } catch (x) { nav.toast('La copie n\'a pas marché sur cet appareil.'); } }
  else if (a === 'msg-effacer-moi') await effacerPourMoi(id);
  else if (a === 'msg-effacer-tous') await effacerPourTous(id);
  else if (a === 'msg-aller') { const z = document.querySelector(`.msg-ecran [data-msg="${CSS.escape(id)}"]`); if (z) { colle = false; z.scrollIntoView({ block: 'center', behavior: 'smooth' }); z.classList.add('msg--montre'); setTimeout(() => z.classList.remove('msg--montre'), 1500); } else nav.toast('Ce message est plus ancien.'); }
  else if (a === 'msg-fait') {
    const x = M[id]; if (!x || x.efface) return true;
    const avant = x.fait, avec = f => { const n = { ...(M[id] || x) }; delete n.fait; if (f) n.fait = f; return n; };
    nav.toast(avant ? 'Remis à faire' : 'Marqué fait', () => poser(id, avec(avant)));
    await poser(id, avec(avant ? null : { par: quiNom(), t: new Date().toISOString() }));
  }
  return true;
}

/** Session 15 : un message écrit par l'appli elle-même (« Signaler une erreur de traduction » dans l'Aide), au responsable s'il est
 *  dans les personnes du magasin, sinon dans le fil Magasin. Renvoie le destinataire et de quoi annuler. */
export async function envoyerAuResponsable(texte) {
  if (!estAdmin()) return null;
  const r = personnes().find(p => p.role === 'responsable' && p.id !== quiId());
  const id = nouvelId();
  await poser(id, { de: quiId(), deNom: quiNom(), a: r ? r.id : MAGASIN, aNom: r ? r.prenom : 'Magasin', texte: String(texte).slice(0, 1000), t: new Date().toISOString() });
  return { a: r ? r.prenom : 'Magasin', defaire: () => retirer(id) };
}
