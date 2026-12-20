// Messagerie « comme WhatsApp » (script version 13) : trois téléphones (Papa 375, Moi 402, Caisse 414), trois bases IndexedDB, faux Drive.
// Micro simulé (faux MediaRecorder qui rend un vrai son WAV), puis un enregistrement avec le vrai MediaRecorder de Chrome et un faux micro.
// Vérifie : envoi, réception, lecture, « Écouté », hors ligne puis retour, suppression pour tous (photo et vocal vidés) et pour moi,
// « Annuler », suppression contre modification hors ligne, réponse citée, limites du script, anciennes photos, messages croisés,
// rythme de 5 secondes, clavier, mise en page. Données fictives : python3 outils/tests/aide-donnees.py
// Usage : node outils/tests/lancer.mjs test-messages-vocaux.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations } from './gas-mock.mjs';
import fs from 'node:fs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
const { ctx, props, appli } = monDrive({ produits: '/home/claude/data/aide/produits.xlsx', ventes: '/home/claude/data/aide/ventes.xlsx' }); props.CLE_APPLI = CLE; ctx.installer();
const out = '/home/claude/rendu/messages'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
let ok = 0, ko = 0; const verifier = (c, quoi, d = '') => { if (c) ok++; else ko++; console.log(`  ${c ? '✔' : '✘'} ${quoi}${c ? '' : ' — ' + d}`); };

/** Faux micro : getUserMedia et MediaRecorder simulés. window.__micro règle le refus, la durée et les types acceptés. */
const FAUX = () => {
  window.__micro = { refus: false, demandes: 0, arretes: 0, options: null };
  const wav = s => { const n = Math.round(8000 * s), v = new DataView(new ArrayBuffer(44 + n)), t = (o, x) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); t(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128 + 40 * Math.sin(i / 3)); return v.buffer; };
  const vraiFlux = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices), Vrai = window.MediaRecorder;
  navigator.mediaDevices.getUserMedia = async c => { window.__micro.demandes++; if (window.__micro.refus) throw new DOMException('non', 'NotAllowedError'); const f = await vraiFlux(c); f.getTracks().forEach(t => { const s = t.stop.bind(t); t.stop = () => { window.__micro.arretes++; s(); }; }); return f; };
  window.MediaRecorder = class { constructor(f, o) { if (window.__micro.vrai) { const r = new Vrai(f, o); window.__micro.options = { ...o, mimeType: r.mimeType }; return r; } this.state = 'inactive'; this.mimeType = 'audio/mp4'; window.__micro.options = o; } start() { this.state = 'recording'; this.t = performance.now(); } stop() { this.state = 'inactive'; const d = window.__micro.duree || Math.max(0.2, (performance.now() - this.t) / 1000); setTimeout(() => { this.ondataavailable({ data: new Blob([wav(d)], { type: 'audio/mp4' }) }); this.onstop(); }, 20); } static isTypeSupported(t) { return window.__micro.vrai ? Vrai.isTypeSupported(t) : /mp4/.test(t); } };
};
const appels = [];
async function telephone(nom, largeur, hauteur) {
  const c = await b.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['microphone', 'clipboard-read', 'clipboard-write'], locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  await c.addInitScript(FAUX);
  await c.route('https://script.google.com/**', async r => {
    if (c.horsLigne) return r.abort('internetdisconnected');
    const corps = r.request().postData(); appels.push({ nom, action: JSON.parse(corps).action, t: Date.now() });
    const res = ctx.doPost({ postData: { contents: corps } }); if (c.lenteur) await new Promise(x => setTimeout(x, c.lenteur));
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte });
  });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, body: '{}' }));
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => { if (!/lecteur de codes-barres/.test(e.message)) p.errs.push(nom + ': ' + e.message); }); p.c = c; p.nom = nom;
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
  await p.click('[data-action="reglages"]'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]');
  await p.waitForSelector('[data-action="delier"]'); await p.click(`[data-action="app-nom"][data-n="${nom}"]`); await p.click('[data-action="fin-reglages"]');
  await p.waitForFunction(() => import('/v2/js/donnees.js').then(d => Object.keys(d.etat.produits).length >= 24), null, { timeout: 60000, polling: 300 }); await p.waitForTimeout(500);
  return p;
}
const val = (p, cle) => p.evaluate(k => import('/v2/js/donnees.js').then(m => m.lire(k, null)), cle);
const sync = async p => { for (let i = 0; i < 40; i++) { const r = await p.evaluate(() => import('/v2/js/synchro.js').then(m => m.synchroniser())); if (r.raison !== 'déjà en cours') break; await p.waitForTimeout(60); } await p.evaluate(() => import('/v2/js/messages.js').then(m => m.envoyerMediasEnAttente())); };
const tous = async () => { for (let i = 0; i < 2; i++) for (const p of T) await sync(p); };
const accueil = p => p.evaluate(() => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = 'accueil'; document.getElementById('app').appendChild(x); x.click(); });
const messages = async p => { await accueil(p); await p.waitForSelector('.tuile--messages'); await p.click('[data-action="messages"]'); await p.waitForSelector('.msg-ecran'); await p.waitForTimeout(150); };
const V2 = () => appli._d.find(d => d.getName() === 'APPLI V2')._f, fichiers = re => V2().filter(f => re.test(f.getName())), contenu = f => JSON.parse(f._c.toString());
const marques = () => ctx.lireJson('partage-messages.json', { el: {} }).el;
const ecrire = async (p, t) => { await p.fill('#msg-texte', t); await p.click('[data-action="msg-envoyer"]'); };
const menu = async (p, sel) => { await p.locator(sel).last().click({ button: 'right' }); await p.waitForSelector('.msg-menu'); };
const sansToast = p => p.evaluate(() => document.querySelectorAll('.toast-zone').forEach(x => x.remove()));
async function vocal(p, ms = 1200) { await p.click('[data-msg-micro]'); await p.waitForTimeout(80); const c = await p.$('[data-action="msg-micro-oui"]'); if (c) await c.click(); await p.waitForSelector('[data-action="msg-vocal-oui"]'); await p.waitForTimeout(ms); }
const enBas = p => p.evaluate(() => { const c = document.querySelector('.msg-ecran .scr__corps'); return c.scrollHeight - c.scrollTop - c.clientHeight < 3; });

