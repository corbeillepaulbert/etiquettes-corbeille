// Notifications (script version 14) : le téléphone sonne quand un message ou une tâche arrive, même PILOT fermé (Web Push).
// Chemin : le script du Drive prévient le relais « pilot-notif » (notif-worker/), qui chiffre et passe par Apple (ou Google) ;
// v2/sw.js affiche la notification. Ici : activer, désactiver et tester dans Réglages, la pastille de l'icône, et le dialogue avec sw.js.
// Sur iPhone et iPad, il faut iOS 16.4 ou plus et PILOT ouvert depuis l'icône de l'écran d'accueil (règle d'Apple).
import { lire, ecrireSansSuivi } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { icone } from './icones.js';
import { quiId, siChoix } from './qui.js';
import { surSynchro, synchroniser } from './synchro.js';
import { nonLus, filOuvert } from './messages.js';
import { estGrand } from './grand-ecran.js';
import { remplirAppareils } from './appareils.js';

let E = { actif: false, texte: true }; // ce téléphone : { actif, texte, endpoint, personne, t } ; jamais partagé
let S = null;                          // dernière réponse du script : { configure, raison, cle }
let avis = '', enCours = '', NAV = null;

const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const depuisIcone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ici = t => (estGrand() ? t.replace('ce téléphone', 'cet appareil') : t);
/** Pourquoi ce téléphone ne peut pas recevoir de notifications, ou '' s'il peut. */
function empeche() {
  if (iPhone() && !depuisIcone()) return 'Ouvre PILOT depuis son icône sur l\'écran d\'accueil : l\'iPhone n\'accepte pas les notifications dans Safari. Pas encore d\'icône ? Dans Safari, touche Partager, puis « Sur l\'écran d\'accueil ».';
  if (!possible()) return iPhone() ? 'L\'iPhone est trop ancien : il faut iOS 16.4 ou plus. Va dans Réglages de l\'iPhone › Général › Mise à jour logicielle, puis réessaie.' : 'Ce navigateur ne sait pas recevoir de notifications.';
  if (Notification.permission === 'denied') return iPhone() ? 'Les notifications sont refusées. Va dans Réglages de l\'iPhone › Notifications › PILOT, active « Autoriser les notifications », puis reviens ici.' : 'Les notifications sont refusées dans ce navigateur. Autorise-les dans ses réglages, puis reviens ici.';
  return '';
}
const RAISONS = {
  script: 'le script du Drive doit passer en version 14.', url: 'il manque la propriété NOTIF_URL dans le script du Drive.', cle: 'il manque la propriété NOTIF_CLE dans le script du Drive.',
  courte: 'la phrase NOTIF_CLE du script fait moins de 24 caractères.', 'cle-relais': 'il manque le secret NOTIF_CLE chez Cloudflare (24 caractères au moins).',
  'cle-differente': 'la phrase NOTIF_CLE n\'est pas la même dans le script et chez Cloudflare.', autorisation: 'exécute installer() dans le script du Drive et accepte « Se connecter à un service externe ».', relais: 'le relais ne répond pas. Vérifie l\'adresse NOTIF_URL.'
};

// ---------- l'abonnement du téléphone ----------
const garder = v => { E = v; return ecrireSansSuivi('notif', E); };
const octets = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const enregistrement = () => Promise.race([navigator.serviceWorker.ready, new Promise((r, j) => setTimeout(() => j(new Error('PILOT n\'est pas encore prêt, ferme-le et rouvre-le')), 8000))]);
const memeCle = (s, cle) => { const k = s.options && s.options.applicationServerKey; return !k || btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === cle; };
async function abonnement(cle) {
  const r = await enregistrement(); let s = await r.pushManager.getSubscription();
  if (s && cle && !memeCle(s, cle)) { await s.unsubscribe(); s = null; } // le relais a changé de clés
  return s || (cle ? r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(cle) }) : null);
}
async function declarer(s, texte = E.texte) {
  const personne = quiId(), r = await appel('notifAbonner', { abonnement: s.toJSON(), personne, texte });
  if (!r || !r.ok) throw new Error((r && r.erreur) || 'le Drive refuse');
  await garder({ actif: true, texte, endpoint: s.endpoint, personne, t: Date.now() });
}
async function activer() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error(Notification.permission === 'denied' ? '' : 'Tu n\'as pas répondu « Autoriser ». Réessaie quand tu veux.');
  await declarer(await abonnement(S.cle));
}
async function desactiver() {
  const r = await appel('notifDesabonner'); if (!r || !r.ok) throw new Error((r && r.erreur) || 'le Drive refuse');
  await oublierIci();
}
async function oublierIci() {
  await garder({ actif: false, texte: E.texte });
  try { const s = await abonnement(''); if (s) await s.unsubscribe(); } catch (x) { }
}
/** « Délier cet appareil » ou appareil coupé : ce téléphone ne sonne plus. */
export async function arreterNotifications(prevenir = true) {
  if (!E.actif) return;
  if (prevenir) { try { await appel('notifDesabonner'); } catch (x) { } }
  await oublierIci(); badge(0);
}
/** À l'ouverture et quand la personne change : le script garde le bon abonnement et le bon prénom. Une fois par jour au moins, au cas où
 *  l'iPhone aurait renouvelé l'abonnement ou le script l'aurait retiré. */
