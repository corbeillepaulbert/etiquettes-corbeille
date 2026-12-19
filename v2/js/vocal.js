// Messages vocaux : enregistrement (MediaRecorder) et lecture. Aucun accès au Drive ici : medias.js range et envoie.
// iPhone (Safari et appli de l'écran d'accueil) : audio/mp4 en AAC ; ailleurs le même format si possible, sinon audio/webm (Opus).
export const DUREE_MAX = 120;            // secondes par message
export const DUREE_MIN = 0.7;            // en dessous : touché par erreur
const DEBIT = 40000;                     // environ 300 ko par minute
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
export const BARRES = 32;                // l'onde : 32 hauteurs de 0 à 9

export const vocalPossible = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
const typeVocal = () => TYPES.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (x) { return false; } }) || '';
export const minutes = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Niveaux (0 à 1) ramenés à 32 chiffres : l'onde dessinée dans la bulle. */
export function onde(niveaux) {
  if (!niveaux.length) return '3'.repeat(BARRES);
  const haut = Math.max(0.05, ...niveaux); let s = '';
  for (let i = 0; i < BARRES; i++) {
    const a = Math.floor(i * niveaux.length / BARRES), z = Math.max(a + 1, Math.floor((i + 1) * niveaux.length / BARRES));
    s += Math.min(9, Math.round(9 * Math.max(...niveaux.slice(a, z)) / haut));
  }
  return s;
}
export const barres = o => [...String(o || '').replace(/\D/g, '').padEnd(BARRES, '3').slice(0, BARRES)].map(c => `<i class="onde-${c}"></i>`).join('');

/** Commence à enregistrer. surNiveau(niveau, secondes) environ 10 fois par seconde ; surFin() si l'enregistrement s'arrête tout seul
 *  (2 minutes, appel reçu, appli mise de côté) : il est gardé, rien n'est envoyé sans toucher « Envoyer ». */
export async function enregistrer({ surNiveau, surFin }) {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  let ac = null, analyse = null, tampon = null;
  const couper = () => { flux.getTracks().forEach(t => t.stop()); if (ac) ac.close().catch(() => { }); ac = null; }; // micro rendu tout de suite : le point orange de l'iPhone s'éteint
  let rec;
  try {
    const type = typeVocal(), options = { audioBitsPerSecond: DEBIT }; if (type) options.mimeType = type;
    rec = new MediaRecorder(flux, options);
  } catch (x) { couper(); throw x; }
  try { // l'onde est un plus : si elle échoue, l'enregistrement continue
    ac = new (window.AudioContext || window.webkitAudioContext)(); analyse = ac.createAnalyser(); analyse.fftSize = 512; tampon = new Uint8Array(analyse.fftSize);
    ac.createMediaStreamSource(flux).connect(analyse); if (ac.state === 'suspended') ac.resume().catch(() => { });
  } catch (x) { analyse = null; }
  const morceaux = [], niveaux = [], debut = performance.now(); let fin = 0, minuteur = null, resultat = null;
  const secondes = () => Math.min(DUREE_MAX, ((fin || performance.now()) - debut) / 1000);
  rec.ondataavailable = e => { if (e.data && e.data.size) morceaux.push(e.data); };
  const termine = new Promise(r => {
    rec.onstop = () => { arreterHorloge(); couper(); const mime = String(rec.mimeType || typeVocal() || 'audio/mp4').split(';')[0]; resultat = { blob: new Blob(morceaux, { type: mime }), mime, duree: Math.round(secondes() * 10) / 10, onde: onde(niveaux) }; r(resultat); };
  });
  function arreterHorloge() { if (!fin) fin = performance.now(); clearInterval(minuteur); document.removeEventListener('visibilitychange', cache); }
  function arreter() { arreterHorloge(); if (rec.state !== 'inactive') rec.stop(); return termine; }
  const toutSeul = () => { if (fin) return; arreter().then(() => surFin && surFin(resultat)); };
  const cache = () => { if (document.visibilityState === 'hidden') toutSeul(); };
  document.addEventListener('visibilitychange', cache);
  flux.getTracks().forEach(t => { t.onended = toutSeul; });
  rec.onerror = toutSeul;
  rec.start();
  minuteur = setInterval(() => {
    let n = 0.3;
    if (analyse) { analyse.getByteTimeDomainData(tampon); let s = 0; for (const x of tampon) s += (x - 128) ** 2; n = Math.min(1, Math.sqrt(s / tampon.length) / 40); }
    niveaux.push(n); if (surNiveau) surNiveau(n, secondes());
    if (secondes() >= DUREE_MAX) toutSeul();
  }, 100);
  return { arreter, secondes };
}
/** Le message à montrer quand le micro ne s'ouvre pas. */
export function erreurMicro(x) {
  const n = (x && x.name) || '';
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'Le micro est bloqué. Ouvre Réglages de l\'iPhone › Safari › Micro, choisis « Autoriser », puis ferme et rouvre PILOT.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Aucun micro trouvé sur cet appareil.';
  if (n === 'NotReadableError' || n === 'AbortError') return 'Le micro est pris par une autre appli (un appel ?). Ferme-la, puis réessaie.';
  return 'L\'enregistrement n\'a pas pu commencer. Réessaie.';
}
export const enBase64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1] || ''); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });

