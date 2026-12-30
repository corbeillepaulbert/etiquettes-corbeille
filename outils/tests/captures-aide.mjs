// Captures d'écran de l'Aide (session 15) : la vraie appli PILOT, à 414 points de large (téléphone Caisse, iPhone XS Max),
// avec des données d'exemple FICTIVES (outils/tests/aide-donnees.py) et un Drive simulé. Une capture par étape de fiche,
// le bouton à toucher entouré en orange. Résultat : v2/aide/captures/<fiche>-<n>.jpg (600 px de large).
// Usage : python3 outils/tests/aide-donnees.py && node outils/tests/lancer.mjs captures-aide.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations, relais, fichier } from './gas-mock.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';

const CLE = 'une-phrase-secrete-tres-longue-pour-le-test';
const URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
const BRUT = '/home/claude/rendu/aide-brut', SORTIE = '/home/claude/etiquettes-corbeille/v2/aide/captures';
fs.rmSync(BRUT, { recursive: true, force: true }); fs.mkdirSync(BRUT, { recursive: true }); fs.mkdirSync(SORTIE, { recursive: true });
const ean = n => { const b = '300000' + String(n).padStart(6, '0'); const s = [...b].reduce((t, c, i) => t + +c * (i % 2 ? 3 : 1), 0); return b + (10 - s % 10) % 10; };
const POIS = ean(1), HUILE = ean(4), SUCRE = ean(12), LAIT = ean(13), EAU = ean(16), SODA = ean(18), INCONNU = ean(99);

const { ctx, props, appli } = monDrive({ produits: '/home/claude/data/aide/produits.xlsx', ventes: '/home/claude/data/aide/ventes.xlsx' });
props.CLE_APPLI = CLE; ctx.installer();
props.NOTIF_URL = 'https://pilot-notif.exemple.workers.dev'; props.NOTIF_CLE = relais.cle = 'phrase de test pour les notifications'; // faux relais (gas-mock.mjs)
/** Abonnement aux notifications simulé : Chrome sans écran ne peut pas s'abonner pour de vrai. */
const PUSH = () => { if (!window.PushManager) return; let a = null; const p = PushManager.prototype; p.getSubscription = async () => a; p.subscribe = async () => (a = { endpoint: 'https://web.push.apple.com/exemple', options: {}, toJSON: () => ({ endpoint: 'https://web.push.apple.com/exemple', keys: { p256dh: 'B' + 'k'.repeat(86), auth: 'a'.repeat(22) } }), unsubscribe: async () => { a = null; return true; } }); Notification.requestPermission = async () => 'granted'; Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--lang=fr-FR'] });
const erreurs = [];

// Caméra simulée : une boîte de produit fictive avec un code-barres, dessinée dans un canvas (aucune vraie photo).
const CAMERA = () => {
  navigator.share = async () => { }; navigator.canShare = () => true; // comme sur iPhone : le bouton « Partager » existe
  window.BarcodeDetector = class { constructor() { } async detect() { return []; } }; // lecteur natif simulé : ne lit rien (le code est tapé)
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 1280;
  const dessiner = () => {
    const x = cv.getContext('2d'); x.fillStyle = '#3B3A36'; x.fillRect(0, 0, 720, 1280);
    x.fillStyle = '#6B5B45'; for (let y = 0; y < 1280; y += 320) x.fillRect(0, y + 280, 720, 24);
    x.fillStyle = '#F4EAD5'; x.fillRect(150, 380, 420, 520); x.fillStyle = '#C8553D'; x.fillRect(150, 380, 420, 120);
    x.fillStyle = '#fff'; x.font = 'bold 44px sans-serif'; x.fillText('POIS CHICHES', 190, 455);
    x.fillStyle = '#fff'; x.fillRect(220, 640, 280, 170); x.fillStyle = '#111';
    let px = 236; for (let i = 0; i < 46; i++) { const w = [3, 2, 5, 2, 3, 4][i % 6]; if (i % 2 === 0) x.fillRect(px, 655, w, 120); px += w + 2; }
    x.font = '22px monospace'; x.fillText('3000000000014', 272, 800);
  };
  dessiner();
  const flux = cv.captureStream(10); setInterval(dessiner, 200);
  const md = navigator.mediaDevices || {}; md.getUserMedia = async c => {
    if (!c || !c.audio) return flux;
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(), v = a.createOscillator(), vg = a.createGain(), w = a.createOscillator(), wg = a.createGain(), d = a.createMediaStreamDestination(); // une « voix » fictive
    o.frequency.value = 180; g.gain.value = 0.12; v.frequency.value = 0.9; vg.gain.value = 0.1; w.frequency.value = 2.3; wg.gain.value = 0.08; v.connect(vg).connect(g.gain); w.connect(wg).connect(g.gain); o.connect(g).connect(d); o.start(); v.start(); w.start(); await a.resume();
    return d.stream;
  }; md.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'x', label: 'Caméra arrière' }];
  try { Object.defineProperty(navigator, 'mediaDevices', { value: md }); } catch (e) { }
};