const PAPA = await telephone('Papa', 375, 812), MOI = await telephone('Moi', 402, 874), CAISSE = await telephone('Caisse', 414, 896), T = [PAPA, MOI, CAISSE];
await PAPA.evaluate(async () => { const q = await import('/v2/js/qui.js'); await q.ajouterPersonne('Papa', 'responsable'); await q.ajouterPersonne('Ali', 'responsable'); await q.ajouterPersonne('Ahmed', 'equipe'); });
await tous(); const ID = {};
for (const [p, n] of [[PAPA, 'Papa'], [MOI, 'Ali'], [CAISSE, 'Ahmed']]) ID[n] = await p.evaluate(async n => { const q = await import('/v2/js/qui.js'); const x = q.personnes().find(y => y.prenom === n); await q.choisir(x.id); return x.id; }, n);

console.log('\n1. Un vocal de Papa, de bout en bout');
await messages(PAPA); await messages(MOI);
verifier(await PAPA.$eval('.msg-fil--actif', e => e.textContent.trim()) === 'Magasin', 'le fil « Magasin » est ouvert d\'office');
await PAPA.click('[data-msg-micro]'); await PAPA.waitForSelector('[data-action="msg-micro-oui"]');
verifier(/l'iPhone va demander le micro/.test(await PAPA.textContent('[data-msg-vocal]')) && await PAPA.evaluate(() => window.__micro.demandes) === 0, 'première fois : une phrase avant la question de l\'iPhone');
await PAPA.screenshot({ path: out + '/1-explication-375.png' });
await PAPA.click('[data-action="msg-micro-oui"]'); await PAPA.waitForSelector('[data-action="msg-vocal-oui"]'); await PAPA.waitForTimeout(2300);
const temps = await PAPA.textContent('[data-vocal-temps]'), nbBarres = await PAPA.$$eval('[data-vocal-onde] i', e => e.length);
verifier(temps === '0:02' && nbBarres > 10, 'la durée défile et l\'onde se dessine', `${temps} ${nbBarres}`);
await PAPA.screenshot({ path: out + '/2-enregistrement-375.png' });
const opt = await PAPA.evaluate(() => window.__micro.options);
verifier(/^audio\/mp4/.test(opt.mimeType) && opt.audioBitsPerSecond <= 48000 && opt.audioBitsPerSecond >= 32000, 'audio/mp4, débit entre 32 et 48 kb/s', JSON.stringify(opt));
await PAPA.click('[data-action="msg-vocal-oui"]'); await PAPA.waitForSelector('.msg--moi [data-voc]');
verifier(await PAPA.evaluate(() => window.__micro.arretes) >= 1, 'le micro est rendu à l\'iPhone dès la fin');
verifier(!!(await PAPA.$('[data-action="msg-annuler"]')), '« Annuler l\'envoi » sous le vocal');
await PAPA.waitForFunction(() => document.querySelector('.msg--moi .msg__suivi')?.getAttribute('aria-label') === 'parti', null, { timeout: 8000 }).catch(() => { });
verifier(await PAPA.$eval('.msg--moi .msg__suivi', e => e.getAttribute('aria-label')) === 'parti', 'horloge puis coche une fois parti');
const fa = fichiers(/^audio-/); verifier(fa.length === 1 && contenu(fa[0]).mime === 'audio/mp4' && contenu(fa[0]).audio.length > 1000, 'un fichier audio-<id>.json dans APPLI V2');
verifier(!JSON.stringify(marques()).includes(contenu(fa[0]).audio.slice(0, 200)), 'le son n\'est pas dans le fichier des messages');
await sync(MOI); await MOI.waitForSelector('[data-voc]');
verifier(/Papa/.test(await MOI.textContent('.msg__qui')) && !!(await MOI.$('.voc--neuf')), 'Ali reçoit le vocal de Papa, marqué « pas encore écouté »');
await MOI.waitForTimeout(400); await MOI.screenshot({ path: out + '/3-vocal-recu-402.png' });
await sync(MOI); await sync(PAPA);
verifier(/^Lu$/.test((await PAPA.textContent('.msg--moi .msg__suivi')).trim()), 'Papa voit « Lu »', await PAPA.textContent('.msg--moi .msg__suivi'));
await MOI.click('[data-action="msg-vocal"]'); await MOI.waitForFunction(() => document.querySelector('[data-voc]').dataset.etat === 'joue', null, { timeout: 5000 }).catch(() => { }); await MOI.waitForTimeout(700);
const av = await MOI.evaluate(() => ({ e: document.querySelector('[data-voc]').dataset.etat, n: document.querySelectorAll('.voc__onde i.passe').length }));
verifier(av.e === 'joue' && av.n > 0, 'Ali l\'écoute : lecture en cours, la barre avance', JSON.stringify(av));
await MOI.click('[data-action="msg-vocal"]'); await MOI.waitForTimeout(150); verifier(await MOI.$eval('[data-voc]', e => e.dataset.etat) === 'pause', 'pause');
const vit = []; for (let i = 0; i < 3; i++) { await MOI.click('[data-action="msg-vitesse"]'); vit.push(await MOI.textContent('.voc__vitesse')); } verifier(vit.join(' ') === '×1,5 ×2 ×1', 'vitesse ×1 / ×1,5 / ×2', vit.join(' '));
await sync(MOI); await sync(PAPA);
verifier(/Écouté/.test(await PAPA.textContent('.msg--moi .msg__suivi')), 'Papa voit « Écouté »');
verifier(!(await MOI.$('.voc--neuf')), 'le vocal n\'est plus « neuf » chez Ali');

