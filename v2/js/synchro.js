// Trois téléphones synchronisés (script version 12) : le travail partagé passe par des fichiers partage-<nom>.json de APPLI V2.
// Chaque collection est découpée en éléments (un prix en attente, un code de la planche, un message…). Chaque élément porte
// une date (t, en ms), un auteur (par) et un appareil (app). La modification la plus récente gagne, élément par élément ;
// une suppression est une marque datée (sup), jamais un effacement silencieux : rien n'est perdu.
// Les modules gardent leurs clés IndexedDB habituelles : ce fichier voit chaque écriture (donnees.siEcriture), note ce qui a changé
// depuis la dernière synchronisation, l'envoie, et pose ce qui vient des autres téléphones (ecrireSansSuivi + rechargement du module).
// Jamais synchronisés : la clé, l'adresse /exec, les PIN, la caméra, le mode caisse, l'utilisateur choisi sur ce téléphone.
import { lire, ecrireSansSuivi, siEcriture } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { quiNom, appareilId } from './qui.js';

const COLL = {};        // nom -> { cle, type, id, ordre, champs, recharger }
const PAR_CLE = {};     // cle IndexedDB -> nom
const ST = {};          // nom -> { version, meta: {id: {t, par, app, sup}}, base: {id: texte} }
let ATT = {};           // nom -> { id: élément à envoyer }
let vScript = 0;         // version de Code.gs vue à la dernière réponse
let charge = false, enCours = false, dernier = null, derniereErreur = '', suite = false;
const ECOUTE = [];
export const surSynchro = fn => ECOUTE.push(fn);
const prevenir = (changes) => { for (const f of ECOUTE) { try { f(changes); } catch (x) { console.error('[V2/Synchro]', x.message); } } };

/** Déclare une collection partagée.
 *  type 'objet' : { id: valeur } ; 'liste' : tableau d'objets (id(x) donne l'identifiant) ; 'codes' : tableau de codes ;
 *  'champs' : quelques champs d'un objet (les autres restent propres au téléphone). */
export function partager(nom, def) { COLL[nom] = { type: 'objet', ...def }; PAR_CLE[def.cle] = nom; }

function versElements(c, v) {
  const out = {};
  if (c.type === 'objet') for (const [k, x] of Object.entries(v || {})) out[k] = x;
  else if (c.type === 'codes') for (const k of v || []) out[String(k)] = 1;
  else if (c.type === 'liste') for (const x of v || []) { const k = c.id(x); if (k) out[k] = x; }
  else if (c.type === 'champs') for (const k of c.champs) if (v && v[k] !== undefined) out[k] = v[k];
  return out;
}
function depuisElements(c, els, ancien, meta) {
  if (c.type === 'objet') return els;
  if (c.type === 'champs') { const o = { ...(ancien || {}) }; for (const k of c.champs) { if (k in els) o[k] = els[k]; else delete o[k]; } return o; }
  // tableaux : l'ordre du téléphone est gardé, les nouveaux arrivent ensuite par date
  const ids = (c.type === 'codes' ? (ancien || []).map(String) : (ancien || []).map(c.id)).filter(k => k in els);
  const vus = new Set(ids);
  const nouveaux = Object.keys(els).filter(k => !vus.has(k)).sort((a, b) => ((meta[a] || {}).t || 0) - ((meta[b] || {}).t || 0));
  let tout = [...ids, ...nouveaux].map(k => c.type === 'codes' ? k : els[k]);
  if (c.ordre) tout = tout.sort(c.ordre);
  return tout;
}
const etatVide = () => ({ version: 0, meta: {}, base: {} });
async function chargerEtat() {
  if (charge) return;
  for (const nom of Object.keys(COLL)) ST[nom] = await lire('sync:' + nom, etatVide());
  ATT = await lire('sync:attente', {});
  dernier = await lire('sync:dernier', null);
  charge = true;
}
/** Après un effacement du téléphone (appareil coupé) : tout est oublié, la prochaine liaison repart de zéro. */
export function reinitialiser() { charge = false; for (const k of Object.keys(ST)) delete ST[k]; ATT = {}; dernier = null; clearInterval(boucle); }
const garderEtat = nom => ecrireSansSuivi('sync:' + nom, ST[nom]);
const garderAttente = () => ecrireSansSuivi('sync:attente', ATT);
export const nbEnAttente = () => Object.values(ATT).reduce((n, x) => n + Object.keys(x).length, 0);
export const estEnAttente = (nom, id) => !!(ATT[nom] && ATT[nom][id]);
export const versionScript = () => vScript;
export const derniereSynchro = () => dernier;
export const erreurSynchro = () => derniereErreur;
/** Auteur et date du dernier changement d'un élément (prix modifié par Ahmed à 14 h 02…). */
export function auteur(nom, id) { const m = ST[nom] && ST[nom].meta[id]; return m ? { par: m.par || '', t: m.t || 0, app: m.app || '' } : null; }
export function metas(nom) { return (ST[nom] && ST[nom].meta) || {}; }

