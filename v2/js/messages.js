// Messages entre les téléphones du magasin (version 12) : un fil commun « Magasin » et des messages à une personne.
// Texte, produit joint (carte qui ouvre la fiche), photo réduite (800 px, JPEG, rangée dans un fichier JSON de APPLI V2),
// « à faire » confié à quelqu'un avec une case « Fait ». Lu / non lu par personne. Messages gardés 90 jours.
// Pas de notification quand l'appli est fermée : Apps Script ne sait pas envoyer de Web Push. À la place : pastille sur la tuile,
// bandeau à l'ouverture, et « Envoyer aussi sur WhatsApp ».
import { lire, ecrire, ecrireSansSuivi, etat, trouver } from './donnees.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { ouvrirScanner } from './moteur/scan.js';
import { appel, estAdmin } from './drive.js';
import { quiId, quiNom, utilisateur, personnes, nomDe } from './qui.js';
import { pastille } from './synchro.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const JOURS = 90, MAGASIN = 'magasin';
let M = {}, L = {};             // messages ; lectures : `${id}|${personne}` -> date
let fil = MAGASIN;
const B = { texte: '', produit: null, photo: null, tache: false, pour: '' }; // brouillon
const hasard = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

export async function chargerMessages() { M = await lire('messages', {}); L = await lire('lus', {}); }
const recents = () => { const lim = new Date(Date.now() - JOURS * 864e5).toISOString(); return Object.entries(M).map(([id, x]) => ({ id, ...x })).filter(x => x.t >= lim).sort((a, b) => a.t.localeCompare(b.t)); };
const pourMoi = x => x.a === MAGASIN || x.a === quiId() || x.de === quiId();
const duFil = (x, f) => f === MAGASIN ? x.a === MAGASIN : (x.de === quiId() && x.a === f) || (x.de === f && x.a === quiId());
const estLu = x => x.de === quiId() || !!L[`${x.id}|${quiId()}`];
export const nonLus = (f = null) => recents().filter(x => pourMoi(x) && !estLu(x) && (!f || duFil(x, f))).length;
/** Grand écran : les derniers messages pas encore lus (les plus récents d'abord). */
export const apercuNonLus = (n = 4) => recents().filter(x => pourMoi(x) && !estLu(x)).reverse().slice(0, n).map(x => ({ deNom: x.deNom || nomDe(x.de), texte: x.texte, lib: x.lib, t: x.t }));
export const tachesPourMoi = () => recents().filter(x => x.tache && !x.fait && (x.tache.pour === quiId() || !x.tache.pour)).length;

/** Tuile de l'accueil, avec le nombre de messages non lus. */
export function tuileMessages() {
  if (!estAdmin()) return '';
  const n = nonLus(), t = tachesPourMoi();
  return `<button class="tuile tuile--messages" data-action="messages">${icone('message')}<div><b>Messages${n ? ` <em class="msg-pastille" aria-label="${n} non lus">${n}</em>` : ''}</b><span>${n ? `${n} nouveau${n > 1 ? 'x' : ''}` : 'Le fil du magasin'}${t ? ` · ${t} à faire` : ''}</span></div></button>`;
}
/** Petit bandeau à l'ouverture de l'appli quand des messages attendent. */
export function bandeauMessages() {
  const n = nonLus(); if (!n || !estAdmin()) return '';
  const dernier = recents().filter(x => pourMoi(x) && !estLu(x)).pop();
  return `<button class="bandeau msg-bandeau" data-action="messages" style="width:100%;border:0;font:inherit;text-align:left">${icone('message', 'cb-ico cb-ico--24')}<span><b>${n} message${n > 1 ? 's' : ''} pas encore lu${n > 1 ? 's' : ''}</b>${dernier ? ` · ${esc(dernier.deNom || nomDe(dernier.de))} : ${esc(String(dernier.texte || (dernier.lib ? joli(dernier.lib) : 'photo')).slice(0, 60))}` : ''}</span></button>`;
}

