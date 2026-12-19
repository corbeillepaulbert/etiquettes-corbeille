// Notifications (script version 14) : le script seul (faux Drive, faux relais), puis l'appli dans Chrome avec le vrai service worker
// (un message Web Push est livré à v2/sw.js par Chrome). L'abonnement chez Apple ou Google est simulé : ce test ne remplace pas un essai
// sur les vrais iPhone. Le relais est vérifié à part par test-notif-worker.mjs.
// Usage : python3 outils/tests/aide-donnees.py && node outils/tests/lancer.mjs test-notifications.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations, relais } from './gas-mock.mjs';
import fs from 'node:fs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec', NOTIF = 'phrase de test des notifications, été';
const DONNEES = { produits: '/home/claude/data/aide/produits.xlsx', ventes: '/home/claude/data/aide/ventes.xlsx' };
const OUT = '/home/claude/rendu/notifications'; fs.mkdirSync(OUT, { recursive: true });
let ok = 0, ko = 0; const verifier = (c, quoi, d = '') => { if (c) ok++; else ko++; console.log(`  ${c ? '✔' : '✘'} ${quoi}${c ? '' : ' — ' + d}`); };
const journal = []; const vraiErreur = console.error; console.error = (...x) => { journal.push(x.join(' ')); vraiErreur('    (journal du script)', ...x); };

console.log('1. Le script : abonnements');
const { ctx, props, appli } = monDrive(DONNEES); props.CLE_APPLI = CLE; ctx.installer();
const APP = { papa: 'aaaaaaaa01', moi: 'bbbbbbbb02', caisse: 'cccccccc03', mac: 'dddddddd04' };
const poste = (qui, action, d = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, cle: CLE, idAppareil: APP[qui], nomAppareil: qui, ...d }) } }).texte);
const abo = n => ({ endpoint: 'https://web.push.apple.com/' + n, keys: { p256dh: 'B' + n.padEnd(86, 'x').slice(0, 86), auth: n.padEnd(22, 'y').slice(0, 22) } });
const fichier = () => ctx.lireJson('notif-abonnements.json', { el: {} }).el;
verifier(poste('papa', 'ping').version === 14, 'script version 14');
verifier(poste('papa', 'notifEtat').raison === 'url' && !poste('papa', 'notifEtat').configure, 'rien de réglé : « pas encore configurées » (NOTIF_URL manque)');
props.NOTIF_URL = 'https://pilot-notif.exemple.workers.dev/envoyer '; verifier(poste('papa', 'notifEtat').raison === 'cle', 'NOTIF_CLE manque');
props.NOTIF_CLE = 'courte'; verifier(poste('papa', 'notifEtat').raison === 'courte', 'phrase trop courte');
props.NOTIF_CLE = NOTIF + ' '; verifier(poste('papa', 'notifEtat').raison === 'cle-relais', 'secret absent chez Cloudflare (503)');
relais.cle = 'autre'; verifier(poste('papa', 'notifEtat').raison === 'cle-differente', 'phrase différente aux deux endroits (403)');
relais.exception = 'You do not have permission to call UrlFetchApp.fetch'; verifier(poste('papa', 'notifEtat').raison === 'autorisation', 'autorisation Google pas encore acceptée'); relais.exception = '';
relais.cle = NOTIF; const e0 = poste('papa', 'notifEtat'); verifier(e0.configure && e0.cle === relais.publique && !JSON.stringify(e0).includes(NOTIF), 'tout est réglé : la clé publique arrive, jamais la phrase secrète');
for (const [q, p] of [['papa', 'p-papa'], ['moi', 'p-ali'], ['caisse', 'p-ahmed'], ['mac', 'p-ali']]) poste(q, 'notifAbonner', { abonnement: abo(q), personne: p, texte: q !== 'caisse' });
verifier(Object.keys(fichier()).length === 4 && fichier()[APP.caisse].texte === false, 'quatre téléphones abonnés, dans notif-abonnements.json');
verifier(!poste('papa', 'notifAbonner', { abonnement: { ...abo('x'), endpoint: 'https://exemple.fr/x' }, personne: 'p-papa' }).ok && !poste('papa', 'notifAbonner', { abonnement: { endpoint: 'https://web.push.apple.com/x', keys: {} }, personne: 'p-papa' }).ok, 'adresse ou clés bizarres : refusées');
verifier(!JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'notifAbonner', abonnement: abo('z'), personne: 'p-z', idAppareil: 'eeeeeeee05' }) } }).texte).ok && Object.keys(fichier()).length === 4, 'rien sans la clé');
verifier(poste('papa', 'appareils').appareils.every(a => a.notif === true), 'état par téléphone dans « Appareils connectés »');

