// Réglages des trois téléphones (version 12) : nom de l'appareil, appareils connectés et « Couper cet appareil »,
// personnes du magasin, « Qui utilise ce téléphone ? », et l'option qui cache ventes, factures et rapport derrière le PIN du responsable.
import { estGrand } from './grand-ecran.js';
import { barreMode } from './ecrans.js';
import { icone } from './icones.js';
import { appel, estAdmin, fixerAppareil } from './drive.js';
import { nomAppareil, nommerAppareil, appareilId, personnes, ajouterPersonne, retirerPersonne, choisir, utilisateur } from './qui.js';
import { aUnPin, pinDe, pinResponsable, pinResponsableJuste, verrouGestion, fixerVerrou } from './caisse.js';
import { pastille, derniereSynchro, nbEnAttente, erreurSynchro, synchroniser } from './synchro.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const quand = iso => iso ? new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'jamais';

/** Nom de cet appareil, la synchronisation, et la liste des appareils connectés (chargée après l'affichage). */
export function blocAppareils() {
  const n = nomAppareil();
  return `<div class="carte" style="display:grid;gap:12px">
    <div class="accueil__haut"><div class="titre-3">Ce téléphone</div>${pastille()}</div>
    <label class="fort" for="nom-app">Nom de cet appareil</label>
    <input class="champ" id="nom-app" value="${esc(n)}" placeholder="Papa, Moi ou Caisse" maxlength="30" style="font-size:18px">
    <div class="duo duo--3">${(estGrand() ? ['Papa', 'Moi', 'Caisse', 'Mac', 'iPad'] : ['Papa', 'Moi', 'Caisse']).map(x => `<button class="btn ${n === x ? 'btn--achat' : 'btn--secondaire'}" data-action="app-nom" data-n="${x}">${x}</button>`).join('')}</div>
    <div class="note">La clé reste sur ce téléphone, saisie une fois ici : jamais dans un lien ni un QR. Le nom sert à reconnaître l'appareil dans la liste ci-dessous et sur les factures marquées « traitées ».</div>
    ${estAdmin() ? `<div class="note">Dernière synchronisation : ${esc(quand(derniereSynchro()))}${nbEnAttente() ? ` · ${nbEnAttente()} changement(s) en attente` : ''}${erreurSynchro() ? ` · ${esc(erreurSynchro())}` : ''}</div>
    <button class="btn btn--secondaire" data-action="app-synchro">Synchroniser maintenant</button>
    <div class="titre-3">Appareils connectés</div><div data-appareils><div class="note">Liste en cours de chargement…</div></div>` : ''}
  </div>`;
}
export async function remplirAppareils() {
  const z = document.querySelector('[data-appareils]'); if (!z || !estAdmin()) return;
  try {
    const r = await appel('appareils');
    if (!r || !r.ok) { z.innerHTML = '<div class="note">Le script doit être en version 12 (Tester la connexion Apps Script).</div>'; return; }
    z.innerHTML = r.appareils.map(a => `<div class="ligne" style="box-shadow:none;padding:0;min-height:56px"><div class="ligne__ico">${icone('telephone')}</div><div class="ligne__txt"><div class="ligne__titre">${esc(a.nom || 'Appareil')}${a.id === appareilId() ? ' (ce téléphone)' : ''}</div><div class="ligne__detail">${a.coupe ? 'Coupé : refusé même avec la clé' : `Vu ${esc(quand(a.vu))}${a.notif === undefined ? '' : a.notif ? ' · notifications activées' : ' · sans notifications'}`}</div></div>
      ${a.id === appareilId() ? '' : a.coupe ? `<button class="btn btn--secondaire" data-action="app-retablir" data-id="${esc(a.id)}">Rétablir</button>` : `<button class="btn btn--discret" data-action="app-couper" data-id="${esc(a.id)}" data-n="${esc(a.nom)}">Couper cet appareil</button>`}</div>`).join('')
      || '<div class="note">Aucun appareil.</div>';
  } catch (x) { z.innerHTML = `<div class="note">${navigator.onLine ? esc(x.message) : 'Pas de réseau : la liste s\'affichera au retour du réseau.'}</div>`; }
}

