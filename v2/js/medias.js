// Photos et vocaux des messages (script version 13) : envoyés au Drive dès qu'il y a du réseau, gardés sur le téléphone pour l'affichage.
// Un fichier JSON par photo (photo-<id>.json) ou par vocal (audio-<id>.json) dans APPLI V2, jamais ailleurs, gardé 90 jours.
// Sur le téléphone : clés IndexedDB « photo:<id> » et « audio:<id> » ; les vocaux sont bornés (les moins écoutés récemment partent les premiers).
import { lire, ecrireSansSuivi, oublier } from './donnees.js';
import { appel, estAdmin } from './drive.js';

export const TAILLE_AUDIO_MAX = 2600000;                        // base64 : 2 minutes à 128 kb/s au pire (même limite que Code.gs)
const VOCAUX_MAX = 60, TAILLE_VOCAUX_MAX = 30000000;             // au plus 60 vocaux et 30 Mo sur un téléphone
const FILE = { photo: 'photosAEnvoyer', audio: 'audiosAEnvoyer' }; // identifiants pas encore partis
const ATT = { photo: new Set(), audio: new Set() }, REFUS = new Map(), VUS = new Map(), RATES = new Map();
const cle = (type, id) => `${type}:${id}`;

export async function chargerMedias() {
  for (const type of Object.keys(FILE)) ATT[type] = new Set(await lire(FILE[type], []));
  for (const [k, v] of Object.entries(await lire('mediasRefuses', {}))) REFUS.set(k, v);
}
const garderFile = type => ecrireSansSuivi(FILE[type], [...ATT[type]]);
export const enFile = (type, id) => ATT[type].has(id);
export const refusDe = (type, id) => REFUS.get(cle(type, id)) || '';
/** Déjà en mémoire : affiché sans attendre (une photo ne doit pas faire sauter la liste). */
export const enMemoire = (type, id) => VUS.get(cle(type, id)) || null;

/** Photo : base64 JPEG. Vocal : { b64, mime }. */
export async function local(type, id) {
  const k = cle(type, id); if (VUS.has(k)) return VUS.get(k);
  const v = await lire(k, null); if (v) VUS.set(k, v);
  return v;
}
async function ranger(type, id, v) {
  VUS.set(cle(type, id), v); await ecrireSansSuivi(cle(type, id), v);
  if (type === 'audio') await noterVocal(id, v.b64.length);
}
export async function oublierMedia(type, id) { VUS.delete(cle(type, id)); await oublier(cle(type, id)); if (ATT[type].delete(id)) await garderFile(type); }

/** Les vocaux gardés pour le hors-ligne : { id: { t: dernière écoute, n: taille } }. Un vocal pas encore parti n'est jamais enlevé. */
async function noterVocal(id, taille) {
  const I = await lire('audiosLocaux', {});
  I[id] = { t: Date.now(), n: taille || (I[id] || {}).n || 0 };
  const ids = Object.keys(I).sort((a, b) => I[b].t - I[a].t); let total = 0, gardes = 0;
  for (const x of ids) {
    total += I[x].n; gardes++;
    if (x !== id && !ATT.audio.has(x) && (gardes > VOCAUX_MAX || total > TAILLE_VOCAUX_MAX)) { total -= I[x].n; gardes--; delete I[x]; VUS.delete(cle('audio', x)); await oublier(cle('audio', x)); }
  }
  await ecrireSansSuivi('audiosLocaux', I);
}
export const vocalEcoute = id => noterVocal(id, 0);

/** Une photo ou un vocal fait sur ce téléphone : gardé ici, puis envoyé. */
export async function ajouterMedia(type, id, v) { ATT[type].add(id); await ranger(type, id, v); await garderFile(type); }

/** Photo ou vocal d'un autre téléphone. Renvoie { v } ou { erreur } ; « pas encore arrivé » est retenté (au plus toutes les 8 s). */
const EN_COURS = new Map();
export function chercher(type, id) {
  const k = cle(type, id);
  if (!EN_COURS.has(k)) EN_COURS.set(k, chercher1(type, id).finally(() => EN_COURS.delete(k)));
  return EN_COURS.get(k);
}
async function chercher1(type, id) {
  const ici = await local(type, id); if (ici) return { v: ici };
  const r0 = RATES.get(cle(type, id)), quoi = type === 'photo' ? 'Photo' : 'Vocal';
  if (r0 && (r0.final || performance.now() - r0.t < 8000)) return { erreur: r0.erreur, final: r0.final };
  let erreur = `${quoi} pas encore arrivé${type === 'photo' ? 'e' : ''}`, final = false;
  if (!navigator.onLine) return { erreur: erreur + ' (pas de réseau)' };
  try {
    const r = await appel(type === 'photo' ? 'photoLire' : 'audioLire', { id });
    if (r && r.ok) { const v = type === 'photo' ? r.jpeg : { b64: r.audio, mime: r.mime }; try { await ranger(type, id, v); } catch (x) { /* mémoire du téléphone pleine : affiché quand même */ } return { v }; }
    if (r && /effac/.test(r.erreur || '')) { erreur = r.erreur.replace(/^./, c => c.toUpperCase()); final = true; }
  } catch (x) { }
  RATES.set(cle(type, id), { t: performance.now(), erreur, final });
  return { erreur, final };
}

let envoi = false;
/** Envoie ce qui attend. `utile(type, id)` dit si un message le porte encore : un vocal supprimé avant d'être parti ne part jamais. */
export async function envoyerMedias(utile) {
  if (envoi || !navigator.onLine || !estAdmin()) return 0;
  envoi = true; let partis = 0;
  try {
    for (const type of Object.keys(FILE)) for (const id of [...ATT[type]]) {
      if (!utile(type, id)) { ATT[type].delete(id); await garderFile(type); continue; }
      const v = await local(type, id); if (!v) { ATT[type].delete(id); await garderFile(type); continue; }
      let r = null;
      try { r = await appel(type === 'photo' ? 'photoEcrire' : 'audioEcrire', type === 'photo' ? { id, jpeg: v } : { id, audio: v.b64, mime: v.mime, duree: v.duree }); } catch (x) { return partis; } // pas de réseau : la suite attend
      if (r && r.ok) { ATT[type].delete(id); await garderFile(type); partis++; }
      else if (r && /refus/.test(r.erreur || '')) { // trop lourd ou illisible : inutile de le renvoyer toutes les 15 secondes
        REFUS.set(cle(type, id), r.erreur); ATT[type].delete(id); await garderFile(type); await ecrireSansSuivi('mediasRefuses', Object.fromEntries(REFUS)); partis++;
      }
    }
  } finally { envoi = false; }
  return partis;
}
