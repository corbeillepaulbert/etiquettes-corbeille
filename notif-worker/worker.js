// « pilot-notif » : le petit relais de notifications de PILOT (Cloudflare Worker, module ES, sans dépendance).
// Il existe parce qu'Apps Script ne sait ni signer en ES256 (VAPID) ni chiffrer en aes128gcm, ce que demande Web Push.
// Il reçoit du script du Drive un titre, un texte court et les abonnements des téléphones ; il chiffre, signe, envoie à Apple (ou Google,
// Mozilla, Microsoft), et oublie tout : aucun stockage, aucun journal. Aucun secret dans ce fichier (dépôt public).
//   POST /envoyer        en-tête X-Pilot-Cle = la phrase NOTIF_CLE (encodeURIComponent : accents et espaces passent dans un en-tête)
//                        corps { abonnements: [{ endpoint, keys: { p256dh, auth }, texte?, badge? }], titre, texte, url, tag, badge, silencieux }
//                        réponse { ok, envoyes, expires: [endpoint], echecs }
//   GET  /cle-publique   { cle } : la clé publique VAPID (faite pour être donnée aux téléphones)
// Secrets du Worker : NOTIF_CLE (choisie par le gérant), VAPID_PUBLIQUE (point P-256 de 65 octets) et VAPID_PRIVEE (32 octets), en base64url.
const SUJET = 'https://corbeillepaulbert.github.io/etiquettes-corbeille/v2/'; // contact demandé par la RFC 8292
const TTL = 86400, ABONNEMENTS_MAX = 30, CORPS_MAX = 60000, DELAI_MS = 5000, CLE_MIN = 24;
// Seuls les services de notification des navigateurs : le relais ne peut pas servir à appeler une autre adresse.
const SERVICES = [/^([\w-]+\.)*push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*notify\.windows\.com$/];

const enc = new TextEncoder();
export const deB64 = t => Uint8Array.from(atob(String(t).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), c => c.charCodeAt(0));
export const enB64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const coller = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const rep = (code, corps) => new Response(JSON.stringify(corps), { status: code, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Comparaison à temps constant (sur les empreintes : la longueur de la phrase ne se devine pas non plus). */
async function egal(a, b) {
  const [x, y] = await Promise.all([a, b].map(async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(t))))));
  let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i];
  return d === 0;
}

async function hkdf(sel, cle, info, octets) {
  const k = await crypto.subtle.importKey('raw', cle, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info }, k, octets * 8));
}
const ecdh = { name: 'ECDH', namedCurve: 'P-256' };
/** Chiffrement d'un message Web Push (RFC 8291, aes128gcm, un seul enregistrement). `fixe` : sel et clé du test de la RFC. */
export async function chiffrer(texte, p256dh, auth, fixe = null) {
  const telephone = deB64(p256dh), secret = deB64(auth);
  if (telephone.length !== 65 || secret.length !== 16) throw new Error('abonnement illisible');
  const paire = fixe ? fixe.paire : await crypto.subtle.generateKey(ecdh, true, ['deriveBits']);
  const sel = fixe ? fixe.sel : crypto.getRandomValues(new Uint8Array(16));
  const serveur = new Uint8Array(await crypto.subtle.exportKey('raw', paire.publicKey));
  const commun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', telephone, ecdh, false, []) }, paire.privateKey, 256));
  const ikm = await hkdf(secret, commun, coller(enc.encode('WebPush: info\0'), telephone, serveur), 32);
  const cle = await hkdf(sel, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(sel, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cle, 'AES-GCM', false, ['encrypt']);
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, coller(enc.encode(texte), new Uint8Array([2])))); // 2 : dernier enregistrement
  return coller(sel, new Uint8Array([0, 0, 16, 0, serveur.length]), serveur, chiffre); // taille d'enregistrement 4096
}

/** Jeton VAPID (RFC 8292) pour un service de notification : 12 heures, signé en ES256. */
export async function jetonVapid(origine, env, maintenant = Date.now()) {
  const pub = deB64(env.VAPID_PUBLIQUE);
  const cle = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: enB64(pub.slice(1, 33)), y: enB64(pub.slice(33, 65)), d: env.VAPID_PRIVEE }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const t = [{ typ: 'JWT', alg: 'ES256' }, { aud: origine, exp: Math.floor(maintenant / 1000) + 43200, sub: SUJET }].map(x => enB64(enc.encode(JSON.stringify(x)))).join('.');
  return `${t}.${enB64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, enc.encode(t)))}`;
}

const court = (t, n) => Array.from(String(t ?? '')).slice(0, n).join('');
const entier = n => (Number.isInteger(n) && n >= 0 ? Math.min(n, 9999) : undefined);
function service(endpoint) { try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && SERVICES.some(r => r.test(u.hostname)) ? u : null; } catch (x) { return null; } }

async function envoyer(req, env) {
  const texte = await req.text(); if (texte.length > CORPS_MAX) return rep(413, { ok: false });
  let c; try { c = JSON.parse(texte); } catch (x) { return rep(400, { ok: false }); }
  if (!c || !Array.isArray(c.abonnements) || c.abonnements.length > ABONNEMENTS_MAX) return rep(400, { ok: false });
  const jetons = {}, expires = []; let envoyes = 0, echecs = 0;
  await Promise.all(c.abonnements.map(async a => {
    try {
      const u = service(a.endpoint); if (!u) { echecs++; return; }
      const charge = { titre: court(c.titre, 60), texte: court(a.texte ?? c.texte, 160), url: court(c.url, 120), tag: court(c.tag, 80), badge: entier(a.badge ?? c.badge), silencieux: !!c.silencieux };
      const corps = await chiffrer(JSON.stringify(charge), a.keys.p256dh, a.keys.auth);
      const jeton = await (jetons[u.origin] = jetons[u.origin] || jetonVapid(u.origin, env));
      const r = await fetch(a.endpoint, { method: 'POST', body: corps, redirect: 'manual', signal: AbortSignal.timeout(DELAI_MS),
        headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(TTL), Urgency: 'high', Authorization: `vapid t=${jeton}, k=${env.VAPID_PUBLIQUE}` } });
      if (r.status === 404 || r.status === 410) expires.push(a.endpoint); else if (r.ok) envoyes++; else echecs++;
    } catch (x) { echecs++; }
  }));
  return rep(200, { ok: true, envoyes, expires, echecs });
}

export default {
  async fetch(req, env) {
    const chemin = new URL(req.url).pathname;
    if (req.method === 'GET' && chemin === '/cle-publique') return env.VAPID_PUBLIQUE ? rep(200, { cle: env.VAPID_PUBLIQUE }) : rep(503, { ok: false, erreur: 'pas encore configuré' });
    if (req.method !== 'POST' || chemin !== '/envoyer') return rep(404, { ok: false });
    const cle = String(env.NOTIF_CLE || '').trim();
    if (cle.length < CLE_MIN || !env.VAPID_PUBLIQUE || !env.VAPID_PRIVEE) return rep(503, { ok: false, erreur: 'pas encore configuré' });
    if (!(await egal(req.headers.get('X-Pilot-Cle') || '', encodeURIComponent(cle)))) return rep(403, { ok: false });
    return envoyer(req, env);
  }
};