/** Les personnes du magasin (partagées entre les téléphones, sans PIN) et qui utilise ce téléphone. */
export function blocPersonnes() {
  const u = utilisateur(), P = personnes();
  return `<div class="carte" style="display:grid;gap:12px">
    <div class="titre-3">Qui utilise ce téléphone ?</div>
    <button class="btn btn--principal" data-action="qui">${icone('personne')}${u ? `C'est ${esc(u.prenom)} · changer` : 'Choisir qui tu es'}</button>
    <div class="titre-3">Les personnes du magasin</div>
    ${P.map(p => `<div class="ligne" style="box-shadow:none;padding:0;min-height:56px"><div class="ligne__txt"><div class="ligne__titre">${esc(p.prenom)}</div><div class="ligne__detail">${p.role === 'responsable' ? 'Responsable' : 'Équipe'}${aUnPin(p.id) ? ' · PIN sur ce téléphone' : ''}</div></div><button class="btn btn--discret" data-action="pers-retirer" data-id="${esc(p.id)}">Retirer</button></div>`).join('') || '<div class="note">Personne pour l\'instant.</div>'}
    <div class="duo"><input class="champ" id="pers-nom" placeholder="Prénom" maxlength="20" style="font-size:18px">
      <select class="champ" id="pers-role" style="font-size:18px"><option value="equipe">Équipe</option><option value="responsable">Responsable</option></select></div>
    <button class="btn btn--secondaire" data-action="pers-ajouter">Ajouter cette personne</button>
    <div class="note">Chaque prix changé, planche imprimée, rayon vide et message porte le prénom choisi. Pour l'équipe sur le téléphone Caisse, ajoute plutôt la personne comme caissier (plus bas) : elle choisira son prénom avec son PIN.</div>
  </div>`;
}

export function blocVerrou() {
  return `<div class="carte" style="display:grid;gap:12px">
    <div class="titre-3">Ventes, factures et rapport</div>
    <label class="msg-case"><input type="checkbox" data-verrou ${verrouGestion() ? 'checked' : ''}><span>Sur ce téléphone, les cacher derrière le PIN du responsable</span></label>
    <div class="note">Utile pour le téléphone Caisse : l'équipe garde les étiquettes, les prix de vente, les rayons vides et les messages. ${pinResponsable() ? '' : 'Choisis d\'abord le PIN du responsable (bloc Mode caisse).'}</div><div data-msg-verrou></div>
  </div>`;
}

// ---------- « Qui es-tu ? » ----------
let choixPin = '';
export function ecranQui(nav, message = '') {
  const P = personnes(), u = utilisateur();
  nav.afficher(`<div class="scr cb">${barreMode('magasin', 'Qui es-tu ?', true)}<div class="scr__corps">
    <h1 class="titre-1">Qui utilise ce téléphone ?</h1>
    ${message ? `<div class="bandeau bandeau--erreur"><span>${esc(message)}</span></div>` : ''}
    ${P.map(p => `<button class="ligne" data-action="qui-choisir" data-id="${esc(p.id)}" style="border:0;font:inherit;text-align:left;width:100%${u && u.id === p.id ? ';box-shadow:inset 0 0 0 3px var(--corbeille)' : ''}"><div class="ligne__ico">${icone('personne')}</div><div class="ligne__txt"><div class="ligne__titre">${esc(p.prenom)}</div><div class="ligne__detail">${p.role === 'responsable' ? 'Responsable' : 'Équipe'}${aUnPin(p.id) ? ' · avec ton PIN' : ''}</div></div></button>
      ${choixPin === p.id ? `<div class="carte" style="display:grid;gap:8px"><label class="fort" for="qui-pin">Ton code PIN</label><input class="champ" id="qui-pin" type="password" inputmode="numeric" maxlength="6" style="font:700 28px/1 var(--font-titre);letter-spacing:.3em;text-align:center"><button class="btn btn--principal" data-action="qui-pin" data-id="${esc(p.id)}">C'est moi</button></div>` : ''}`).join('')
      || '<div class="carte"><div class="note">Ajoute d\'abord les personnes du magasin dans Réglages.</div></div>'}
  </div><div class="scr__bas">${u ? '<button class="btn btn--secondaire" data-action="qui-personne">Personne en particulier</button>' : ''}<button class="btn btn--discret" data-action="accueil">Retour</button></div></div>`, 'qui');
}

// ---------- verrou ----------
let ouvertJusqu = 0;
const PROTEGE = /^(rapport|rap-.*|factures|fac-(?!fichiers$|creer-import$|partager$|retirer-mod$|accueil$).*|a-traiter|at-.*|rafraichir|traite|hebdo|affluence|aff-.*|objectif|chiffres|chiffres-.*|panier|ensemble|ens-.*|pertes|per-.*|dormants|dor-.*|nouveaux|suivi-.*|abc|abc-.*|conseil|cons-.*|besoins-.*|ramadan|ram-.*|prix|prix-.*|ventes|ven-.*|donnees|exports-drive|reglages)$/;
export const gestionCachee = () => verrouGestion() && Date.now() > ouvertJusqu;
export const actionProtegee = (a, b) => gestionCachee() && (PROTEGE.test(a) || (a === 'mode' && b && b.dataset.mode === 'achat') || a === 'scanner-achat');
export function ecranVerrou(nav, message = '') {
  nav.afficher(`<div class="scr cb">${barreMode('magasin', 'Responsable', true)}<div class="scr__corps">
    <h1 class="titre-1">Réservé au responsable</h1>
    <div class="note">Sur ce téléphone, les ventes, les factures et le rapport sont cachés. Le responsable les ouvre 15 minutes avec son PIN.</div>
    ${message ? `<div class="bandeau bandeau--erreur"><span>${esc(message)}</span></div>` : ''}
    <input class="champ" id="verrou-pin" type="password" inputmode="numeric" maxlength="6" placeholder="PIN du responsable" style="font:700 28px/1 var(--font-titre);letter-spacing:.3em;text-align:center">
  </div><div class="scr__bas"><button class="btn btn--principal" data-action="verrou-ouvrir">Ouvrir 15 minutes</button><button class="btn btn--discret" data-action="accueil">Retour</button></div></div>`, 'verrou');
}

export async function actionAppareils(a, b, nav) {
  const app = document.getElementById('app');
  if (a === 'app-nom') { await nommerAppareil(b.dataset.n); fixerAppareil({ id: appareilId(), nom: b.dataset.n }); const i = app.querySelector('#nom-app'); if (i) i.value = b.dataset.n; app.querySelectorAll('[data-action="app-nom"]').forEach(x => x.className = 'btn ' + (x.dataset.n === b.dataset.n ? 'btn--achat' : 'btn--secondaire')); synchroniser().then(remplirAppareils); return true; }
  if (a === 'app-synchro') { b.disabled = true; b.textContent = 'Synchronisation…'; const r = await synchroniser(); nav.reglages(); nav.toast(r.ok ? (r.recus ? `${r.recus} changement(s) reçu(s)` : 'Tout est à jour') : `Pas synchronisé : ${r.raison}`); return true; }
  if (a === 'app-couper' || a === 'app-retablir') {
    const coupe = a === 'app-couper', id = b.dataset.id;
    if (coupe && !b.dataset.sur) { b.dataset.sur = '1'; b.textContent = 'Touche encore pour couper'; b.className = 'btn btn--principal'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sur; b.textContent = 'Couper cet appareil'; b.className = 'btn btn--discret'; } }, 6000); return true; }
    b.disabled = true;
    try {
      const r = await appel('appareilCouper', { id, coupe });
      if (!r.ok) throw new Error(r.erreur || 'refusé');
      await remplirAppareils();
      if (coupe) nav.toast(`${b.dataset.n || 'Appareil'} coupé. Si le téléphone est perdu, change aussi la clé (rotationCle) dans la semaine.`, async () => { await appel('appareilCouper', { id, coupe: false }); await remplirAppareils(); });
      else nav.toast('Appareil rétabli');
    } catch (x) { b.disabled = false; nav.toast(`Pas fait : ${navigator.onLine ? x.message : 'pas de réseau'}`); }
    return true;
  }
  if (a === 'pers-ajouter') {
    const nom = (app.querySelector('#pers-nom')?.value || '').trim(), role = app.querySelector('#pers-role')?.value || 'equipe';
    if (!nom) return true;
    const avant = personnes().map(p => p.id), id = await ajouterPersonne(nom, role); nav.reglages();
    if (id && !avant.includes(id)) nav.toast(`${nom} ajouté`, async () => { await retirerPersonne(id); nav.reglages(); });
    return true;
  }
  if (a === 'pers-retirer') { const p = personnes().find(x => x.id === b.dataset.id); const defaire = await retirerPersonne(b.dataset.id); if (utilisateur() && utilisateur().id === b.dataset.id) await choisir(null); nav.reglages(); nav.toast(`${p ? p.prenom : 'Personne'} retiré`, async () => { await defaire(); nav.reglages(); }); return true; }
  if (a === 'qui') { choixPin = ''; ecranQui(nav); return true; }
  if (a === 'qui-personne') { await choisir(null); nav.accueil(); return true; }
  if (a === 'qui-choisir') {
    const id = b.dataset.id;
    if (aUnPin(id)) { choixPin = id; ecranQui(nav); setTimeout(() => app.querySelector('#qui-pin')?.focus(), 50); return true; }
    const avant = utilisateur(); const u = await choisir(id); nav.accueil(); nav.toast(`Bonjour ${u.prenom}`, async () => { await choisir(avant && avant.id); nav.accueil(); }); return true;
  }
  if (a === 'qui-pin') {
    const id = b.dataset.id;
    if (!(await pinDe(id, (app.querySelector('#qui-pin')?.value || '').trim()))) { ecranQui(nav, 'PIN incorrect : réessaie.'); return true; }
    choixPin = ''; const u = await choisir(id); nav.accueil(); nav.toast(`Bonjour ${u.prenom}`); return true;
  }
  if (a === 'verrou-ouvrir') {
    if (!(await pinResponsableJuste((app.querySelector('#verrou-pin')?.value || '').trim()))) { ecranVerrou(nav, 'PIN du responsable incorrect.'); return true; }
    ouvertJusqu = Date.now() + 15 * 60e3; nav.accueil(); nav.toast('Ouvert pour 15 minutes'); return true;
  }
  return false;
}
/** La case de l'option 6 (dans Réglages) : désactivée au départ, demande que le PIN du responsable existe. */
export function brancherVerrou(nav) {
  const c = document.querySelector('[data-verrou]'); if (!c) return;
  c.onchange = async () => {
    if (c.checked && !pinResponsable()) { c.checked = false; const z = document.querySelector('[data-msg-verrou]'); if (z) z.innerHTML = '<div class="bandeau bandeau--erreur"><span>Choisis d\'abord le PIN du responsable dans le bloc Mode caisse.</span></div>'; return; }
    const avant = verrouGestion(); await fixerVerrou(c.checked);
    nav.toast(c.checked ? 'Ventes, factures et rapport cachés sur ce téléphone' : 'Ventes, factures et rapport visibles', async () => { await fixerVerrou(avant); nav.reglages(); });
  };
}