// ---------- lecture : un seul élément audio pour toute l'appli, donc jamais deux vocaux à la fois ----------
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const VITESSES = [1, 1.5, 2];
let lecteur = null, adresse = '', surEtat = () => { };
export const L = { id: '', joue: false, t: 0, duree: 0, vitesse: 1, attend: false };
export function brancherLecture(fn) { surEtat = fn; }
function element() {
  if (lecteur) return lecteur;
  lecteur = new Audio(); lecteur.preload = 'auto';
  lecteur.ontimeupdate = () => { if (L.attend) return; L.t = lecteur.currentTime; surEtat(L); };
  lecteur.onplay = () => { if (!L.attend) { L.joue = true; surEtat(L); } };
  lecteur.onpause = () => { if (!L.attend) { L.joue = false; surEtat(L); } };
  lecteur.onended = () => { if (L.attend) return; L.joue = false; L.t = 0; surEtat(L); };
  return lecteur;
}
/** Lire ou mettre en pause. `charger()` donne { v: { b64, mime } } ou { erreur }. Renvoie '' ou une phrase d'erreur. */
export async function lireOuPause(id, duree, charger) {
  const a = element();
  if (L.id === id && L.attend) return '';
  if (L.id === id && adresse) { if (L.joue) a.pause(); else { try { await a.play(); } catch (x) { return 'Ce vocal ne peut pas être lu ici.'; } } return ''; }
  arreterLecture();
  Object.assign(L, { id, duree, t: 0, joue: false, attend: true }); surEtat(L);
  a.src = SILENCE; a.play().catch(() => { }); // l'iPhone n'accepte de jouer que pendant le toucher : le lecteur est réveillé tout de suite, le vocal suit
  const r = await charger();
  if (L.id !== id) return '';
  if (!r.v) { arreterLecture(); return r.erreur || 'Vocal pas encore arrivé.'; }
  try {
    const bin = atob(r.v.b64), o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
    adresse = URL.createObjectURL(new Blob([o], { type: r.v.mime }));
    a.src = adresse; L.attend = false; a.defaultPlaybackRate = L.vitesse; a.playbackRate = L.vitesse;
    await a.play(); return '';
  } catch (x) { if (L.id !== id) return ''; arreterLecture(); return 'Ce vocal ne peut pas être lu sur cet appareil.'; }
}
export function arreterLecture() {
  const avant = L.id; Object.assign(L, { id: '', joue: false, t: 0, attend: false });
  if (lecteur) { lecteur.pause(); }
  if (adresse) { URL.revokeObjectURL(adresse); adresse = ''; }
  if (avant) surEtat(L);
}
export function allerA(part) { if (!adresse || !lecteur) return; const t = Math.max(0, Math.min(0.99, part)) * L.duree; try { lecteur.currentTime = t; L.t = t; surEtat(L); } catch (x) { } }
export function vitesseSuivante() { fixerVitesse(VITESSES[(VITESSES.indexOf(L.vitesse) + 1) % VITESSES.length]); return L.vitesse; }
export function fixerVitesse(v) { L.vitesse = VITESSES.includes(v) ? v : 1; if (lecteur) { lecteur.defaultPlaybackRate = L.vitesse; lecteur.playbackRate = L.vitesse; } surEtat(L); }
export const nomVitesse = () => '×' + String(L.vitesse).replace('.', ',');