console.log('\n2. Deux vocaux, un seul à la fois ; supprimer l\'enregistrement ; garder le doigt appuyé');
await vocal(PAPA, 1500); await PAPA.click('[data-action="msg-vocal-oui"]'); await tous();
await MOI.waitForFunction(() => document.querySelectorAll('[data-voc]').length === 2);
await MOI.locator('[data-action="msg-vocal"]').nth(0).click(); await MOI.waitForTimeout(250); await MOI.locator('[data-action="msg-vocal"]').nth(1).click(); await MOI.waitForTimeout(300);
const et = await MOI.$$eval('[data-voc]', e => e.map(x => x.dataset.etat || '')); verifier(et[0] === '' && et[1] === 'joue', 'le deuxième coupe le premier', JSON.stringify(et));
await accueil(MOI); await MOI.waitForTimeout(150); verifier(await MOI.evaluate(() => import('/v2/js/vocal.js').then(m => !m.L.joue && !m.L.id)), 'quitter l\'écran arrête la lecture'); await messages(MOI);
await vocal(PAPA, 900); await PAPA.click('[data-action="msg-vocal-non"]'); await PAPA.waitForSelector('.toast .btn');
verifier(!(await PAPA.$('[data-action="msg-vocal-oui"]')) && await PAPA.isVisible('[data-msg-micro]'), 'enregistrement supprimé');
await PAPA.click('.toast .btn'); verifier(await PAPA.isVisible('[data-action="msg-vocal-oui"]'), '« Annuler » le fait revenir, prêt à envoyer'); await PAPA.click('[data-action="msg-vocal-non"]'); await sansToast(PAPA);
const doigt = async (ms, dx) => { const r = await (await PAPA.$('[data-msg-micro]')).boundingBox(), x = r.x + 20, y = r.y + 20; await PAPA.mouse.move(x, y); await PAPA.mouse.down(); await PAPA.waitForTimeout(ms); const aide = await PAPA.isVisible('.msg-vocal__glisse'); if (dx) await PAPA.mouse.move(x - dx, y, { steps: 5 }); await PAPA.mouse.up(); await PAPA.waitForTimeout(400); return aide; };
let n0 = await PAPA.$$eval('[data-voc]', e => e.length); const aide = await doigt(1700, 0);
verifier(aide && await PAPA.$$eval('[data-voc]', e => e.length) === n0 + 1, 'doigt gardé puis relâché : envoyé'); n0++;
await doigt(1500, 140); verifier(await PAPA.$$eval('[data-voc]', e => e.length) === n0 && !(await PAPA.isVisible('[data-msg-vocal]')), 'glisser à gauche : annulé'); await sansToast(PAPA);
await PAPA.evaluate(() => { window.__micro.refus = true; }); await PAPA.click('[data-msg-micro]'); await PAPA.waitForSelector('.msg-joint .bandeau');
verifier(/Réglages de l'iPhone › Safari › Micro/.test(await PAPA.textContent('.msg-joint')), 'micro refusé : message clair avec le chemin'); await PAPA.screenshot({ path: out + '/4-micro-refuse-375.png' }); await PAPA.evaluate(() => { window.__micro.refus = false; });
// 2 minutes : l'horloge du téléphone est accélérée 100 fois
await PAPA.evaluate(() => { const v = performance.now.bind(performance), t0 = v(); window.__v = performance.now; performance.now = () => t0 + (v() - t0) * 100; window.__micro.duree = 1; });
await PAPA.click('[data-msg-micro]'); await PAPA.waitForFunction(() => /2 minutes, c'est le maximum/.test(document.querySelector('.msg-joint').textContent), null, { timeout: 8000 }).catch(() => { });
verifier(await PAPA.textContent('[data-vocal-temps]') === '2:00' && /maximum/.test(await PAPA.textContent('.msg-joint')), 'à 2 minutes l\'enregistrement s\'arrête, rien ne part sans « Envoyer »'); await PAPA.evaluate(() => { delete performance.now; window.__micro.duree = 0; });
await PAPA.click('[data-action="msg-vocal-non"]'); await sansToast(PAPA);

console.log('\n3. Limites dans le script');
const poste = (action, d) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, cle: CLE, ...d }) } }).texte), idT = 'abcdef0123456789';
verifier(!poste('audioEcrire', { id: idT, audio: 'QUJD', mime: 'audio/mp4', duree: 130 }).ok, 'plus de 2 minutes : refusé');
verifier(!poste('audioEcrire', { id: idT, audio: 'A'.repeat(2600004), mime: 'audio/mp4', duree: 60 }).ok, 'trop lourd : refusé');
verifier(!poste('audioEcrire', { id: idT, audio: 'QUJD', mime: 'text/html', duree: 5 }).ok && !poste('audioEcrire', { id: '../x', audio: 'QUJD', mime: 'audio/mp4', duree: 5 }).ok && !poste('audioEcrire', { id: idT, audio: '<b>', mime: 'audio/mp4', duree: 5 }).ok, 'type, identifiant ou contenu bizarre : refusé');
verifier(!JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'audioLire', id: idT }) } }).texte).ok && !poste('audioLire', { id: idT }).ok, 'rien sans la clé, « introuvable » sinon');
verifier(poste('ping', {}).version >= 13, 'script version 13 ou plus');