async function telephone(w = 414, h = 896, horloge = true) { // horloge : heure figée (pas pour l'inventaire, dont le code et le jeton suivent l'heure du script)
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  if (horloge) await c.clock.setFixedTime(new Date('2026-12-08T10:15:00'));
  await c.addInitScript(CAMERA); await c.addInitScript(PUSH);
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"status":0}' }));
  const p = await c.newPage(); p.on('pageerror', e => { if (!/lecteur de codes-barres pas encore installé/.test(e.message)) erreurs.push(e.message); }); // ZXing vient d'un CDN que ce bac à sable ne joint pas
  return { c, p };
}
const act = (p, action, data = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [action, data]);
const sansToast = p => p.evaluate(() => document.querySelectorAll('.toast-zone').forEach(x => x.remove()));
const pause = (p, ms = 300) => p.waitForTimeout(ms);

/** Entoure en orange le ou les éléments à toucher, puis prend la capture (brute, à 2×). */
const faites = [];
async function capture(p, nom, cibles = [], { defiler = true } = {}) {
  const L = (Array.isArray(cibles) ? cibles : [cibles]).filter(Boolean).map(x => typeof x === 'string' ? p.locator(x).first() : x);
  const H = []; for (const l of L) { await l.waitFor({ state: 'visible', timeout: 20000 }); H.push(await l.elementHandle()); }
  if (H[0] && defiler) await H[0].evaluate(el => el.scrollIntoView({ block: 'center' }));
  await pause(p, 250);
  await p.evaluate(els => {
    for (const el of els) {
      const r = el.getBoundingClientRect(), d = document.createElement('div'); d.className = 'repere-capture';
      d.style.cssText = `position:fixed;left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px;border:4px solid #E9893F;border-radius:18px;box-shadow:0 0 0 3px #FFFFFFCC;z-index:1000;pointer-events:none`;
      document.body.appendChild(d);
    }
  }, H);
  await p.screenshot({ path: `${BRUT}/${nom}.png` });
  await p.evaluate(() => document.querySelectorAll('.repere-capture').forEach(x => x.remove()));
  faites.push(nom); console.log('  capture', nom);
}
async function taperCode(p, code, continu = false) {
  if (!(await p.$('.scan-plein .feuille-saisie'))) await p.click('.scan-plein [data-t="taper"]');
  await p.fill('.scan-plein .feuille-saisie input', code); await p.click('.scan-plein .feuille-saisie button');
  if (!continu) await p.waitForSelector('.scan-plein', { state: 'detached' });
}
async function ouvrirFiche(p, code) { await act(p, 'accueil'); await act(p, 'ouvrir-fiche', { e: code }); await p.waitForSelector('.grand-prix'); await sansToast(p); }