async function verifier() {
  if (!E.actif || !estAdmin() || !possible() || Notification.permission !== 'granted' || !navigator.onLine) return;
  try {
    let s = await abonnement('');
    if (!s) { const r = await appel('notifEtat'); if (!r || !r.configure) return; S = r; s = await abonnement(r.cle); }
    if (s.endpoint !== E.endpoint || quiId() !== E.personne || Date.now() - (E.t || 0) > 864e5) await declarer(s);
  } catch (x) { console.warn('[V2/Notifications]', x.message); }
}

// ---------- Réglages › Notifications ----------
export const blocNotifications = () => `<div class="carte" id="bloc-notif" style="display:grid;gap:12px"><div class="titre-3">Notifications</div><div data-notif style="display:grid;gap:12px"></div></div>`;
const bandeau = (t, type = 'alerte', i = 'info') => `<div class="bandeau bandeau--${type}" role="status">${icone(i, 'cb-ico cb-ico--24')}<span>${t}</span></div>`;
function peindre() {
  const z = document.querySelector('[data-notif]'); if (!z) return;
  const non = empeche(), actif = E.actif && !non, pasPret = S && !S.configure;
  z.innerHTML = `<div class="note">${ici('Ce téléphone sonne quand un message ou une tâche arrive, même si PILOT est fermé.').replace('Ce téléphone', estGrand() ? 'Cet appareil' : 'Ce téléphone')}</div>
    ${non ? bandeau(non) : actif ? `<div class="bandeau" style="background:var(--succes-fond);color:var(--succes)">${icone('check', 'cb-ico cb-ico--24')}<span>${ici('Activées sur ce téléphone')}</span></div>` : ''}
    ${pasPret ? bandeau(S.raison === 'reseau' ? 'Pas de réseau : réessaie plus tard.' : `Notifications pas encore configurées : ${RAISONS[S.raison] || RAISONS.relais}`) : !S ? '<div class="note">Je regarde si tout est prêt…</div>' : ''}
    ${avis ? bandeau(avis) : ''}
    ${!non && !actif && S && S.configure ? `<button class="btn btn--principal" data-action="notif-activer" ${enCours ? 'disabled' : ''}>${icone('cloche')}${enCours || ici('Activer les notifications sur ce téléphone')}</button>` : ''}
    ${actif ? `${S && S.configure ? `<button class="btn btn--principal" data-action="notif-tester" ${enCours ? 'disabled' : ''}>${icone('cloche')}${enCours || 'Envoyer une notification de test'}</button>` : ''}
      <label class="msg-case"><input type="checkbox" data-notif-texte ${E.texte ? 'checked' : ''}><span>Montrer le texte dans la notification</span></label>
      <div class="note">Décoché, l'écran verrouillé montre le prénom et « Nouveau message », sans le texte.</div>
      <button class="btn btn--discret" data-action="notif-desactiver">${ici('Désactiver sur ce téléphone')}</button>` : ''}`;
  const c = z.querySelector('[data-notif-texte]'); if (c) c.onchange = () => choisirTexte(c.checked);
}
/** Chargé après l'affichage des Réglages. */
export async function remplirNotifications(nav) {
  NAV = nav; avis = ''; enCours = ''; if (!document.querySelector('[data-notif]')) return;
  peindre();
  try { const r = await appel('notifEtat'); S = r && r.ok ? r : { configure: false, raison: 'script' }; }
  catch (x) { S = { configure: false, raison: navigator.onLine ? 'relais' : 'reseau' }; }
  if (S.configure && E.actif && !empeche()) { try { const s = await abonnement(S.cle); if (!S.abonne || s.endpoint !== E.endpoint) await declarer(s); } catch (x) { console.warn('[V2/Notifications]', x.message); } } // abonnement expiré, ou relais aux clés changées
  peindre();
}
async function choisirTexte(texte) {
  const avant = E.texte;
  try { await declarer(await abonnement(''), texte); avis = ''; NAV.toast(texte ? 'Le texte est montré dans la notification' : 'Le texte n\'est plus montré', () => choisirTexte(avant)); }
  catch (x) { avis = `Pas enregistré : ${navigator.onLine ? x.message : 'pas de réseau'}.`; }
  peindre();
}
const ECHECS = { 'pas-abonne': 'Ce téléphone n\'est plus abonné : désactive puis réactive les notifications.', expire: 'L\'abonnement de ce téléphone a expiré : désactive puis réactive les notifications.', service: 'Apple (ou Google) n\'a pas accepté la notification. Réessaie dans une minute.' };
export async function actionNotifications(a, b, nav) {
  if (!a.startsWith('notif-')) return false;
  NAV = nav; if (!estAdmin() || enCours) return true;
  avis = '';
  const faire = async (attente, fn, rate) => { enCours = attente; if (b.isConnected) { b.disabled = true; b.textContent = attente; } try { await fn(); } catch (x) { avis = x.message ? (navigator.onLine ? (rate ? `${rate} : ${x.message.replace(/\.$/, '')}.` : x.message) : 'Pas de réseau : réessaie plus tard.') : ''; } enCours = ''; peindre(); };
  if (a === 'notif-activer') await faire('Activation…', async () => { await activer(); remplirAppareils(); nav.toast('Notifications activées', async () => { await desactiver(); peindre(); remplirAppareils(); }); }, '');
  else if (a === 'notif-desactiver') await faire('Désactivation…', async () => { const texte = E.texte; await desactiver(); remplirAppareils(); nav.toast('Notifications désactivées', async () => { try { E.texte = texte; if (S && S.configure) await activer(); } catch (x) { avis = x.message; } peindre(); remplirAppareils(); }); }, 'Pas désactivées');
  else if (a === 'notif-tester') await faire('Envoi…', async () => { const r = await appel('notifTester'); if (!r || !r.ok) { const q = r && r.raison; throw new Error(ECHECS[q] || RAISONS[q] || RAISONS.relais); } nav.toast('Notification envoyée : elle arrive dans quelques secondes'); }, '');
  return true;
}