console.log('\n4. Hors ligne puis retour');
await CAISSE.evaluate(() => 0); await messages(CAISSE); CAISSE.c.horsLigne = true; await CAISSE.c.setOffline(true);
const avantHL = fichiers(/^audio-/).length; await vocal(CAISSE, 1000); await CAISSE.click('[data-action="msg-vocal-oui"]'); await CAISSE.waitForSelector('.msg--moi [data-voc]'); await CAISSE.waitForTimeout(400);
verifier(await CAISSE.$eval('.msg--moi .msg__suivi', e => e.getAttribute('aria-label')) === 'pas encore parti' && fichiers(/^audio-/).length === avantHL, 'hors ligne : le vocal est dans le fil avec une horloge');
verifier(/Hors ligne/.test(await CAISSE.textContent('.msg-haut')), 'pastille « Hors ligne »');
await CAISSE.locator('.msg--moi [data-action="msg-vocal"]').click(); await CAISSE.waitForTimeout(300); verifier(await CAISSE.$eval('.msg--moi [data-voc]', e => e.dataset.etat) === 'joue', 'son propre vocal se réécoute hors ligne');
await CAISSE.locator('.msg:not(.msg--moi) [data-action="msg-vocal"]').first().click(); await CAISSE.waitForTimeout(300); verifier(await CAISSE.$eval('.msg:not(.msg--moi) [data-voc]', e => e.dataset.etat) === 'joue', 'un vocal déjà reçu se lit hors ligne');
CAISSE.c.horsLigne = false; await CAISSE.c.setOffline(false);
await CAISSE.waitForFunction(() => document.querySelector('.msg--moi .msg__suivi').getAttribute('aria-label') !== 'pas encore parti', null, { timeout: 25000 }).catch(() => { });
verifier(fichiers(/^audio-/).length === avantHL + 1, 'retour du réseau : il part tout seul'); await tous();
verifier(await PAPA.$$eval('.msg__qui', e => e.some(x => /Ahmed/.test(x.textContent))), 'et arrive chez Papa');