const heure = iso => { const d = new Date(iso), auj = new Date().toDateString() === d.toDateString(); return (auj ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ') + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
const texteWhatsApp = x => [x.tache ? `À faire${x.tache.pourNom ? ' (' + x.tache.pourNom + ')' : ''} :` : '', x.texte || '', x.lib ? `Produit : ${joli(x.lib)}${x.e ? ' (' + x.e + ')' : ''}` : '', `— ${x.deNom || ''}`].filter(Boolean).join('\n');

function bulle(x) {
  const moi = x.de === quiId(), o = x.e ? trouver(x.e) : null;
  return `<div class="msg ${moi ? 'msg--moi' : ''}" data-msg="${esc(x.id)}">
    <div class="msg__qui">${esc(moi ? 'Toi' : x.deNom || nomDe(x.de))}${fil === MAGASIN && x.a !== MAGASIN ? ` → ${esc(x.aNom || nomDe(x.a))}` : ''} · ${esc(heure(x.t))}</div>
    ${x.tache ? `<div class="msg__tache">${icone(x.fait ? 'check' : 'alerte', 'cb-ico cb-ico--24')}<span>À faire${x.tache.pourNom ? ` par ${esc(x.tache.pourNom)}` : ''}${x.fait ? ` · fait par ${esc(x.fait.par)} ${esc(heure(x.fait.t))}` : ''}</span></div>` : ''}
    ${x.texte ? `<div class="msg__texte">${esc(x.texte)}</div>` : ''}
    ${x.e ? `<button class="msg__produit" data-action="ouvrir-fiche" data-e="${esc(x.e)}">${icone('etiquette', 'cb-ico cb-ico--24')}<span><b>${esc(joli((o && o.lib) || x.lib || x.e))}</b><small>${o ? (o.prix != null ? euros(o.prix) : 'Prix à définir') : 'pas dans les produits chargés'} · ${esc(x.e)}</small></span></button>` : ''}
    ${x.photo ? `<div class="msg__photo" data-photo="${esc(x.photo)}"><span class="note">Photo…</span></div>` : ''}
    <div class="msg__actions">
      ${x.tache ? `<button class="btn ${x.fait ? 'btn--discret' : 'btn--secondaire'}" data-action="msg-fait" data-id="${esc(x.id)}">${x.fait ? 'Pas encore fait' : 'Fait'}</button>` : ''}
      <a class="btn btn--discret" href="https://wa.me/?text=${encodeURIComponent(texteWhatsApp(x))}" target="_blank" rel="noopener">Envoyer aussi sur WhatsApp</a>
    </div></div>`;
}

export async function ecranMessages(nav, message = '') {
  const tous = recents(), ici = tous.filter(x => duFil(x, fil)), moi = quiId(), gens = personnes().filter(p => p.id !== moi);
  const nomFil = fil === MAGASIN ? 'Magasin' : nomDe(fil) || 'Message';
  const st = document.querySelector('[data-ecran="messages"] .scr__corps');
  nav.afficher(`<div class="scr cb" data-ecran="messages">${barreMode('magasin', 'Messages', true)}
  <div class="scr__corps">
    <div class="accueil__haut"><h1 class="titre-1">Messages</h1>${pastille()}</div>
    ${!utilisateur() ? `<button class="bandeau bandeau--alerte" data-action="qui" style="width:100%;border:0;font:inherit;text-align:left">${icone('personne', 'cb-ico cb-ico--24')}<span>Choisis qui tu es : tes messages porteront ton prénom.</span></button>` : ''}
    ${message ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>${esc(message)}</span></div>` : ''}
    <div class="msg-fils" role="tablist">
      <button class="msg-fil ${fil === MAGASIN ? 'msg-fil--actif' : ''}" data-action="msg-fil" data-f="${MAGASIN}" role="tab">Magasin${nonLus(MAGASIN) ? ` (${nonLus(MAGASIN)})` : ''}</button>
      ${gens.map(p => `<button class="msg-fil ${fil === p.id ? 'msg-fil--actif' : ''}" data-action="msg-fil" data-f="${esc(p.id)}" role="tab">${esc(p.prenom)}${nonLus(p.id) ? ` (${nonLus(p.id)})` : ''}</button>`).join('')}
    </div>
    <div class="msg-liste">${ici.map(bulle).join('') || `<div class="carte"><div class="note">${fil === MAGASIN ? 'Aucun message dans le fil du magasin pour l\'instant.' : `Aucun message avec ${esc(nomFil)}.`}</div></div>`}</div>
    <div class="carte msg-ecrire" style="display:grid;gap:12px">
      <label class="fort" for="msg-texte">${fil === MAGASIN ? 'Écrire à tout le magasin' : `Écrire à ${esc(nomFil)}`}</label>
      <textarea class="champ" id="msg-texte" rows="3" maxlength="1000" placeholder="Ton message">${esc(B.texte)}</textarea>
      ${B.produit ? `<div class="msg__produit msg__produit--joint">${icone('etiquette', 'cb-ico cb-ico--24')}<span><b>${esc(joli(B.produit.lib))}</b><small>${esc(B.produit.e)}</small></span><button class="btn btn--discret" data-action="msg-sans-produit">Retirer</button></div>` : ''}
      ${B.photo ? `<div class="msg__photo"><img src="data:image/jpeg;base64,${B.photo.jpeg}" alt="Photo jointe"><button class="btn btn--discret" data-action="msg-sans-photo">Retirer la photo</button></div>` : ''}
      <div class="duo">
        <button class="btn btn--secondaire" data-action="msg-produit">${icone('scan', 'cb-ico cb-ico--24')}Joindre un produit</button>
        <label class="btn btn--secondaire">${icone('photo', 'cb-ico cb-ico--24')}Joindre une photo<input type="file" accept="image/*" hidden data-msg-photo></label>
      </div>
      <label class="msg-case"><input type="checkbox" data-msg-tache ${B.tache ? 'checked' : ''}><span>C'est une chose à faire</span></label>
      ${B.tache ? `<label class="fort" for="msg-pour">Pour qui ?</label><select class="champ" id="msg-pour"><option value="">N'importe qui</option>${personnes().map(p => `<option value="${esc(p.id)}" ${B.pour === p.id || (!B.pour && fil === p.id) ? 'selected' : ''}>${esc(p.prenom)}</option>`).join('')}</select>` : ''}
    </div>
    <details class="note"><summary style="min-height:48px;display:flex;align-items:center">Et quand l'appli est fermée ?</summary>
      <div>Le téléphone ne sonne pas : le Drive du magasin (Apps Script) ne sait pas envoyer de notifications. Les nouveaux messages apparaissent dès qu'on ouvre l'appli (nombre sur la tuile, bandeau sur l'accueil), et toutes les 15 secondes quand elle est ouverte. Pour un message urgent, touche « Envoyer aussi sur WhatsApp ». Les messages et les photos sont gardés 90 jours.</div></details>
  </div>
  <div class="scr__bas"><button class="btn btn--principal" data-action="msg-envoyer">${icone('message')}Envoyer</button>
  <button class="btn btn--discret" data-action="accueil">Retour</button></div></div>`, 'messages');
  const corps = document.querySelector('[data-ecran="messages"] .scr__corps');
  const liste = corps && corps.querySelector('.msg-liste');
  if (liste && liste.lastElementChild && !st) liste.lastElementChild.scrollIntoView({ block: 'end' });
  else if (st && corps) corps.scrollTop = st.scrollTop;
  brancher(nav);
  await marquerLus(ici);
  montrerPhotos();
}

function brancher(nav) {
  const app = document.getElementById('app');
  const t = app.querySelector('#msg-texte'); if (t) t.oninput = () => { B.texte = t.value; };
  const c = app.querySelector('[data-msg-tache]'); if (c) c.onchange = () => { B.tache = c.checked; ecranMessages(nav); };
  const s = app.querySelector('#msg-pour'); if (s) s.onchange = () => { B.pour = s.value; };
  const f = app.querySelector('[data-msg-photo]');
  if (f) f.onchange = async () => {
    const fichier = f.files[0]; f.value = ''; if (!fichier) return;
    try { B.photo = { id: hasard(), jpeg: await reduire(fichier) }; ecranMessages(nav); }
    catch (x) { ecranMessages(nav, `Photo illisible : ${x.message}.`); }
  };
}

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

async function marquerLus(ici) {
  const moi = quiId(), nouveaux = ici.filter(x => x.de !== moi && !L[`${x.id}|${moi}`]);
  if (!nouveaux.length) return;
  const t = new Date().toISOString(); L = { ...L }; for (const x of nouveaux) L[`${x.id}|${moi}`] = t;
  await ecrire('lus', L);
}

// ---------- photos : envoyées au Drive dès qu'il y a du réseau, gardées sur le téléphone pour l'affichage ----------
const VUES = new Map();
async function photoLocale(id) { if (VUES.has(id)) return VUES.get(id); const j = await lire('photo:' + id, null); if (j) VUES.set(id, j); return j; }
async function montrerPhotos() {
  for (const z of document.querySelectorAll('[data-photo]')) {
    const id = z.dataset.photo; let j = await photoLocale(id);
    if (!j && navigator.onLine) { try { const r = await appel('photoLire', { id }); if (r && r.ok) { j = r.jpeg; VUES.set(id, j); await ecrireSansSuivi('photo:' + id, j); } else if (r && r.erreur) { z.innerHTML = `<span class="note">${esc(r.erreur)}</span>`; continue; } } catch (x) { } }
    if (!document.body.contains(z)) continue;
    z.innerHTML = j ? `<img src="data:image/jpeg;base64,${j}" alt="Photo du message" loading="lazy">` : '<span class="note">Photo pas encore arrivée (réseau).</span>';
  }
}
let envoiPhotos = false;
export async function envoyerPhotosEnAttente() {
  if (envoiPhotos || !navigator.onLine || !estAdmin()) return;
  envoiPhotos = true;
  try {
    const A = await lire('photosAEnvoyer', []);
    const reste = [];
    for (const id of A) { const j = await photoLocale(id); if (!j) continue; try { const r = await appel('photoEcrire', { id, jpeg: j }); if (!r || !r.ok) reste.push(id); } catch (x) { reste.push(id); } }
    if (reste.length !== A.length) await ecrireSansSuivi('photosAEnvoyer', reste);
  } finally { envoiPhotos = false; }
}

export async function actionMessages(a, b, nav) {
  if (a !== 'messages' && !a.startsWith('msg-')) return false;
  if (a === 'messages') { await ecranMessages(nav); return true; }
  if (a === 'msg-fil') { fil = b.dataset.f; B.pour = ''; await ecranMessages(nav); return true; }
  if (a === 'msg-sans-produit') { B.produit = null; await ecranMessages(nav); return true; }
  if (a === 'msg-sans-photo') { B.photo = null; await ecranMessages(nav); return true; }
  if (a === 'msg-produit') {
    if (!Object.keys(etat.produits).length) { await ecranMessages(nav, 'Charge d\'abord les produits.'); return true; }
    ouvrirScanner({ mode: 'magasin', titre: 'Scanne le produit à joindre', onCode: c => { const o = trouver(c); B.produit = { e: o ? o.e : c, lib: o ? o.lib : c }; ecranMessages(nav); return { ok: true, txt: c }; }, onFermer: () => ecranMessages(nav) });
    return true;
  }
  if (a === 'msg-envoyer') {
    const texte = (document.getElementById('msg-texte')?.value || B.texte || '').trim().slice(0, 1000);
    if (!texte && !B.produit && !B.photo) { await ecranMessages(nav, 'Écris un message, ou joins un produit ou une photo.'); return true; }
    const id = 'm-' + Date.now().toString(36) + '-' + hasard().slice(0, 6), pour = B.tache ? (document.getElementById('msg-pour')?.value ?? B.pour) : '';
    const x = { de: quiId(), deNom: quiNom(), a: fil, aNom: fil === MAGASIN ? 'Magasin' : nomDe(fil), texte, t: new Date().toISOString() };
    if (B.produit) { x.e = B.produit.e; x.lib = B.produit.lib; }
    if (B.photo) { x.photo = B.photo.id; VUES.set(B.photo.id, B.photo.jpeg); await ecrireSansSuivi('photo:' + B.photo.id, B.photo.jpeg); await ecrireSansSuivi('photosAEnvoyer', [...(await lire('photosAEnvoyer', [])), B.photo.id]); }
    if (B.tache) x.tache = { pour, pourNom: pour ? nomDe(pour) : '' };
    M = { ...M, [id]: x }; await ecrire('messages', M);
    const brouillon = { ...B }; Object.assign(B, { texte: '', produit: null, photo: null, tache: false, pour: '' });
    await ecranMessages(nav); envoyerPhotosEnAttente();
    nav.toast('Message envoyé', async () => { const Q = { ...M }; delete Q[id]; M = Q; await ecrire('messages', M); Object.assign(B, brouillon); await ecranMessages(nav); });
    return true;
  }
  if (a === 'msg-fait') {
    const id = b.dataset.id, x = M[id]; if (!x) return true;
    const avant = x.fait;
    M = { ...M, [id]: { ...x, fait: avant ? undefined : { par: quiNom(), t: new Date().toISOString() } } };
    if (!M[id].fait) delete M[id].fait;
    await ecrire('messages', M); await ecranMessages(nav);
    nav.toast(avant ? 'Remis à faire' : 'Marqué fait', async () => { M = { ...M, [id]: { ...M[id], ...(avant ? { fait: avant } : {}) } }; if (!avant) delete M[id].fait; await ecrire('messages', M); await ecranMessages(nav); });
    return true;
  }
  return false;
}

/** Session 15 : un message écrit par l'appli elle-même (« Signaler une erreur de traduction » dans l'Aide), au responsable s'il est
 *  dans les personnes du magasin, sinon dans le fil Magasin. Renvoie le destinataire et de quoi annuler. */
export async function envoyerAuResponsable(texte) {
  if (!estAdmin()) return null;
  const r = personnes().find(p => p.role === 'responsable' && p.id !== quiId());
  const a = r ? r.id : MAGASIN;
  const id = 'm-' + Date.now().toString(36) + '-' + hasard().slice(0, 6);
  M = { ...M, [id]: { de: quiId(), deNom: quiNom(), a, aNom: r ? r.prenom : 'Magasin', texte: String(texte).slice(0, 1000), t: new Date().toISOString() } };
  await ecrire('messages', M);
  return { a: r ? r.prenom : 'Magasin', defaire: async () => { const Q = { ...M }; delete Q[id]; M = Q; await ecrire('messages', M); } };
}
