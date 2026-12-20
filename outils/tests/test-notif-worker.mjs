// Relais de notifications (notif-worker/worker.js), sans navigateur ni réseau : chiffrement Web Push contre l'exemple de la RFC 8291
// (section 5 et annexe A), signature VAPID vérifiée (RFC 8292), Worker simulé : 503 sans NOTIF_CLE, 403 sans la bonne clé, envois
// déchiffrés comme le ferait le téléphone, abonnements expirés renvoyés, adresses autres que les services de notification refusées.
// Usage : node outils/tests/test-notif-worker.mjs
import worker, { chiffrer, jetonVapid, deB64, enB64 } from '../../notif-worker/worker.js';
import fs from 'node:fs'; import crypto2 from 'node:crypto';
let ok = 0, ko = 0; const verifier = (c, quoi, d = '') => { if (c) ok++; else ko++; console.log(`  ${c ? '✔' : '✘'} ${quoi}${c ? '' : ' — ' + d}`); };
const S = crypto.subtle, ecdh = { name: 'ECDH', namedCurve: 'P-256' };

console.log('1. Exemple de la RFC 8291');
const R = { texte: 'When I grow up, I want to be a watermelon', asPriv: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', asPub: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', uaPub: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg', sel: 'DGv6ra1nlYgDCS1FRnbzlw',
  attendu: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN' };
const p = deB64(R.asPub), jwk = { kty: 'EC', crv: 'P-256', x: enB64(p.slice(1, 33)), y: enB64(p.slice(33)) };
const paire = { privateKey: await S.importKey('jwk', { ...jwk, d: R.asPriv }, ecdh, false, ['deriveBits']), publicKey: await S.importKey('jwk', jwk, ecdh, true, []) };
const obtenu = enB64(await chiffrer(R.texte, R.uaPub, R.auth, { paire, sel: deB64(R.sel) }));
verifier(obtenu === R.attendu, 'le message chiffré est exactement celui de la RFC', obtenu);

/** Le téléphone : sa paire de clés, et le déchiffrement (écrit à part, avec node:crypto, pour ne pas vérifier le code avec lui-même). */
function telephone(endpoint) { const e = crypto2.createECDH('prime256v1'); e.generateKeys(); const auth = crypto2.randomBytes(16); return { e, auth, abo: { endpoint, keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } } }; }
function dechiffrer(t, corps) {
  const b = Buffer.from(corps), sel = b.subarray(0, 16), n = b[20], as = b.subarray(21, 21 + n), c = b.subarray(21 + n);
  const h = (s, k, i, l) => Buffer.from(crypto2.hkdfSync('sha256', k, s, i, l));
  const ikm = h(t.auth, t.e.computeSecret(as), Buffer.concat([Buffer.from('WebPush: info\0'), t.e.getPublicKey(), as]), 32);
  const d = crypto2.createDecipheriv('aes-128-gcm', h(sel, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), h(sel, ikm, Buffer.from('Content-Encoding: nonce\0'), 12));
  d.setAuthTag(c.subarray(-16)); const clair = Buffer.concat([d.update(c.subarray(0, -16)), d.final()]);
  if (clair[clair.length - 1] !== 2) throw new Error('fin de message absente'); return JSON.parse(clair.subarray(0, -1).toString());
}

console.log('\n2. Signature VAPID');
const kp = await S.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), priv = await S.exportKey('jwk', kp.privateKey);
const env = { VAPID_PUBLIQUE: enB64(await S.exportKey('raw', kp.publicKey)), VAPID_PRIVEE: priv.d };
async function lireJeton(j) { const [a, b, s] = j.split('.'); return { juste: await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, kp.publicKey, deB64(s), new TextEncoder().encode(a + '.' + b)), t: JSON.parse(Buffer.from(a, 'base64url')), c: JSON.parse(Buffer.from(b, 'base64url')) }; }
const j = await lireJeton(await jetonVapid('https://web.push.apple.com', env));
verifier(j.juste && j.t.alg === 'ES256' && j.c.aud === 'https://web.push.apple.com', 'jeton signé en ES256, vérifié avec la clé publique');
verifier(j.c.exp > Date.now() / 1000 && j.c.exp <= Date.now() / 1000 + 86400 && /^https:/.test(j.c.sub), 'valable moins de 24 heures, avec un contact');