// ---------- pastille de l'icône ----------
function badge(n) { try { const p = n ? navigator.setAppBadge && navigator.setAppBadge(n) : navigator.clearAppBadge && navigator.clearAppBadge(); if (p) p.catch(() => { }); } catch (x) { } }
/** Après chaque synchronisation et chaque lecture : le nombre de messages pas lus sur l'icône, et la notification de la conversation
 *  ouverte s'efface (les autres restent : leur message n'est peut-être pas encore arrivé jusqu'ici). */
async function apresLecture() {
  if (!estAdmin()) return;
  badge(nonLus());
  if (!E.actif || document.visibilityState !== 'visible') return;
  try { const r = await navigator.serviceWorker.getRegistration(); for (const n of (r ? await r.getNotifications() : [])) if (n.tag === 'msg-' + filOuvert()) n.close(); } catch (x) { }
}

// ---------- dialogue avec sw.js ----------
/** La conversation demandée par une notification : adresse …/v2/#message=<magasin ou personne>. */
export const filDuLien = (hash = '') => (/^#message=([\w-]{1,60})$/.exec(hash) || [])[1] || '';
export async function installerNotifications({ ouvrir }) {
  E = { ...E, ...(await lire('notif', {})) };
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type === 'pilot-fil' && e.ports[0]) e.ports[0].postMessage({ fil: document.visibilityState === 'visible' && estAdmin() ? filOuvert() : '' });
    else if (d.type === 'pilot-message') synchroniser().catch(() => { });
    else if (d.type === 'pilot-ouvrir' && d.fil) ouvrir(String(d.fil));
  });
  surSynchro(() => { apresLecture(); });
  siChoix(() => verifier());
  apresLecture(); verifier();
}
/** Après « Appareil coupé » (toute la base effacée). */
export function reinitialiserNotifications() { E = { actif: false, texte: true }; S = null; }