// ---------- le téléphone Caisse, relié au Drive (fictif), avec trois personnes ----------
console.log('Téléphone Caisse (414 points)');
const T = await telephone(), p = T.p;
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('[data-action="reglages"]');
await act(p, 'reglages'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('#app [data-action="relier"]');
await p.waitForSelector('[data-action="delier"]'); await p.click('#app [data-action="app-nom"][data-n="Caisse"]');
await p.waitForFunction(() => import('/v2/js/donnees.js').then(d => Object.keys(d.etat.produits).length >= 24), null, { timeout: 120000, polling: 500 });
await p.fill('#pers-nom', 'Karim'); await p.selectOption('#pers-role', 'responsable'); await p.click('#app [data-action="pers-ajouter"]'); await pause(p);
for (const [n, pin] of [['Ahmed', '1234'], ['Nadia', '5678']]) { await p.fill('#cs-nom', n); await p.fill('#cs-pin', pin); await p.click('#app [data-action="caisse-ajouter"]'); await pause(p); }
await p.fill('#cs-resp', '9999'); await p.click('#app [data-action="caisse-resp"]'); await pause(p);
await act(p, 'fin-reglages');
await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); await d.ecrire('decouverteVue', true); });
// classement A/B/C/D fictif (lettre sur les étiquettes) : 1 à 24 en A, B, C, D tour à tour, le 7 pas encore classé
await p.evaluate(async codes => { const d = await import('/v2/js/donnees.js'); const classes = {}; codes.forEach((e, i) => { if (i !== 6) classes[e] = { c: 'ABCD'[i % 4], raison: 'exemple' }; }); await d.ecrire('classementABC', { au: '20261206', jo: 80, classes, compte: { A: 6, B: 6, C: 6, D: 5 }, nProduits: 24, calcule: Date.now() }); }, Array.from({ length: 24 }, (_, i) => ean(i + 1)));
await p.reload(); await p.waitForSelector('.acc-qui'); await pause(p, 2500); await sansToast(p);

// prénom et code
await capture(p, 'prenom-1', '.acc-qui [data-action="qui"]');
await act(p, 'qui'); await p.waitForSelector('[data-action="qui-choisir"]');
await capture(p, 'prenom-2', p.locator('[data-action="qui-choisir"]', { hasText: 'Ahmed' }));
await p.click('[data-action="qui-choisir"]:has-text("Ahmed")'); await p.fill('#qui-pin', '1234');
await capture(p, 'prenom-3', ['#qui-pin', '[data-action="qui-pin"]']);
await p.click('[data-action="qui-pin"]'); await p.waitForSelector('.acc-qui'); await pause(p, 400);
await capture(p, 'prenom-4', '.acc-qui [data-action="qui"]');
await sansToast(p);

// scanner
await capture(p, 'scanner-1', '.tuile--magasin');
await p.click('.tuile--magasin'); await p.waitForSelector('.scr__bas [data-action="scanner"]');
await capture(p, 'scanner-2', '.scr__bas [data-action="scanner"]');
await p.click('.scr__bas [data-action="scanner"]'); await p.waitForSelector('.scan-plein'); await pause(p, 1500);
await capture(p, 'scanner-3', ['.scan-cadre', '.scan-plein [data-t="taper"]']);
await taperCode(p, POIS); await p.waitForSelector('.grand-prix'); await pause(p, 500);
await capture(p, 'scanner-4', '.grand-prix');

// changer un prix
await p.fill('#fiche-pv', '3,20');
await capture(p, 'prix-1', '.carte:has(#fiche-pv)');
await capture(p, 'prix-2', '[data-action="prix-changer"]');
await p.click('[data-action="prix-changer"]'); await p.waitForSelector('.toast'); await pause(p, 300);
await capture(p, 'prix-3', '.toast');
await sansToast(p); await act(p, 'accueil'); await p.waitForSelector('[data-action="fac-fichiers"]');
await capture(p, 'prix-4', '#app [data-action="fac-fichiers"]');

// rayon vide
await act(p, 'mode', { mode: 'magasin' }); await p.fill('#rech', 'huile'); await p.click('#rech-res [data-action="ouvrir-fiche"]'); await p.waitForSelector('.grand-prix');
await capture(p, 'rayon-vide-1', '[data-action="rup-vide"]');
await p.click('[data-action="rup-vide"]'); await p.waitForSelector('.rup-carte');
await capture(p, 'rayon-vide-2', '.rup-carte');
await sansToast(p); await act(p, 'accueil'); await p.waitForSelector('[data-action="rup-liste"]');
await capture(p, 'rayon-vide-3', '#app [data-action="rup-liste"]');
await act(p, 'rup-liste'); await p.waitForSelector('[data-action="rup-remis"]');
await capture(p, 'rayon-vide-4', '[data-action="rup-remis"]');

