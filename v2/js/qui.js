// Qui tient ce téléphone (version 12) : l'appareil (identifiant + nom : Papa, Moi, Caisse) et la personne qui l'utilise.
// L'identifiant et la personne choisie restent sur ce téléphone ; la liste des personnes est partagée (sans aucun PIN).
import { lire, ecrire, ecrireSansSuivi } from './donnees.js';

let APP = { id: '', nom: '' };
let U = null;     // { id, prenom } : la personne qui utilise ce téléphone
let P = {};       // personnes partagées : id -> { prenom, role: 'responsable' | 'equipe' }
const hasard = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');

export async function chargerQui() {
  let id = await lire('appareilId', '');
  if (!/^[a-z0-9-]{8,40}$/.test(id)) { id = hasard(); await ecrireSansSuivi('appareilId', id); }
  APP = { id, nom: await lire('nomAppareil', '') };
  U = await lire('utilisateur', null);
  P = await lire('personnes', {});
  return APP;
}
export const rechargerPersonnes = async () => { P = await lire('personnes', {}); if (U && P[U.id]) U = { id: U.id, prenom: P[U.id].prenom }; };
export const appareilId = () => APP.id;
export const nomAppareil = () => APP.nom;
export async function nommerAppareil(nom) { APP.nom = String(nom || '').trim().slice(0, 30); await ecrireSansSuivi('nomAppareil', APP.nom); return APP; }
export const utilisateur = () => U;
/** Prénom inscrit sur chaque prix changé, planche imprimée, rupture et message. À défaut, le nom de l'appareil. */
export const quiNom = () => (U && U.prenom) || APP.nom || 'Gérant';
/** Identifiant pour les messages : la personne, ou l'appareil si personne n'a été choisi. */
export const quiId = () => (U && U.id) || 'app-' + APP.id;
export const personnes = () => Object.entries(P).map(([id, x]) => ({ id, ...x })).sort((a, b) => (a.role === 'responsable' ? 0 : 1) - (b.role === 'responsable' ? 0 : 1) || a.prenom.localeCompare(b.prenom, 'fr'));
export const personne = id => (P[id] ? { id, ...P[id] } : null);
export const nomDe = id => (P[id] && P[id].prenom) || (String(id).startsWith('app-') ? 'un téléphone' : '');
const propre = t => String(t || '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 20);

export async function ajouterPersonne(prenom, role = 'equipe') {
  prenom = propre(prenom); if (!prenom) return null;
  const deja = Object.entries(P).find(([, x]) => x.prenom.toLowerCase() === prenom.toLowerCase());
  if (deja) return deja[0];
  const id = 'p-' + hasard().slice(0, 12);
  P = { ...P, [id]: { prenom, role } }; await ecrire('personnes', P);
  return id;
}
export async function retirerPersonne(id) { const avant = P[id]; const Q = { ...P }; delete Q[id]; P = Q; await ecrire('personnes', P); return async () => { P = { ...P, [id]: avant }; await ecrire('personnes', P); }; }
const CHOIX = [];
/** Prévenir quand une autre personne prend ce téléphone (les notifications suivent la personne). */
export const siChoix = fn => CHOIX.push(fn);
export async function choisir(id) { U = id && P[id] ? { id, prenom: P[id].prenom } : null; await ecrireSansSuivi('utilisateur', U); for (const f of CHOIX) f(U); return U; }
/** Langue de l'Aide choisie par une personne (session 15) : rangée avec la personne, donc la même sur les trois téléphones. */
export const langueDe = id => (id && P[id] && P[id].langue) || '';
export async function fixerLangue(id, langue) {
  if (!id || !P[id] || P[id].langue === langue) return;
  P = { ...P, [id]: { ...P[id], langue } }; await ecrire('personnes', P);
}