console.log('\n5. Répondre, copier, WhatsApp');
await ecrire(PAPA, 'Les dattes sont arrivées ?'); verifier(await enBas(PAPA) && !(await PAPA.$('.msg-joint .bandeau')), 'texte affiché tout de suite, en bas'); await tous();
const bx = await MOI.locator('.msg', { hasText: 'Les dattes' }).boundingBox(); await MOI.mouse.move(bx.x + 30, bx.y + 20); await MOI.mouse.down(); await MOI.waitForTimeout(600); await MOI.mouse.up();
verifier(!!(await MOI.$('.msg-menu')), 'appui long : le menu s\'ouvre');
verifier(JSON.stringify(await MOI.$$eval('.msg-menu .btn', e => e.map(x => x.textContent.trim()))) === JSON.stringify(['Répondre', 'Copier', 'Envoyer aussi sur WhatsApp', 'Supprimer pour moi', 'Supprimer pour tout le monde', 'Fermer']), 'les choix du menu (Ali est responsable)', JSON.stringify(await MOI.$$eval('.msg-menu .btn', e => e.map(x => x.textContent.trim()))));
await MOI.waitForTimeout(200); await MOI.screenshot({ path: out + '/5-menu-402.png' });
await MOI.click('[data-action="msg-copier"]'); await MOI.waitForSelector('.toast'); verifier(await MOI.evaluate(() => navigator.clipboard.readText()) === 'Les dattes sont arrivées ?', 'Copier'); await sansToast(MOI);
await menu(MOI, '.msg:has-text("Les dattes")'); await MOI.click('[data-action="msg-repondre"]'); verifier(/Papa/.test(await MOI.textContent('.msg-joint .msg__cite')), 'la citation est au-dessus du champ'); await ecrire(MOI, 'Oui, au fond du magasin'); await tous();
verifier(/Les dattes sont arrivées/.test(await PAPA.textContent('.msg:has-text("au fond du magasin") .msg__cite')), 'Papa voit la réponse avec le message cité');
await menu(CAISSE, '.msg:has-text("Les dattes") >> nth=0'); verifier(!(await CAISSE.$('[data-action="msg-effacer-tous"]')), 'Ahmed (équipe) ne peut pas supprimer pour tous le message de Papa'); await CAISSE.click('.msg-menu .btn--discret');

console.log('\n6. Supprimer pour tout le monde');
await PAPA.locator('.msg--moi:has([data-voc])').first().click({ button: 'right', position: { x: 4, y: 4 } }); const idV = await PAPA.$eval('[data-action="msg-effacer-tous"]', e => e.dataset.id), audio1 = marques()[idV].v.audio;
await PAPA.click('[data-action="msg-effacer-tous"]'); await PAPA.waitForSelector('.msg--efface'); await PAPA.click('.toast .btn'); await PAPA.waitForFunction(() => !document.querySelector('.msg--efface')); await tous();
verifier(marques()[idV].v.audio === audio1 && contenu(fichiers(new RegExp(audio1))[0]).audio, '« Annuler » : le vocal revient, rien n\'est vidé');
await PAPA.locator(`[data-msg="${idV}"]`).click({ button: 'right', position: { x: 4, y: 4 } }); await PAPA.click('[data-action="msg-effacer-tous"]'); await PAPA.waitForSelector('.msg--efface'); await tous();
for (const p of T) verifier(/Message supprimé/.test(await p.textContent(`[data-msg="${idV}"]`)) && !(await p.$(`[data-msg="${idV}"] [data-voc]`)), `${p.nom} : « Message supprimé »`);
verifier(contenu(fichiers(new RegExp(audio1))[0]).audio, 'pendant les 6 secondes le vocal est encore là');
await PAPA.waitForTimeout(8500); const vide = contenu(fichiers(new RegExp(audio1))[0]);
verifier(!vide.audio && vide.efface, 'ensuite le fichier du vocal est vidé dans le Drive', JSON.stringify(vide).slice(0, 80));
const mk = marques()[idV]; verifier(mk && mk.v.efface.par === 'Papa' && mk.v.efface.t > 0 && !mk.v.texte && !mk.v.audio && !mk.v.vider && !mk.sup, 'une marque datée reste (qui, quand), sans le contenu', JSON.stringify(mk));
verifier(await val(PAPA, 'audio:' + audio1) === null, 'le vocal a quitté le téléphone de Papa'); await MOI.waitForTimeout(3000); await sync(MOI); await MOI.waitForTimeout(200); verifier(await val(MOI, 'audio:' + audio1) === null, 'et celui d\'Ali');
// message d'un autre, par le responsable ; puis suppression contre modification d'un téléphone resté hors ligne
await PAPA.evaluate(async () => { const m = await import('/v2/js/messages.js'); }); await ecrire(CAISSE, 'Tache à faire'); await tous();
const idT2 = Object.keys(marques()).find(k => marques()[k].v?.texte === 'Tache à faire');
PAPA.c.horsLigne = true; await PAPA.c.setOffline(true);
await menu(MOI, `[data-msg="${idT2}"]`); await MOI.click('[data-action="msg-effacer-tous"]'); await sync(MOI); await PAPA.waitForTimeout(30);
await PAPA.evaluate(async id => { const d = await import('/v2/js/donnees.js'), s = await import('/v2/js/synchro.js'), m = await import('/v2/js/messages.js'); await s.exclusif(async () => { const M = await d.lire('messages', {}); M[id] = { ...M[id], fait: { par: 'Papa', t: new Date().toISOString() } }; await d.ecrire('messages', M); }); await m.chargerMessages(); }, idT2);
PAPA.c.horsLigne = false; await PAPA.c.setOffline(false); await tous(); await tous();
const ef = await Promise.all(T.map(p => p.textContent(`[data-msg="${idT2}"]`))); verifier(ef.every(x => /Message supprimé par Ali/.test(x)), 'supprimé par le responsable : reste supprimé même si un téléphone hors ligne le modifie après', JSON.stringify(ef)); await sansToast(MOI);