// annuler
await ouvrirFiche(p, SUCRE); await p.click('[data-action="rup-vide"]'); await p.waitForSelector('.toast .btn');
await capture(p, 'annuler-1', '.toast .btn');
await p.click('.toast .btn'); await p.waitForSelector('[data-action="rup-vide"]'); await pause(p, 300);
await capture(p, 'annuler-2', '[data-action="rup-vide"]');
await ouvrirFiche(p, HUILE);
await capture(p, 'annuler-3', '[data-action="rup-remis"]');

// planche d'étiquettes
await act(p, 'accueil'); await p.waitForSelector('.tuile--petite[data-action="etiquettes"]');
await capture(p, 'planche-1', '.tuile--petite[data-action="etiquettes"]');
await act(p, 'etiquettes'); await p.waitForSelector('[data-action="etiq-scanner"]');
if (await p.$('[data-action="etiq-vider"]')) { await p.click('[data-action="etiq-vider"]'); await pause(p); await sansToast(p); }
await capture(p, 'planche-2', '[data-action="etiq-scanner"]');
await p.click('[data-action="etiq-scanner"]'); await p.waitForSelector('.scan-plein'); await pause(p, 800);
for (const n of [1, 2, 3, 5, 7, 9]) { await taperCode(p, ean(n), true); await pause(p, 200); }
await p.evaluate(() => document.activeElement && document.activeElement.blur());
await capture(p, 'planche-3', '.scan-plein [data-t="fini"]');
await p.click('.scan-plein [data-t="fini"]'); await p.waitForSelector('[data-planche]'); await pause(p, 2500);
await capture(p, 'planche-4', ['.planche-vue', '[data-action="etiq-pdf"]']);
await p.click('[data-action="etiq-pdf"]'); await p.waitForSelector('[data-action="etiq-partager"]', { timeout: 90000 }); await pause(p, 500); await sansToast(p);
await capture(p, 'planche-5', '[data-action="etiq-partager"]');

// la lettre sur l'étiquette, un rayon trié par lettre, la feuille « Où placer le produit »
await sansToast(p); await act(p, 'etiq-vue', { v: 'etiquette' }); await p.waitForSelector('[data-apercu]'); await pause(p, 1200);
await capture(p, 'lettre-1', '[data-apercu]');
await act(p, 'etiq-vue', { v: 'planche' }); await p.waitForSelector('.etiq-lettre'); await pause(p, 800);
await capture(p, 'lettre-2', '.etiq-lettre .carte');
await capture(p, 'lettre-3', '[data-action="etiq-rayon"]');
await p.click('[data-action="etiq-rayon"]'); await p.click('[data-action="etiq-rayon-choisir"][data-k="ray:EPICERIE"]'); await p.waitForSelector('[data-action="etiq-rayon-preparer"]');
await capture(p, 'lettre-4', ['.abc-legende', '[data-action="etiq-rayon-preparer"]'], { defiler: false });
await p.click('[data-action="etiq-rayon-preparer"]'); await p.waitForSelector('[data-planche]'); await pause(p, 2500); await sansToast(p);
await p.click('[data-action="etiq-legende"]'); await p.waitForSelector('[data-action="etiq-partager"]'); await pause(p, 400);
await capture(p, 'lettre-5', '[data-action="etiq-partager"]');