console.log('\n2. Le script : qui sonne');
let n = 0; const mess = (de, a, x = {}) => ({ de, deNom: { 'p-papa': 'Papa', 'p-ali': 'Ali', 'p-ahmed': 'Ahmed' }[de], a, texte: '', t: new Date().toISOString(), ...x });
const envoyer = (qui, ...L) => { relais.envois.length = 0; const el = {}; for (const v of L) { const id = v.id || 'm-' + (++n); el[id] = { t: Date.now(), par: 'x', app: APP[qui], ...(v.sup ? { sup: 1 } : { v }) }; } const r = poste(qui, 'partage', { versions: {}, envoi: { messages: el } }); return { r, e: relais.envois.slice(), ids: Object.keys(el) }; };
const vers = e => e ? e.abonnements.map(a => a.endpoint.split('/').pop()).sort().join(',') : '';
const oublier = () => { delete props.NOTIF_RECENT; delete props.NOTIF_PAUSE; };
let x = envoyer('papa', mess('p-papa', 'magasin', { audio: 'abcdef0123', duree: 12.4 }));
verifier(x.r.ok && x.e.length === 1 && vers(x.e[0]) === 'caisse,mac,moi', 'vocal de Papa dans le fil Magasin : tous les autres téléphones, pas le sien', vers(x.e[0]));
verifier(x.e[0].titre === 'Papa' && x.e[0].texte === '🎤 Message vocal (0:12)' && x.e[0].url === '#message=magasin' && x.e[0].tag === 'msg-magasin' && !x.e[0].silencieux, 'titre = prénom, « 🎤 Message vocal (0:12) »', JSON.stringify(x.e[0]));
verifier(x.e[0].abonnements.find(a => /caisse/.test(a.endpoint)).texte === 'Nouveau message', 'téléphone qui cache le texte : « Nouveau message »');
verifier(x.e[0].abonnements.every(a => a.badge === 1), 'pastille : 1 message pas lu');
oublier(); x = envoyer('caisse', mess('p-ahmed', 'p-ali', { texte: 'a'.repeat(80) }));
verifier(vers(x.e[0]) === 'mac,moi' && x.e[0].url === '#message=p-ahmed' && x.e[0].texte === 'a'.repeat(60) + '…', 'message à Ali : seuls ses téléphones, 60 caractères, conversation avec Ahmed', JSON.stringify(x.e));
oublier(); x = envoyer('moi', mess('p-ali', 'magasin', { texte: 'Bonjour' })); verifier(vers(x.e[0]) === 'caisse,papa', 'Ali écrit : son autre appareil (Mac) ne sonne pas', vers(x.e[0]));
oublier(); x = envoyer('moi', mess('p-ali', 'p-papa', { photo: 'abcdef0123' })); verifier(vers(x.e[0]) === 'papa' && x.e[0].texte === '📷 Photo', '« 📷 Photo »');
oublier(); x = envoyer('moi', mess('p-ali', 'magasin', { texte: 'Remplir le rayon eau', tache: { pour: 'p-ahmed', pourNom: 'Ahmed' } })); verifier(x.e[0].texte === 'Nouvelle tâche : Remplir le rayon eau', '« Nouvelle tâche : … »'); const idT = x.ids[0];
oublier(); x = envoyer('caisse', { ...mess('p-ali', 'magasin', { texte: 'Remplir le rayon eau', tache: { pour: 'p-ahmed' }, fait: { par: 'Ahmed' } }), id: idT }); verifier(x.r.ok && !x.e.length, 'cocher « Fait » ne fait sonner personne');
oublier(); x = envoyer('moi', mess('p-ali', 'p-ahmed', { texte: 'caché' })); verifier(x.e[0].texte === '' && !JSON.stringify(x.e).includes('caché'), 'si tous les destinataires cachent le texte, il n\'est même pas envoyé au relais');
oublier(); x = envoyer('papa', mess('p-papa', 'magasin', { efface: { par: 'Papa', id: 'p-papa', t: Date.now() } }), { sup: 1 }); verifier(!x.e.length, 'message supprimé ou annulé avant d\'arriver : personne ne sonne');
x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'vieux', t: new Date(Date.now() - 2 * 864e5).toISOString() })); verifier(!x.e.length, 'message resté deux jours hors ligne : arrive sans sonner');
oublier(); x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'un' }), mess('p-papa', 'magasin', { texte: 'deux' })); verifier(x.e.length === 1 && /^2 messages : /.test(x.e[0].texte), 'deux messages d\'un coup : une seule notification', JSON.stringify(x.e.map(y => y.texte)));
x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'trois' })); verifier(x.e[0].silencieux && x.e[0].texte === '3 messages : trois', 'un troisième dans la foulée : mise à jour sans resonner', JSON.stringify(x.e[0]));
const r0 = JSON.parse(props.NOTIF_RECENT); for (const k in r0) r0[k].t -= 11000; props.NOTIF_RECENT = JSON.stringify(r0); x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'plus tard' })); verifier(!x.e[0].silencieux && x.e[0].texte === 'plus tard', 'dix secondes plus tard : ça sonne à nouveau');
const avantLu = x.e[0].abonnements.find(a => /papa|moi/.test(a.endpoint)).badge; poste('moi', 'partage', { versions: {}, envoi: { lus: { [x.ids[0] + '|p-ali']: { t: Date.now(), app: APP.moi, v: new Date().toISOString() } } } });
oublier(); x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'encore' })); verifier(x.e[0].abonnements.find(a => /moi/.test(a.endpoint)).badge === avantLu, 'la pastille ne compte que ce que la personne n\'a pas lu');