/** Une écriture locale d'une clé partagée : on note les éléments ajoutés, changés ou supprimés, avec la date et l'auteur. */
async function noterLocal(cle, valeur) {
  const nom = PAR_CLE[cle]; if (!nom || !estAdmin()) return;
  await chargerEtat();
  const c = COLL[nom], s = ST[nom], els = versElements(c, valeur), maintenant = Date.now();
  const att = ATT[nom] || (ATT[nom] = {});
  let n = 0;
  const marque = id => { const t = Math.max(maintenant, ((s.meta[id] || {}).t || 0) + 1); return { t, par: quiNom(), app: appareilId() }; };
  for (const [id, v] of Object.entries(els)) {
    const texte = JSON.stringify(v);
    if (s.base[id] === texte) continue;
    const m = marque(id); s.meta[id] = m; s.base[id] = texte; att[id] = { ...m, v }; n++;
  }
  for (const id of Object.keys(s.base)) {
    if (id in els) continue;
    const m = { ...marque(id), sup: 1 }, ancien = s.base[id];
    s.meta[id] = m; delete s.base[id]; att[id] = { ...m };
    if (nom === 'messages') { try { const p = JSON.parse(ancien); if (p.photo) att[id].photo = p.photo; if (p.audio) att[id].audio = p.audio; } catch (x) { } } // le script videra la photo ou le vocal
    n++;
  }
  if (!n) return;
  await garderEtat(nom); await garderAttente();
  prevenir({ local: true });
  planifier(1500);
}
siEcriture(noterLocal);

/** Un seul à la fois : une modification de ce téléphone et ce qui arrive des autres ne se croisent jamais. Sans cela, un message reçu
 *  pendant qu'on en envoie un serait absent de ce qu'on écrit, et pris pour une suppression. */
let tour = Promise.resolve();
export function exclusif(fn) { const r = tour.then(fn); tour = r.catch(() => { }); return r; }

let minuteur = null;
export function planifier(ms = 1500) { clearTimeout(minuteur); minuteur = setTimeout(() => synchroniser().catch(() => { }), ms); }

/** Un aller-retour avec le Drive : envoie ce qui attend, reçoit ce qui a changé ailleurs. Hors ligne, tout attend. */
export async function synchroniser() {
  if (!estAdmin()) return { ok: false, raison: 'pas relié avec la clé' };
  await chargerEtat();
  if (enCours) { suite = true; return { ok: false, raison: 'déjà en cours' }; }
  if (!navigator.onLine) { derniereErreur = 'hors ligne'; prevenir({}); return { ok: false, raison: 'hors ligne' }; }
  enCours = true; dernierTour = performance.now();
  let recus = 0;
  try {
    for (let tour = 0; tour < 6; tour++) {
      const envoi = {}, envoyes = {}; let nb = 0;
      for (const [nom, att] of Object.entries(ATT)) {
        if (!COLL[nom]) continue;
        for (const id of Object.keys(att)) { if (nb >= 1500) break; (envoi[nom] = envoi[nom] || {})[id] = att[id]; (envoyes[nom] = envoyes[nom] || {})[id] = att[id].t; nb++; }
      }
      const versions = {}; for (const nom of Object.keys(COLL)) versions[nom] = ST[nom].version || 0;
      const r = await appel('partage', { versions, envoi: nb ? envoi : undefined });
      if (!r || !r.ok) { derniereErreur = r && r.coupe ? 'appareil coupé' : r && r.erreur === 'action inconnue' ? 'le script du Drive doit passer en version 12' : (r && r.erreur) || 'le Drive refuse'; prevenir({}); return { ok: false, raison: derniereErreur }; }
      vScript = Number(r.version) || vScript;
      // ce qui est parti n'attend plus (sauf si le téléphone l'a encore changé pendant l'envoi)
      for (const [nom, ids] of Object.entries(envoyes)) for (const [id, t] of Object.entries(ids)) if (ATT[nom] && ATT[nom][id] && ATT[nom][id].t === t) delete ATT[nom][id];
      for (const nom of Object.keys(ATT)) if (!Object.keys(ATT[nom]).length) delete ATT[nom];
      await garderAttente();
      recus += await exclusif(() => appliquer(r.changements || {}));
      if (!nbEnAttente()) break;
    }
    dernier = new Date().toISOString(); derniereErreur = '';
    await ecrireSansSuivi('sync:dernier', dernier);
    prevenir({ recus });
    return { ok: true, recus };
  } catch (x) {
    derniereErreur = navigator.onLine ? x.message : 'hors ligne'; prevenir({}); return { ok: false, raison: derniereErreur };
  } finally {
    enCours = false;
    if (suite) { suite = false; planifier(500); }
  }
}