// étiquettes à refaire : deux prix changés à un export produits (fictif)
await p.evaluate(async ([a, c]) => { const d = await import('/v2/js/donnees.js'); const t = new Date().toISOString(); await d.ecrire('etiqChangements', { [a]: { r: 'prix', avant: 2.10, apres: 2.20, date: t }, [c]: { r: 'prix', avant: 3.00, apres: 3.20, date: t } }); }, [ean(10), ean(11)]);
await p.reload(); await p.waitForSelector('.acc-qui'); await pause(p, 1500); await sansToast(p);
await act(p, 'etiquettes'); await p.waitForSelector('[data-action="etiq-scanner"]');
if (await p.$('[data-action="etiq-vider"]')) { await p.click('[data-action="etiq-vider"]'); await pause(p); await sansToast(p); }
await capture(p, 'refaire-1', '.carte:has([data-action="etiq-refaire-voir"])');
await p.click('[data-action="etiq-refaire-voir"]'); await p.waitForSelector('[data-action="etiq-refaire-ignorer"]');
await capture(p, 'refaire-2', '#app .scr__corps .ligne');
await p.click('.scr__bas [data-action="etiquettes"]'); await p.waitForSelector('[data-action="etiq-refaire-tout"]');
await capture(p, 'refaire-3', '[data-action="etiq-refaire-tout"]');
await p.click('[data-action="etiq-refaire-tout"]'); await p.waitForSelector('[data-action="etiq-pdf"]'); await pause(p, 2000); await sansToast(p);
await capture(p, 'refaire-4', '[data-action="etiq-pdf"]');

// messages (écran comme WhatsApp, script version 13)
await act(p, 'accueil'); await p.waitForSelector('.tuile--messages');
await capture(p, 'messages-1', '.tuile--messages');
await act(p, 'messages'); await p.waitForSelector('#msg-texte');
await p.fill('#msg-texte', 'Il ne reste que 2 paquets de pois chiches.');
await capture(p, 'messages-2', ['.msg-fils', '#msg-texte', '[data-action="msg-envoyer"]'], { defiler: false });
await p.click('[data-action="msg-envoyer"]'); await p.waitForSelector('.msg--moi'); await pause(p, 6500); // « Annuler l'envoi » disparaît
await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); await d.ecrireSansSuivi('microExplique', true); });
await p.click('[data-msg-micro]'); await p.waitForSelector('[data-action="msg-vocal-oui"]'); await pause(p, 7300);
await capture(p, 'messages-3', ['[data-action="msg-vocal-non"]', '[data-action="msg-vocal-oui"]'], { defiler: false });
await p.click('[data-action="msg-vocal-oui"]'); await p.waitForSelector('.msg--moi [data-voc]'); await pause(p, 6500);
await capture(p, 'messages-4', ['[data-action="msg-vocal"]', '[data-action="msg-vitesse"]'], { defiler: false });
const photo = '/home/claude/rendu/aide-photo-rayon.jpg';
execFileSync('python3', ['-c', `from PIL import Image, ImageDraw
im = Image.new('RGB', (1200, 900), '#E8E2D6'); d = ImageDraw.Draw(im)
for y in (250, 520, 790): d.rectangle([0, y, 1200, y + 30], fill='#8A7457')
for i, x in enumerate(range(60, 1150, 120)):
    if i in (3, 4, 5): continue
    d.rectangle([x, 120, x + 90, 250], fill=['#C8553D', '#2E6E9E', '#D9A441'][i % 3]); d.rectangle([x, 390, x + 90, 520], fill=['#2E6E9E', '#D9A441', '#C8553D'][i % 3])
im.save('${photo}', quality=85)`]);
await p.click('[data-action="msg-plus"]'); await p.click('[data-action="msg-produit"]'); await p.waitForSelector('.scan-plein'); await taperCode(p, POIS); await p.waitForSelector('.msg__produit--joint');
await p.setInputFiles('[data-msg-photo]', photo); await p.waitForSelector('.msg-joint .msg__photo img'); await p.click('[data-action="msg-plus"]');
await capture(p, 'messages-5', ['label.msg-rond:has([data-msg-photo])', '[data-action="msg-plus"]', '[data-action="msg-produit"]'], { defiler: false });
await p.click('[data-msg-tache]'); await p.waitForSelector('#msg-pour'); await p.selectOption('#msg-pour', { label: 'Nadia' });
await capture(p, 'messages-6', ['label.msg-case:has([data-msg-tache])', '#msg-pour']);
await p.fill('#msg-texte', 'Remets des pois chiches en rayon.'); await p.click('[data-action="msg-envoyer"]'); await p.waitForSelector('.msg [data-action="msg-fait"]'); await pause(p, 6800);
await capture(p, 'messages-7', '.msg [data-action="msg-fait"]');
await p.click('.msg [data-action="msg-fait"]'); await pause(p, 600); await sansToast(p);
await p.locator('.msg--moi', { hasText: '2 paquets' }).click({ button: 'right' }); await p.waitForSelector('.msg-menu'); await pause(p, 300);
await capture(p, 'messages-8', ['[data-action="msg-repondre"]', '[data-action="msg-effacer-moi"]', '[data-action="msg-effacer-tous"]'], { defiler: false });
await p.click('.msg-menu .btn--discret');