console.log('\n7. Supprimer pour moi');
await menu(CAISSE, '.msg:has-text("Les dattes") >> nth=0'); const idD = await CAISSE.$eval('[data-action="msg-effacer-moi"]', e => e.dataset.id); await CAISSE.click('[data-action="msg-effacer-moi"]'); await CAISSE.waitForSelector('.toast .btn'); await CAISSE.waitForTimeout(100); await tous();
verifier(!(await CAISSE.$(`[data-msg="${idD}"]`)) && !!(await PAPA.$(`[data-msg="${idD}"]`)) && marques()[idD].v.texte, 'caché sur Caisse seulement, intact ailleurs');
verifier(/n'est plus là/.test(await CAISSE.textContent('.msg:has-text("au fond du magasin") .msg__cite')), 'la réponse ne montre plus le message caché');
await CAISSE.click('.toast .btn'); await CAISSE.waitForSelector(`[data-msg="${idD}"]`); verifier(true, '« Annuler » le remet');

console.log('\n8. Photos : les anciennes se lisent toujours, une photo supprimée est vidée');
const jpeg = await MOI.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 400, 300); return c.toDataURL('image/jpeg').split(',')[1]; });
appli._d.find(d => d.getName() === 'APPLI V2').createFile('photo-ancienne000000001.json', JSON.stringify({ id: 'ancienne000000001', jpeg, t: new Date().toISOString() })); // écrite par la version 12
ctx.partage({}, { messages: { 'm-ancien-1': { t: Date.now() - 1000, par: 'Ali', app: 'x', v: { de: ID.Ali, deNom: 'Ali', a: 'magasin', aNom: 'Magasin', texte: 'Photo de la version 12', t: new Date(Date.now() - 26 * 3600e3).toISOString(), photo: 'ancienne000000001' } } } }, null);
await tous(); await PAPA.waitForSelector('[data-msg="m-ancien-1"] img', { timeout: 8000 }).catch(() => { }); verifier(!!(await PAPA.$('[data-msg="m-ancien-1"] img')), 'une photo d\'avant la version 13 s\'affiche');
verifier((await PAPA.$$eval('.msg-jour', e => e.map(x => x.textContent))).join(',') === 'Hier,Aujourd\'hui', 'séparateurs « Hier » et « Aujourd\'hui »', (await PAPA.$$eval('.msg-jour', e => e.map(x => x.textContent))).join(','));
await menu(MOI, '[data-msg="m-ancien-1"]'); await MOI.click('[data-action="msg-effacer-tous"]'); await MOI.waitForTimeout(8500); await tous(); verifier(contenu(fichiers(/ancienne/)[0]).efface === true, 'photo supprimée : fichier vidé');
// photo envoyée puis « Annuler l'envoi » : elle revient dans le brouillon, et la seconde fois elle part et reste
await MOI.setInputFiles('[data-msg-photo]', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') }); await MOI.waitForSelector('.msg-joint img'); await MOI.click('[data-action="msg-envoyer"]'); await MOI.click('[data-action="msg-annuler"]'); await MOI.waitForSelector('.msg-joint img'); await sync(MOI);
await MOI.click('[data-action="msg-envoyer"]'); await MOI.waitForTimeout(500); await tous(); ctx.purgerPartage(); ctx.purgerPartage();
const ph = Object.values(marques()).filter(x => x.v?.photo).map(x => x.v.photo); verifier(ph.length === 1 && contenu(fichiers(new RegExp(ph[0]))[0]).jpeg, 'envoi annulé puis renvoyé : la photo renvoyée n\'est pas vidée', JSON.stringify(ph));
// 90 jours
const el = ctx.lireJson('partage-messages.json', {}), vieux = Object.keys(el.el).find(k => el.el[k].v?.audio), aV = el.el[vieux].v.audio; el.el[vieux].t = Date.now() - 91 * 864e5; ctx.ecrireJson('partage-messages.json', el); ctx.purgerPartage();
verifier(!marques()[vieux] && contenu(fichiers(new RegExp(aV))[0]).efface, 'après 90 jours : message oublié, vocal vidé');

console.log('\n9. Messages croisés, rythme, clavier');
for (const p of T) p.c.lenteur = 120; await Promise.all(T.map(async (p, i) => { for (let k = 0; k < 8; k++) { await ecrire(p, `croisé ${p.nom} ${k}`); await p.waitForTimeout(90 + 37 * i); } }));
for (const p of T) p.c.lenteur = 0; await PAPA.waitForTimeout(1500); await tous(); await tous();
const cr = await Promise.all(T.map(p => val(p, 'messages').then(m => Object.values(m).filter(x => /^croisé/.test(x.texte || '')).length))), supsX = Object.values(marques()).filter(x => x.sup).length;
verifier(cr.every(n => n === 24), '24 messages envoyés en même temps sur 3 téléphones : aucun perdu', JSON.stringify(cr)); console.log('    (marques de suppression :', supsX + ')');
verifier(await enBas(PAPA), 'Papa est resté sur le dernier message');
await PAPA.evaluate(() => { document.querySelector('.msg-ecran .scr__corps').scrollTop = 0; }); await PAPA.waitForTimeout(150); await ecrire(CAISSE, 'Un nouveau pendant que Papa remonte'); await tous();
verifier(!(await enBas(PAPA)) && !!(await PAPA.$('.msg-descendre--neuf:not([hidden])')), 'Papa relit plus haut : rien ne saute, la flèche signale un nouveau message'); await PAPA.click('.msg-descendre'); await PAPA.waitForTimeout(700); verifier(await enBas(PAPA), 'la flèche ramène en bas');
await ecrire(MOI, 'x'); await MOI.fill('#msg-texte', 'je suis en train d\'écrire'); await MOI.focus('#msg-texte'); await ecrire(CAISSE, 'Pendant qu\'Ali écrit'); await tous();
verifier(/Pendant qu'Ali/.test(await MOI.textContent('.msg-liste')) && await MOI.inputValue('#msg-texte') === 'je suis en train d\'écrire' && await MOI.evaluate(() => document.activeElement.id) === 'msg-texte', 'un message arrive pendant qu\'on écrit : affiché, la saisie et le clavier ne bougent pas');
const t1 = Date.now(); await MOI.waitForTimeout(16000); const tours = appels.filter(a => a.nom === 'Moi' && a.action === 'partage' && a.t > t1).length; verifier(tours >= 3 && tours <= 4, `écran Messages ouvert : ${tours} synchronisations en 16 s`, String(tours));
await accueil(MOI); await MOI.waitForTimeout(1500); const t2 = Date.now(); await MOI.waitForTimeout(16000); const calmes = appels.filter(a => a.nom === 'Moi' && a.action === 'partage' && a.t > t2).length; verifier(calmes >= 1 && calmes <= 2, `ailleurs : ${calmes} en 16 s (toutes les 15 s)`, String(calmes));
await PAPA.focus('#msg-texte'); const clav = await PAPA.evaluate(async () => { const v = visualViewport; Object.defineProperty(v, 'height', { value: 476, configurable: true }); Object.defineProperty(v, 'offsetTop', { value: 60, configurable: true }); v.dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 200)); const r = document.querySelector('.msg-bas').getBoundingClientRect(), c = document.querySelector('.msg-ecran .scr__corps'); const o = { bas: Math.round(r.bottom), fin: c.scrollHeight - c.scrollTop - c.clientHeight < 3 }; return o; });
verifier(clav.bas === 536 && clav.fin, 'clavier de l\'iPhone ouvert : la saisie est juste au-dessus, le dernier message visible', JSON.stringify(clav)); await PAPA.screenshot({ path: out + '/6-clavier-375.png' });
await PAPA.evaluate(() => { delete visualViewport.height; delete visualViewport.offsetTop; document.activeElement.blur(); visualViewport.dispatchEvent(new Event('resize')); }); await PAPA.waitForTimeout(150);
verifier(await PAPA.$eval('.msg-ecran', e => !e.style.height && !e.classList.contains('msg-ecran--clavier')), 'clavier refermé : plein écran');