console.log('\n3. Le Worker');
const CLE = 'une phrase d\'essai assez longue, été compris', envois = []; let statut = {}, duree = 0;
globalThis.fetch = async (u, o) => { envois.push({ u, o }); if (duree) await new Promise(r => setTimeout(r, duree)); if (statut[u] === 'panne') throw new Error('réseau'); return new Response(null, { status: statut[u] || 201 }); };
const appel = (chemin, o = {}) => worker.fetch(new Request('https://pilot-notif.test' + chemin, o), { ...env, NOTIF_CLE: CLE, ...o.env });
const poster = (corps, o = {}) => appel('/envoyer', { method: 'POST', headers: { 'X-Pilot-Cle': encodeURIComponent(o.cle ?? CLE) }, body: JSON.stringify(corps), env: o.env });
verifier((await (await appel('/cle-publique')).json()).cle === env.VAPID_PUBLIQUE, 'GET /cle-publique donne la clé publique');
let r = await poster({ abonnements: [] }, { env: { NOTIF_CLE: undefined } }); verifier(r.status === 503 && /pas encore configuré/.test(await r.text()), '503 « pas encore configuré » sans NOTIF_CLE');
verifier((await poster({ abonnements: [] }, { env: { NOTIF_CLE: 'courte' } })).status === 503, '503 si la phrase fait moins de 24 caractères');
r = await poster({ abonnements: [] }, { cle: 'une autre phrase de plus de 24 lettres' }); verifier(r.status === 403 && await r.text() === '{"ok":false}', '403 sans aucun détail avec une mauvaise clé');
verifier((await appel('/envoyer', { method: 'POST', body: '{}' })).status === 403 && !envois.length, '403 sans clé, rien n\'est envoyé');
verifier((await poster({ abonnements: [] })).status === 200, 'bonne clé (accents, espaces, apostrophe) : acceptée');
verifier((await appel('/')).status === 404 && (await appel('/envoyer')).status === 404, 'toute autre adresse : 404');
const A = telephone('https://web.push.apple.com/AAA'), B = telephone('https://web.push.apple.com/BBB'), C = telephone('https://fcm.googleapis.com/fcm/send/CCC'), D = telephone('https://web.push.apple.com/DDD');
statut = { [B.abo.endpoint]: 410, [D.abo.endpoint]: 'panne' };
r = await (await poster({ abonnements: [{ ...A.abo, badge: 3 }, B.abo, { ...C.abo, texte: 'Nouveau message' }, D.abo, { ...A.abo, endpoint: 'https://exemple.fr/x' }, { ...A.abo, endpoint: 'http://web.push.apple.com/x' }, { ...A.abo, endpoint: 'https://push.apple.com.exemple.fr/x' }, { ...A.abo, keys: { p256dh: 'AAAA', auth: 'AAAA' } }], titre: 'Papa', texte: 'Il reste 2 cafés ☕', url: '#message=magasin', tag: 'msg-magasin', badge: 1 })).json();
verifier(r.envoyes === 2 && r.expires.length === 1 && r.expires[0] === B.abo.endpoint && r.echecs === 5, 'envoyés, expirés (410) et échecs comptés', JSON.stringify(r));
verifier(envois.every(x => /^https:\/\/(web\.push\.apple\.com|fcm\.googleapis\.com)\//.test(x.u)), 'jamais d\'appel ailleurs que chez Apple, Google, Mozilla ou Microsoft');
const eA = envois.find(x => x.u === A.abo.endpoint), mA = dechiffrer(A, eA.o.body), mC = dechiffrer(C, envois.find(x => x.u === C.abo.endpoint).o.body);
verifier(mA.titre === 'Papa' && mA.texte === 'Il reste 2 cafés ☕' && mA.badge === 3 && mA.tag === 'msg-magasin', 'le téléphone déchiffre titre, texte, conversation et son nombre de non-lus', JSON.stringify(mA));
verifier(mC.texte === 'Nouveau message' && mC.badge === 1, 'un téléphone qui cache le texte reçoit « Nouveau message »', JSON.stringify(mC));
verifier(eA.o.headers.TTL === '86400' && eA.o.headers.Urgency === 'high' && eA.o.headers['Content-Encoding'] === 'aes128gcm', 'TTL 24 h, urgence haute, aes128gcm');
const v = await lireJeton(/vapid t=([^,]+), k=/.exec(eA.o.headers.Authorization)[1]); verifier(v.juste && v.c.aud === 'https://web.push.apple.com', 'en-tête VAPID juste pour ce service');
verifier((await poster({ abonnements: Array(31).fill(A.abo) })).status === 400, 'plus de 30 abonnements : refusé');
const code = fs.readFileSync(new URL('../../notif-worker/worker.js', import.meta.url), 'utf8');
verifier(!/console\.|\.put\(|caches\./.test(code), 'le code ne journalise rien et ne garde rien');
console.log(`\nRésultat : ${ok} vérifications justes, ${ko} fausses`); if (ko) process.exitCode = 1;