// activer les notifications
await act(p, 'accueil'); await p.waitForSelector('.acc-qui'); await pause(p, 500); await sansToast(p);
await capture(p, 'notifications-1', '#app .scr__corps [data-action="reglages"]');
await act(p, 'reglages', { vers: 'bloc-notif' }); await p.waitForSelector('[data-action="notif-activer"]'); await pause(p, 600); await sansToast(p);
await capture(p, 'notifications-2', '[data-action="notif-activer"]');
await p.click('[data-action="notif-activer"]'); await p.waitForSelector('[data-action="notif-tester"]'); await pause(p, 300); await sansToast(p);
await capture(p, 'notifications-3', '[data-action="notif-tester"]');
await p.click('label:has([data-notif-texte])'); await p.waitForFunction(() => document.querySelector('.toast')); await sansToast(p);
await capture(p, 'notifications-4', 'label:has([data-notif-texte])');

// à qui demander
await act(p, 'accueil'); await p.waitForSelector('.aide-rond');
await capture(p, 'qui-demander-1', '.aide-rond');
await act(p, 'messages'); await p.waitForSelector('#msg-texte'); await pause(p, 800);
await capture(p, 'qui-demander-2', p.locator('[data-action="msg-fil"]', { hasText: 'Karim' }), { defiler: false });
await p.click('[data-action="msg-fil"]:has-text("Karim")'); await p.fill('#msg-texte', 'Le code PIN de Nadia ne marche plus sur le téléphone Caisse.');
await p.click('[data-action="msg-envoyer"]'); await p.waitForSelector('.msg-liste .msg'); await pause(p, 600);
await p.locator('.msg--moi').last().click({ button: 'right' }); await p.waitForSelector('.msg-menu a');
await capture(p, 'qui-demander-3', '.msg-menu a', { defiler: false });
await p.click('.msg-menu .btn--discret');

// produit inconnu
await act(p, 'mode', { mode: 'magasin' }); await p.click('.scr__bas [data-action="scanner"]'); await p.waitForSelector('.scan-plein');
await taperCode(p, INCONNU); await p.waitForSelector('h1:has-text("Code inconnu")'); await pause(p, 300);
await capture(p, 'inconnu-1', ['#app h1', '#app .scr__corps .carte']);
await act(p, 'accueil'); await p.waitForSelector('#app .lien[data-action="crees"]');
await act(p, 'inconnus'); await p.waitForSelector('.inc-carte'); await pause(p, 2500);
await capture(p, 'inconnu-2', '.cre-onglets [data-action="inconnus"]');
await act(p, 'messages'); await p.click('[data-action="msg-fil"]:has-text("Karim")'); await p.waitForSelector('#msg-texte');
await p.fill('#msg-texte', 'Produit pas en caisse : quel prix ?'); await p.click('[data-action="msg-plus"]'); await p.click('[data-action="msg-produit"]'); await p.waitForSelector('.scan-plein'); await taperCode(p, INCONNU); await p.waitForSelector('.msg__produit--joint');
await capture(p, 'inconnu-3', ['.msg__produit--joint', '#msg-texte']);
await p.click('[data-action="msg-sans-produit"]'); await p.fill('#msg-texte', '');

// sans réseau
await T.c.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline')));
await ouvrirFiche(p, LAIT); await p.click('[data-action="rup-vide"]'); await pause(p, 300); await sansToast(p);
await capture(p, 'sans-reseau-2', ['.grand-prix', '.rup-carte']);
await act(p, 'accueil'); await p.waitForSelector('[data-synchro]'); await pause(p, 500);
await capture(p, 'sans-reseau-1', '[data-synchro]');
await T.c.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online')));
await p.waitForFunction(() => /À jour/.test(document.querySelector('[data-synchro]')?.textContent || ''), null, { timeout: 60000, polling: 500 }).catch(() => console.warn('  (la pastille n\'est pas repassée « À jour »)'));
await act(p, 'accueil'); await p.waitForSelector('[data-synchro]'); await pause(p, 300); await sansToast(p);
await capture(p, 'sans-reseau-3', '[data-synchro]');