// l'envoi automatique tourne sans arrêt pendant qu'on envoie un vocal et une photo : rien ne doit sortir de la file avant d'être parti
await messages(CAISSE); await CAISSE.evaluate(async () => { const m = await import('/v2/js/messages.js'); window.__boucle = setInterval(() => m.envoyerMediasEnAttente(), 1); });
const av1 = fichiers(/^audio-/).length, av2 = fichiers(/^photo-/).length; for (let i = 0; i < 4; i++) { await vocal(CAISSE, 800); await CAISSE.click('[data-action="msg-vocal-oui"]'); await CAISSE.waitForTimeout(150); }
await CAISSE.setInputFiles('[data-msg-photo]', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') }); await CAISSE.waitForSelector('.msg-joint img'); await CAISSE.click('[data-action="msg-envoyer"]'); await CAISSE.waitForTimeout(800); await CAISSE.evaluate(() => clearInterval(window.__boucle)); await tous();
verifier(fichiers(/^audio-/).length === av1 + 4 && fichiers(/^photo-/).length === av2 + 1, 'envoi automatique au même instant : 4 vocaux et une photo, aucun perdu', `${fichiers(/^audio-/).length - av1} vocaux, ${fichiers(/^photo-/).length - av2} photo`);

console.log('\n10. Le vrai MediaRecorder de Chrome (faux micro)');
await messages(CAISSE); await CAISSE.evaluate(() => { window.__micro.vrai = true; }); await vocal(CAISSE, 2200); await CAISSE.click('[data-action="msg-vocal-oui"]'); await CAISSE.waitForTimeout(800); await tous();
const reel = await CAISSE.evaluate(() => window.__micro.options), dern = Object.values(marques()).filter(x => x.v?.audio).sort((x, y) => y.t - x.t)[0].v, fr = contenu(fichiers(new RegExp(dern.audio))[0]);
verifier(fr.audio.length > 2000 && dern.duree > 1.8 && dern.duree < 4, `${fr.mime}, ${dern.duree} s, ${Math.round(fr.audio.length / 1000)} ko`, JSON.stringify(reel)); verifier(/[1-9]/.test(dern.onde), 'l\'onde vient du vrai son (' + dern.onde + ')');
await messages(MOI); await MOI.locator('[data-action="msg-vocal"]').last().click(); await MOI.waitForTimeout(700); verifier(await MOI.locator('[data-voc]').last().evaluate(e => e.dataset.etat) === 'joue', 'lu sur un autre téléphone');

console.log('\n11. Mise en page');
for (const p of T) {
  await messages(p); await p.fill('#msg-texte', ''); await p.click('[data-action="msg-plus"]'); await p.waitForTimeout(150); const w = p.viewportSize().width;
  const m = () => p.evaluate(() => { const v = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden'; }, A = [...document.querySelectorAll('#app *')].filter(v); return { deb: A.filter(e => !e.closest('.msg-fils') && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className), petit: A.filter(e => [...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className), cible: A.filter(e => e.matches('button,a,label.btn,label.msg-rond,select')).filter(e => { const r = e.getBoundingClientRect(); return r.height < 47.5 || r.width < 47.5; }).map(e => e.className) }; });
  const r1 = await m(); await p.click('[data-action="msg-plus"]'); await menu(p, '.msg--moi'); const r2 = await m(); await p.click('.msg-menu .btn--discret'); await vocal(p, 700); const r3 = await m(); await p.click('[data-action="msg-vocal-non"]'); await sansToast(p);
  verifier([r1, r2, r3].every(r => !r.deb.length && !r.petit.length && !r.cible.length), `${w} pt : 18 px, 48 px, aucun débordement (fil, « + », menu, enregistrement)`, JSON.stringify([r1, r2, r3]).slice(0, 500));
  await p.waitForTimeout(200); await p.screenshot({ path: `${out}/7-fil-${w}.png` });
}
verifier((await val(PAPA, 'audiosLocaux')) && Object.keys(await val(PAPA, 'audiosLocaux')).length <= 60, 'vocaux gardés sur le téléphone : bornés');
const parts = appels.reduce((o, a) => { o[a.action] = (o[a.action] || 0) + 1; return o; }, {}); console.log('Appels :', JSON.stringify(parts));
console.log(`\nRésultat : ${ok} vérifications justes, ${ko} fausses`);
console.log('violations', JSON.stringify(violations), '| erreurs', JSON.stringify(T.flatMap(p => p.errs)));
await b.close();