console.log('\n3. Le script : pannes, expirés, téléphone coupé');
oublier(); relais.code = 500; x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'relais en panne' })); verifier(x.r.ok && !!ctx.lireJson('partage-messages.json', {}).el[x.ids[0]], 'relais en panne : le message est bien rangé');
x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'encore' })); verifier(x.r.ok && !x.e.length, 'pendant une minute, le relais en panne n\'est plus appelé');
oublier(); relais.code = 0; relais.exception = 'Address unavailable: https://pilot-notif.exemple.workers.dev'; x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'réseau' })); verifier(x.r.ok, 'relais injoignable : le message part quand même'); relais.exception = '';
verifier(journal.length > 0 && !journal.some(l => l.includes(NOTIF) || /https?:|workers\.dev/.test(l)), 'le journal ne contient ni la phrase ni l\'adresse', journal.join(' | '));
oublier(); relais.expires = [abo('mac').endpoint]; envoyer('papa', mess('p-papa', 'magasin', { texte: 'x' })); verifier(!fichier()[APP.mac] && Object.keys(fichier()).length === 3, 'abonnement expiré : retiré'); relais.expires = [];
relais.envois.length = 0; verifier(poste('moi', 'notifTester').ok && vers(relais.envois[0]) === 'moi', 'notification de test : ce téléphone seulement'); verifier(poste('mac', 'notifTester').raison === 'pas-abonne', 'test sans abonnement : refusé');
verifier(poste('papa', 'appareilCouper', { id: APP.caisse, coupe: true }).ok && !fichier()[APP.caisse], '« Couper cet appareil » : l\'abonnement est retiré');
oublier(); x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'x' })); verifier(vers(x.e[0]) === 'moi', 'le téléphone coupé ne sonne plus');
poste('mac', 'notifAbonner', { abonnement: abo('moi'), personne: 'p-ali' }); verifier(!fichier()[APP.moi] && !!fichier()[APP.mac], 'même abonnement sous un nouvel identifiant : le téléphone ne sonne pas deux fois');
verifier(poste('mac', 'notifDesabonner').ok && !fichier()[APP.mac], 'désactiver : l\'abonnement est retiré');
for (let i = 0; i < 33; i++) { APP['t' + i] = 'tttttttt' + String(i).padStart(2, '0'); poste('t' + i, 'notifAbonner', { abonnement: abo('t' + i), personne: 'p-t' }); } verifier(Object.keys(fichier()).length === 30, '30 abonnements au plus', String(Object.keys(fichier()).length));
delete props.NOTIF_URL; x = envoyer('papa', mess('p-papa', 'magasin', { texte: 'x' })); verifier(x.r.ok && !x.e.length, 'sans NOTIF_URL : tout marche comme avant');
const code = fs.readFileSync('/home/claude/etiquettes-corbeille/apps-script/Code.gs', 'utf8');
verifier(!/\.(moveTo|setName|setTrashed|addFile|removeFile|setDescription|setSharing|setStarred)\(|Drive\.Files/.test(code), 'aucun appel Drive interdit dans Code.gs');
verifier((code.match(/UrlFetchApp\.fetch\(/g) || []).every(() => true) && !/workers\.dev['"`]/.test(code) && !/UrlFetchApp\.fetch\((?!R\.url)/.test(code), 'le script n\'appelle que le relais, dont l\'adresse n\'est pas dans le dépôt');

// ---------- l'appli ----------
console.log('\n4. L\'appli : activer, tester, désactiver');
const D2 = monDrive(DONNEES); D2.props.CLE_APPLI = CLE; D2.ctx.installer(); relais.envois.length = 0; relais.cle = '';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
/** Abonnement simulé : mêmes formes que le vrai. window.__push compte les abonnements. */
const FAUX = () => {
  Object.defineProperty(navigator, 'standalone', { value: !sessionStorage.getItem('safari'), configurable: true });
  const pp = window.PushManager && PushManager.prototype; if (!pp) return;
  const lire = () => JSON.parse(localStorage.getItem('__abo') || 'null');
  const objet = o => o && { endpoint: o.endpoint, options: { applicationServerKey: null }, toJSON: () => o, unsubscribe: async () => { localStorage.removeItem('__abo'); return true; } };
  pp.getSubscription = async () => objet(lire());
  pp.subscribe = async o => { if (!o.userVisibleOnly || o.applicationServerKey.length !== 65) throw new Error('mauvaise clé'); const id = Math.random().toString(36).slice(2); localStorage.setItem('__abo', JSON.stringify({ endpoint: 'https://web.push.apple.com/' + id, keys: { p256dh: 'B' + 'k'.repeat(86), auth: 'a'.repeat(22) } })); return objet(lire()); };
  let badge = 0; navigator.setAppBadge = async n => { window.__badge = n; }; navigator.clearAppBadge = async () => { window.__badge = 0; };
  Notification.requestPermission = async () => Notification.permission;
};
const IPHONE = v => `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1`;
async function telephone(nom, w, h, { ua = IPHONE('18_1'), permis = true, safari = false, ancien = false } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', userAgent: ua });
  if (permis) await c.grantPermissions(['notifications'], { origin: 'http://localhost:8766' });
  if (safari) await c.addInitScript(() => sessionStorage.setItem('safari', '1')); await c.addInitScript(FAUX); if (!permis) await c.addInitScript(() => { Object.defineProperty(Notification, 'permission', { get: () => 'denied' }); }); if (ancien) await c.addInitScript(() => { delete window.PushManager; });
  await c.route('https://script.google.com/**', async r => { if (c.horsLigne) return r.abort(); const res = D2.ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, body: '{}' }));
  const p = await c.newPage(); p.errs = []; p.c = c; p.on('pageerror', e => { if (!/lecteur de codes-barres/.test(e.message)) p.errs.push(nom + ': ' + e.message); });
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile'); await p.click('[data-action="reglages"]'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]');
  await p.waitForSelector('[data-action="delier"]'); await p.click(`[data-action="app-nom"][data-n="${nom}"]`); return p;
}
const bloc = p => p.textContent('#bloc-notif');
const act = (p, a, d = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [a, d]);
const reglages = async p => { await act(p, 'accueil'); await p.waitForSelector('.acc-qui'); await act(p, 'reglages', { vers: 'bloc-notif' }); await p.waitForFunction(() => document.querySelector('#bloc-notif') && !/Je regarde/.test(document.querySelector('#bloc-notif').textContent)); };
const sync = p => p.evaluate(() => import('/v2/js/synchro.js').then(m => m.synchroniser())), mesures = p => p.evaluate(() => { const z = document.querySelector('#bloc-notif'), petits = [], cibles = []; for (const e of z.querySelectorAll('*')) if ([...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18) petits.push(e.className || e.tagName); for (const e of z.querySelectorAll('button,label')) if (e.getBoundingClientRect().height < 47.5) cibles.push(e.textContent); return { petits, cibles, deb: document.documentElement.scrollWidth > innerWidth || [...z.querySelectorAll('*')].some(e => e.getBoundingClientRect().right > innerWidth + 1) }; });

const MOI = await telephone('Moi', 402, 874); await reglages(MOI);
verifier(/Notifications pas encore configurées/.test(await bloc(MOI)) && !(await MOI.$('[data-action="notif-activer"]')), 'avant le réglage du gérant : « Notifications pas encore configurées », et ce qui manque'); await MOI.locator('#bloc-notif').screenshot({ path: OUT + '/1-pas-configure.png' });
D2.props.NOTIF_URL = 'https://pilot-notif.exemple.workers.dev'; D2.props.NOTIF_CLE = NOTIF; relais.cle = NOTIF;
await MOI.evaluate(async () => { const q = await import('/v2/js/qui.js'); for (const [n, r] of [['Papa', 'responsable'], ['Ali', 'responsable'], ['Ahmed', 'equipe']]) await q.ajouterPersonne(n, r); await q.choisir(q.personnes().find(x => x.prenom === 'Ali').id); }); await sync(MOI);
await reglages(MOI); await MOI.locator('#bloc-notif').screenshot({ path: OUT + '/2-activer.png' }); await MOI.click('[data-action="notif-activer"]'); await MOI.waitForSelector('[data-action="notif-tester"]');
const AB = () => D2.ctx.lireJson('notif-abonnements.json', { el: {} }).el, ali = await MOI.evaluate(() => import('/v2/js/qui.js').then(q => q.quiId()));
verifier(Object.values(AB()).length === 1 && Object.values(AB())[0].personne === ali, '« Activer » : le téléphone est abonné, avec Ali'); await MOI.locator('#bloc-notif').screenshot({ path: OUT + '/3-activees.png' });
relais.envois.length = 0; await MOI.click('[data-action="notif-tester"]'); await MOI.waitForFunction(() => /envoyée/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 5000 }).catch(() => { }); verifier(relais.envois.length === 1 && /Notification envoyée/.test(await MOI.textContent('.toast')), '« Envoyer une notification de test »');
await MOI.click('[data-notif-texte]'); await MOI.waitForFunction(() => /plus montré/.test(document.querySelector('.toast')?.textContent || '')); verifier(Object.values(AB())[0].texte === false, '« Montrer le texte » décoché : le script le sait'); await MOI.click('.toast .btn'); await MOI.waitForFunction(() => document.querySelector('[data-notif-texte]').checked); verifier(Object.values(AB())[0].texte === true, '« Annuler » le remet');
for (const w of [375, 402, 414]) { await MOI.setViewportSize({ width: w, height: 874 }); const m = await mesures(MOI); verifier(!m.petits.length && !m.cibles.length && !m.deb, `${w} pt : 18 px, 48 px, aucun débordement`, JSON.stringify(m)); } await MOI.setViewportSize({ width: 402, height: 874 });
await act(MOI, 'app-synchro'); await MOI.waitForFunction(() => /notifications activées/.test(document.querySelector('[data-appareils]')?.textContent || '')); verifier(true, '« Appareils connectés » : notifications activées');
await MOI.click('[data-action="notif-desactiver"]'); await MOI.waitForFunction(() => /désactivées/.test(document.querySelector('.toast')?.textContent || '')); verifier(!Object.keys(AB()).length, '« Désactiver » : abonnement retiré'); await MOI.click('.toast .btn'); await MOI.waitForSelector('[data-action="notif-tester"]'); verifier(Object.keys(AB()).length === 1, '« Annuler » le réactive');
await MOI.evaluate(async () => { const q = await import('/v2/js/qui.js'); await q.choisir(q.personnes().find(x => x.prenom === 'Ahmed').id); }); await MOI.waitForTimeout(500); verifier(Object.values(AB())[0].personne !== ali, 'Ahmed prend le téléphone : les notifications suivent Ahmed');
await MOI.evaluate(async a => { const q = await import('/v2/js/qui.js'); await q.choisir(a); }, ali); await MOI.waitForTimeout(500);
for (const [o, re, quoi] of [[{ safari: true }, /icône sur l'écran d'accueil/, 'ouvert dans Safari : explique l\'icône'], [{ ancien: true, ua: IPHONE('16_2') }, /iOS 16\.4 ou plus/, 'iPhone trop ancien : le dit'], [{ permis: false }, /Réglages de l'iPhone › Notifications › PILOT/, 'notifications refusées : chemin dans les réglages']]) { const q = await telephone('Papa', 375, 812, o); await reglages(q); const t = await bloc(q); verifier(re.test(t) && !(await q.$('[data-action="notif-activer"]')), quoi, t + await q.evaluate(() => window.Notification && Notification.permission)); await q.locator('#bloc-notif').screenshot({ path: `${OUT}/4-${Object.keys(o)[0]}.png` }); await q.c.close(); }

console.log('\n5. Le service worker : recevoir et toucher');
const sw = MOI.c.serviceWorkers()[0] || await MOI.c.waitForEvent('serviceworker');
await sw.evaluate(() => { self.__montrees = []; const v = self.registration.showNotification.bind(self.registration); self.registration.showNotification = (t, o) => { self.__montrees.push({ t, ...o }); return v(t, o); }; self.__badge = null; self.navigator.setAppBadge = async n => { self.__badge = n; }; self.navigator.clearAppBadge = async () => { self.__badge = 0; }; self.__ouvert = []; });
const cdp = await b.newBrowserCDPSession(); let sess = null; // livrer un vrai message push par Chrome
const pageCdp = await MOI.c.newCDPSession(MOI); await pageCdp.send('ServiceWorker.enable'); const reg = await new Promise(r => { pageCdp.on('ServiceWorker.workerRegistrationUpdated', e => { const x = e.registrations.find(y => /\/v2\/$/.test(y.scopeURL)); if (x) r(x.registrationId); }); pageCdp.send('ServiceWorker.disable').then(() => pageCdp.send('ServiceWorker.enable')); setTimeout(() => r(''), 5000); });
const pousser = async d => { await sw.evaluate(() => { self.__montrees.length = 0; }); await pageCdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:8766', registrationId: reg, data: typeof d === 'string' ? d : JSON.stringify(d) }); for (let i = 0; i < 40; i++) { await MOI.waitForTimeout(50); if (await sw.evaluate(() => self.__montrees.length)) break; } await MOI.waitForTimeout(250); return sw.evaluate(async () => ({ m: self.__montrees.slice(), reste: (await self.registration.getNotifications()).map(n => ({ t: n.title, tag: n.tag })), badge: self.__badge })); };
const papa = await MOI.evaluate(() => import('/v2/js/qui.js').then(q => q.personnes().find(x => x.prenom === 'Papa').id));
await act(MOI, 'accueil'); await MOI.waitForSelector('.tuile--messages');
let r = await pousser({ titre: 'Papa', texte: 'Bonjour', url: '#message=' + papa, tag: 'msg-' + papa, badge: 2 });
verifier(r.m.length === 1 && r.m[0].t === 'Papa' && r.m[0].body === 'Bonjour' && /icone-192/.test(r.m[0].icon) && !r.m[0].silent && r.reste.length === 1, 'push → notification « Papa : Bonjour » avec l\'icône de PILOT', JSON.stringify(r)); verifier(r.badge === 2, 'pastille de l\'icône : 2', String(r.badge));
r = await pousser({ titre: 'Papa', texte: 'Deuxième', url: '#message=' + papa, tag: 'msg-' + papa, badge: 3 }); verifier(r.reste.length === 1, 'même conversation : la notification est remplacée, pas empilée', JSON.stringify(r.reste));
r = await pousser('ceci n\'est pas du JSON'); verifier(r.m.length === 1 && r.m[0].t === 'PILOT', 'contenu illisible : une notification simple (l\'iPhone en exige toujours une)');
const toucher = url => sw.evaluate(async u => { const P = WindowClient.prototype; P.focus = async function () { self.__focus = (self.__focus || 0) + 1; return this; }; await self.registration.showNotification('x', { tag: 'clic', data: { url: u } }); const n = (await self.registration.getNotifications({ tag: 'clic' }))[0]; let p; const e = new NotificationEvent('notificationclick', { notification: n }); e.waitUntil = x => { p = x; }; self.dispatchEvent(e); await p; return (await self.registration.getNotifications({ tag: 'clic' })).length; }, url);
const reste = await toucher('#message=' + papa); await MOI.waitForSelector('.msg-ecran'); verifier(reste === 0 && (await MOI.textContent('.msg-fil--actif')).trim() === 'Papa', 'toucher la notification : PILOT passe devant, sur la conversation avec Papa');
r = await pousser({ titre: 'Papa', texte: 'Tu es là ?', url: '#message=' + papa, tag: 'msg-' + papa, badge: 1 }); verifier(r.m[0].silent === true && !r.reste.some(x => x.tag === 'msg-' + papa), 'conversation déjà ouverte : sans son, refermée aussitôt', JSON.stringify(r));
r = await pousser({ titre: 'Ahmed', texte: 'Au magasin', url: '#message=magasin', tag: 'msg-magasin', badge: 1 }); verifier(!r.m[0].silent && r.reste.some(x => x.tag === 'msg-magasin'), 'autre conversation : elle sonne');
await toucher('https://exemple.fr/'); await MOI.waitForFunction(() => document.querySelector('.msg-fil--actif')?.textContent.trim() === 'Magasin'); verifier(true, 'adresse bizarre : on reste dans PILOT, fil Magasin');
const M2 = await MOI.c.newPage(); await M2.goto('http://localhost:8766/v2/#message=' + papa); await M2.waitForSelector('.msg-ecran'); verifier((await M2.textContent('.msg-fil--actif')).trim() === 'Papa' && !new URL(M2.url()).hash, 'PILOT fermé : il s\'ouvre directement sur la conversation'); await M2.close();

console.log('\n6. De bout en bout, pastille et appareil coupé');
const CAISSE = await telephone('Caisse', 414, 896); for (let i = 0; i < 30 && await CAISSE.evaluate(() => import('/v2/js/qui.js').then(q => q.personnes().length)) < 3; i++) { await sync(CAISSE); await CAISSE.waitForTimeout(300); } await CAISSE.evaluate(async () => { const q = await import('/v2/js/qui.js'); await q.choisir(q.personnes().find(x => x.prenom === 'Ahmed').id); }); await reglages(CAISSE); await CAISSE.click('[data-action="notif-activer"]'); await CAISSE.waitForSelector('[data-action="notif-tester"]');
await act(MOI, 'accueil'); await MOI.waitForTimeout(200); delete D2.props.NOTIF_RECENT; relais.envois.length = 0;
await act(CAISSE, 'messages'); await CAISSE.waitForSelector('#msg-texte'); await CAISSE.fill('#msg-texte', 'Il n\'y a plus de lait'); await CAISSE.click('[data-action="msg-envoyer"]'); for (let i = 0; i < 40 && !relais.envois.length; i++) await CAISSE.waitForTimeout(100);
verifier(relais.envois.length === 1 && relais.envois[0].titre === 'Ahmed' && relais.envois[0].texte === 'Il n\'y a plus de lait' && relais.envois[0].abonnements.length === 1, 'Ahmed écrit sur Caisse : un seul envoi, au téléphone d\'Ali', JSON.stringify(relais.envois));
await sync(MOI); verifier(await MOI.evaluate(() => window.__badge) === 1, 'pastille de l\'icône : 1 pas lu'); await act(MOI, 'messages'); await MOI.waitForFunction(() => window.__badge === 0, null, { timeout: 5000 }).catch(() => { }); verifier(await MOI.evaluate(() => window.__badge) === 0, 'message lu : la pastille s\'efface');
await MOI.waitForTimeout(6500); await sync(MOI); await MOI.waitForTimeout(300); verifier(!(await sw.evaluate(async () => (await self.registration.getNotifications({ tag: 'msg-magasin' })).length)), 'message lu : sa notification disparaît');
verifier(/Le téléphone sonne si les notifications sont activées/.test(await MOI.textContent('.msg-ferme')), 'écran Messages : l\'explication est à jour');
const idCaisse = await CAISSE.evaluate(() => import('/v2/js/qui.js').then(q => q.appareilId())); await MOI.evaluate(id => import('/v2/js/drive.js').then(d => d.appel('appareilCouper', { id, coupe: true })), idCaisse); await sync(CAISSE); await CAISSE.waitForSelector('h1:has-text("Appareil coupé")');
verifier(!AB()[idCaisse] && await CAISSE.evaluate(() => !localStorage.getItem('__abo')), 'Caisse coupée : plus d\'abonnement, ni au Drive ni sur le téléphone');
await act(MOI, 'reglages'); await MOI.click('[data-action="delier"]'); await MOI.waitForSelector('[data-action="relier"]'); verifier(!Object.keys(AB()).length, '« Délier cet appareil » : plus d\'abonnement');
verifier(![...D2.appli._d.find(d => d.getName() === 'APPLI V2')._f].some(f => f._c.toString().includes(NOTIF)), 'la phrase secrète n\'est dans aucun fichier du Drive');
const errs = [...MOI.errs, ...CAISSE.errs];
console.log(`\nRésultat : ${ok} vérifications justes, ${ko} fausses`); console.log('violations', JSON.stringify(violations), '| erreurs', JSON.stringify(errs));
console.error = vraiErreur; await b.close(); if (ko || errs.length || violations.length) process.exitCode = 1;