// produit inconnu en mode caisse (le téléphone passe en mode caisse, puis en sort avec le PIN du responsable)
await act(p, 'reglages'); await p.waitForSelector('#app [data-action="caisse-activer"]'); await p.click('#app [data-action="caisse-activer"]'); await p.waitForSelector('[data-action="caisse-scanner"]');
await p.click('[data-action="caisse-scanner"]'); await p.waitForSelector('.scan-plein'); await taperCode(p, INCONNU);
await p.waitForSelector('#cs-signe'); await pause(p, 1200); await p.fill('#cs-signe', '1234');
await capture(p, 'inconnu-4', ['#cs-signe', '[data-action="caisse-signaler"]']);
await p.click('[data-action="caisse-signaler"]'); await pause(p, 500);
await p.screenshot({ path: '/home/claude/rendu/aide-caisse-merci.png' });

// ---------- inventaire : le gérant ouvre, une inventoriste compte (414 points) ----------
console.log('Inventaire');
const G = await telephone(402, 874, false), g = G.p;
await g.goto('http://localhost:8766/v2/'); await g.waitForSelector('[data-action="reglages"]');
await act(g, 'reglages'); await g.fill('#drv-url', URL_EXEC); await g.fill('#drv-cle', CLE); await g.click('#app [data-action="relier"]'); await g.waitForSelector('[data-action="delier"]'); await g.click('#app [data-action="app-nom"][data-n="Moi"]'); await act(g, 'fin-reglages');
await g.waitForFunction(() => import('/v2/js/donnees.js').then(d => Object.keys(d.etat.produits).length >= 24), null, { timeout: 120000, polling: 500 });
for (let i = 0; i < 10 && !(await g.$('[data-ecran^="inv-"]')); i++) { await pause(g, 2000); await act(g, 'mode', { mode: 'inventaire' }); await pause(g, 1500); }
await g.waitForSelector('[data-ecran="inv-preparer"], [data-ecran="inv-gerant"]', { timeout: 60000 }).catch(async x => { console.log((await g.textContent('#app')).slice(0, 400)); throw x; });
if (await g.$('[data-ecran="inv-preparer"]')) {
await g.click('[data-action="inv-ouvrir"]'); await g.waitForSelector('[data-ecran="inv-gerant"]', { timeout: 30000 }); }
await g.click('[data-action="inv-code"]'); await g.waitForSelector('.inv-code');
const code = (await g.textContent('.inv-code')).replace(/\D/g, '');
const lien = await g.evaluate(() => import('/v2/js/drive.js').then(m => m.lienInventaire()));
const I = await telephone(414, 896, false), q = I.p;
await q.goto(lien.replace('https://corbeillepaulbert.github.io/etiquettes-corbeille', 'http://localhost:8766')); await q.waitForSelector('[data-ecran="inv-entrer"]');
await q.fill('#inv-prenom', 'Nadia'); await q.fill('#inv-code', code);
await capture(q, 'inventaire-1', ['#inv-code', '[data-action="inv-entrer"]']);
await q.click('[data-action="inv-entrer"]'); await q.waitForSelector('[data-ecran="inv-zones"] [data-action="inv-zone"]', { timeout: 30000 }); await pause(q, 800);
await capture(q, 'inventaire-2', '[data-action="inv-zone"]');
await q.click('[data-action="inv-zone"] >> nth=0'); await q.waitForSelector('[data-ecran="inv-compter"]');
await capture(q, 'inventaire-3', '[data-action="inv-scanner"]');
const compter = async (e, n, prendre = '') => {
  await q.click('[data-action="inv-scanner"]'); await q.waitForSelector('.scan-plein'); await taperCode(q, e); await q.waitForSelector('.inv-pave');
  for (const ch of String(n)) await q.click(`[data-action="inv-touche"][data-v="${ch}"]`);
  if (prendre) await capture(q, prendre, ['[data-inv-qte]', '[data-action="inv-valider"][data-suite]']);
  await q.click('[data-action="inv-valider"]:not([data-suite])'); await pause(q, 400); await sansToast(q);
};
await compter(EAU, 24, 'inventaire-4'); await compter(SODA, 12);
await capture(q, 'inventaire-5', '[data-action="inv-finie"]');
await I.c.setOffline(true); await q.evaluate(() => window.dispatchEvent(new Event('offline')));
await compter(LAIT, 30);
await capture(q, 'sans-reseau-4', '#app .bandeau');