/** Pose sur ce téléphone ce qui vient des autres, élément par élément (le plus récent gagne). Renvoie le nombre d'éléments changés. */
async function appliquer(changements) {
  let total = 0;
  for (const [nom, ch] of Object.entries(changements)) {
    const c = COLL[nom]; if (!c) continue;
    const s = ST[nom], att = ATT[nom] || {};
    const actuel = await lire(c.cle, c.type === 'objet' || c.type === 'champs' ? {} : []);
    const els = versElements(c, actuel);
    let n = 0;
    for (const [id, x] of Object.entries(ch.el || {})) {
      const m = s.meta[id];
      if (att[id] && att[id].t > x.t) continue;               // une modification de ce téléphone, plus récente, part au prochain tour
      if (m && (m.t > x.t || (m.t === x.t && String(m.app) > String(x.app)))) continue;
      const avant = s.base[id];
      s.meta[id] = { t: x.t, par: x.par || '', app: x.app || '', ...(x.sup ? { sup: 1 } : {}) };
      if (x.sup) { delete s.base[id]; if (id in els) { delete els[id]; n++; } }
      else { const texte = JSON.stringify(x.v); s.base[id] = texte; if (avant !== texte || !(id in els)) { els[id] = x.v; n++; } }
    }
    s.version = ch.version;
    if (n) { await ecrireSansSuivi(c.cle, depuisElements(c, els, actuel, s.meta)); if (c.recharger) { try { await c.recharger(); } catch (x) { console.error('[V2/Synchro] rechargement', nom, x.message); } } }
    await garderEtat(nom);
    total += n;
  }
  return total;
}

// ---------- boucle : à l'ouverture, toutes les 15 s quand l'appli est au premier plan, après chaque modification ----------
// L'écran Messages demande mieux pendant qu'on s'en sert : toutes les 5 s (`presser`, avec ses limites pour le quota du script).
let boucle = null, dernierTour = -1e9, presse = () => false;
export function presser(fn) { presse = fn; }
export async function demarrer() {
  clearInterval(boucle);
  if (!estAdmin()) return;
  // premier passage (ou données d'avant la version 12) : tout ce qui est sur ce téléphone et pas encore partagé part au Drive
  await chargerEtat();
  for (const [nom, c] of Object.entries(COLL)) await exclusif(async () => noterLocal(c.cle, await lire(c.cle, c.type === 'objet' || c.type === 'champs' ? {} : [])));
  boucle = setInterval(() => { if (document.visibilityState === 'visible' && !enCours && (performance.now() - dernierTour > 14000 || presse())) synchroniser().catch(() => { }); }, 5000);
  synchroniser().catch(() => { });
}
window.addEventListener('online', () => planifier(300));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') planifier(300); });

/** Pastille « à jour » / « en attente » / « hors ligne », visible sur l'accueil, la planche, les messages et le fichier d'import. */
export function pastille() {
  if (!estAdmin()) return '';
  const n = nbEnAttente(), hors = !navigator.onLine || derniereErreur === 'hors ligne';
  const h = dernier ? new Date(dernier).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  const [cls, txt] = hors ? ['attente', n ? `Hors ligne · ${n} en attente` : 'Hors ligne'] : n ? ['attente synchro--envoi', `En attente (${n})`] : derniereErreur ? ['attente', 'Pas synchronisé'] : ['ok', h ? `À jour · ${h}` : 'À jour'];
  return `<span class="synchro synchro--${cls}" data-synchro role="status">${txt}</span>`;
}
export function rafraichirPastille() { const z = document.querySelector('[data-synchro]'); if (z) z.outerHTML = pastille(); }
surSynchro(() => rafraichirPastille());
window.addEventListener('offline', () => rafraichirPastille());