// ---------- produits créés en caisse : une seconde liste de produits et l'index des premières ventes (fictifs) ----------
console.log('Créés en caisse');
appli._d.find(d => d.getName() === 'EXPORTS STOREPOS')._f.push(fichier('PRODUITS STOREPOS 05_12_26.xlsx', fs.readFileSync('/home/claude/data/aide/produits-2.xlsx'), { ro: true, cree: new Date('2026-12-05T12:00:00') }));
appli._d.find(d => d.getName() === 'APPLI V2').createFile('index-produits.json', JSON.stringify({ maj: '2026-12-07T05:00:00Z', index: { [ean(31)]: ['20261203', '20261207', 4], [ean(32)]: ['20261204', '20261204', 1], [ean(33)]: ['20261206', '20261206', 1] } }));
const K = await telephone(), k = K.p;
await k.goto('http://localhost:8766/v2/'); await k.waitForSelector('[data-action="reglages"]');
await act(k, 'reglages'); await k.fill('#drv-url', URL_EXEC); await k.fill('#drv-cle', CLE); await k.click('#app [data-action="relier"]'); await k.waitForSelector('[data-action="delier"]'); await k.click('#app [data-action="app-nom"][data-n="Papa"]'); await act(k, 'fin-reglages');
await k.evaluate(async () => { const d = await import('/v2/js/donnees.js'); await d.ecrire('decouverteVue', true); });
await k.waitForFunction(() => import('/v2/js/crees.js').then(m => m.nbCrees() === 3), null, { timeout: 120000, polling: 500 });
await k.reload(); await k.waitForSelector('.cre-resume'); await pause(k, 2500); await sansToast(k);
await capture(k, 'crees-1', '.cre-resume');
await k.click('.cre-resume'); await k.waitForSelector('.cre-carte'); await capture(k, 'crees-2', '.cre-carte [data-action="cre-ouvrir"]');
await act(k, 'cre-ouvrir', { k: ean(32) }); await k.waitForSelector('#cre-nom'); await pause(k, 1200); await k.fill('#cre-nom', 'THE VERT 500G');
await capture(k, 'crees-3', ['#cre-nom', '[data-action="cre-enregistrer"]']);
await k.click('[data-action="cre-enregistrer"]'); await pause(k, 400); await sansToast(k); await act(k, 'fac-retirer-mod', { e: POIS }); await pause(k, 300); await sansToast(k); await act(k, 'fac-fichiers'); await k.waitForSelector('[data-action="fac-creer-import"]');
await capture(k, 'crees-4', '[data-action="fac-creer-import"]');

// ---------- conversion : 600 px de large, JPEG ----------
const attendues = JSON.parse(fs.readFileSync('/home/claude/etiquettes-corbeille/v2/aide/fiches.json', 'utf8')).fiches.flatMap(f => f.captures).map(x => x.replace(/\.jpg$/, ''));
const manquent = attendues.filter(x => !faites.includes(x));
execFileSync('python3', ['-c', `import sys, os
from PIL import Image
for n in sys.argv[2:]:
    im = Image.open(os.path.join('${BRUT}', n + '.png')).convert('RGB')
    im = im.resize((600, round(im.height * 600 / im.width)), Image.LANCZOS)
    im.save(os.path.join('${SORTIE}', n + '.jpg'), quality=80, optimize=True, progressive=True)`, 'x', ...faites]);
console.log(`\n${faites.length} captures dans v2/aide/captures | manquent : ${manquent.join(', ') || 'aucune'}`);
console.log('violations', JSON.stringify(violations), '| erreurs', JSON.stringify(erreurs));
await b.close();
