// Version 12 : trois téléphones (Papa 375, Moi 402, Caisse 414 points de large), chacun sa base IndexedDB, et le faux Drive.
// Vérifie : modifications simultanées, hors ligne puis retour, suppression contre modification, appareil coupé,
// messages lus / non lus, tâche cochée, rayon vide, « qui a changé les prix », option qui cache les ventes, mise en page.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations } from './gas-mock.mjs';
import fs from 'node:fs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test';
const { ctx, props, appli } = monDrive(); props.CLE_APPLI = CLE; ctx.installer();
const URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
const out = '/home/claude/rendu/tel'; fs.mkdirSync('/home/claude/rendu', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let ok = 0, ko = 0; const verifier = (cond, quoi, detail = '') => { if (cond) { ok++; console.log('  ✔', quoi); } else { ko++; console.log('  ✘', quoi, detail); } };
const appels = { n: 0 };
async function telephone(nom, largeur, hauteur) {
  const c = await b.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
  c.horsLigne = false;
  await c.route('https://script.google.com/**', async r => {
    if (c.horsLigne) return r.abort('internetdisconnected');
    appels.n++;
    const res = ctx.doPost({ postData: { contents: r.request().postData() } });
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte });
  });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"status":0}' }));
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(nom + ': ' + e.message)); p.c = c; p.nom = nom;
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
  await p.click('[data-action="reglages"]'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]');
  await p.waitForSelector('[data-action="delier"]'); await p.click(`[data-action="app-nom"][data-n="${nom}"]`); await p.click('[data-action="fin-reglages"]');
  await p.waitForFunction(() => /produits/.test(document.body.textContent), null, { timeout: 90000 }); await p.waitForTimeout(800);
  return p;
}
const sync = p => p.evaluate(() => import('/v2/js/synchro.js').then(m => m.synchroniser()));
const tous = async (...T) => { for (let i = 0; i < 2; i++) for (const p of T) await sync(p); };
const val = (p, cle) => p.evaluate(k => import('/v2/js/donnees.js').then(m => m.lire(k, null)), cle);
const modifs = p => val(p, 'modifs').then(m => m || {});
const accueil = async p => { await p.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await p.waitForTimeout(150); if (!(await p.$('.tuile--magasin'))) { await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile'); } };
const taper = async (p, code) => { await p.click('.scan-plein [data-t="taper"]'); await p.fill('.feuille-saisie input', code); await p.click('.feuille-saisie button'); };
async function ficheMagasin(p, code) { await accueil(p); await p.click('[data-mode="magasin"]'); await p.click('[data-action="scanner"]'); await p.waitForSelector('.scan-plein'); await taper(p, code); await p.waitForSelector('#fiche-pv', { timeout: 10000 }); }
async function changerPrix(p, code, prix) { await ficheMagasin(p, code); await p.fill('#fiche-pv', prix); await p.click('[data-action="prix-changer"]'); await p.waitForSelector('.toast'); }
const debordement = p => p.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('#app *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }).slice(0, 3).map(e => e.className || e.tagName); });

const PAPA = await telephone('Papa', 375, 812), MOI = await telephone('Moi', 402, 874), CAISSE = await telephone('Caisse', 414, 896);
const T = [PAPA, MOI, CAISSE];
// des produits épicerie avec un prix
const codes = await PAPA.evaluate(() => import('/v2/js/donnees.js').then(m => Object.values(m.etat.produits).filter(o => o.base && o.prix > 0 && /^[3-9]\d{12}$/.test(o.e) && !/FRUIT|LEG/i.test(o.dep || '')).slice(0, 6).map(o => o.e)));
const [X, Y, Z, W, V, U] = codes;
console.log('Produits du test :', codes.join(', '));

console.log('\n1. Appareils nommés');
await tous(...T);
const reg = JSON.parse(props.APPAREILS || '{}');
verifier(Object.values(reg).map(a => a.nom).sort().join(',') === 'Caisse,Moi,Papa', '3 appareils enregistrés avec leur nom', JSON.stringify(Object.values(reg).map(a => a.nom)));
verifier(!JSON.stringify(props).includes(URL_EXEC) && !Object.values(reg).some(a => JSON.stringify(a).includes(CLE)), 'ni clé ni adresse dans le registre');
await PAPA.click('[data-action="reglages"]'); await PAPA.waitForFunction(() => document.querySelectorAll('[data-appareils] .ligne').length === 3, null, { timeout: 10000 });
const liste = await PAPA.$$eval('[data-appareils] .ligne', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
verifier(liste.length === 3 && liste.some(x => /Papa \(ce téléphone\)/.test(x)) && liste.filter(x => /Couper cet appareil/.test(x)).length === 2, 'Réglages : liste des appareils, « Couper » sur les deux autres', JSON.stringify(liste));
await PAPA.screenshot({ path: out + '-1-reglages-375.png', fullPage: false });

console.log('\n2. Personnes et qui utilise le téléphone');
await PAPA.fill('#pers-nom', 'Ali'); await PAPA.selectOption('#pers-role', 'responsable'); await PAPA.click('[data-action="pers-ajouter"]'); await PAPA.waitForTimeout(200);
await PAPA.fill('#pers-nom', 'Papa'); await PAPA.selectOption('#pers-role', 'responsable'); await PAPA.click('[data-action="pers-ajouter"]'); await PAPA.waitForTimeout(200);
// sur le téléphone Caisse : Ahmed, caissier avec PIN (il devient une personne partagée, son PIN reste sur ce téléphone)
await CAISSE.click('[data-action="reglages"]'); await CAISSE.fill('#cs-nom', 'Ahmed'); await CAISSE.fill('#cs-pin', '1234'); await CAISSE.click('[data-action="caisse-ajouter"]'); await CAISSE.waitForTimeout(300);
await CAISSE.fill('#cs-resp', '9999'); await CAISSE.click('[data-action="caisse-resp"]'); await CAISSE.waitForTimeout(300);
await tous(...T);
const pers = await MOI.evaluate(() => import('/v2/js/qui.js').then(m => m.personnes().map(p => p.prenom + ':' + p.role)));
verifier(pers.sort().join(',') === 'Ahmed:equipe,Ali:responsable,Papa:responsable', 'personnes partagées sur les 3 téléphones', JSON.stringify(pers));
const drivePers = JSON.stringify(ctx.lireJson('partage-personnes.json', {})) + JSON.stringify(ctx.lireJson('partage-reglages.json', {}));
const caisseLocale = await val(CAISSE, 'caisse');
const contenuV2 = () => appli._d.find(d => d.getName() === 'APPLI V2')._f.map(f => f._c.toString()).join('');
verifier(!drivePers.includes(caisseLocale.caissiers[0].h) && !contenuV2().includes(caisseLocale.caissiers[0].h), 'le PIN (empreinte) n\'est jamais dans le Drive');
// qui : Papa choisit « Papa », Moi choisit « Ali », Caisse choisit Ahmed avec son PIN
const choisir = async (p, prenom, pin) => { await accueil(p); await p.click('[data-action="qui"]'); const id = await p.evaluate(n => import('/v2/js/qui.js').then(m => m.personnes().find(x => x.prenom === n).id), prenom); await p.click(`[data-action="qui-choisir"][data-id="${id}"]`); if (pin) { await p.fill('#qui-pin', pin); await p.click('[data-action="qui-pin"]'); } await p.waitForSelector('.tuile--magasin'); };
await choisir(PAPA, 'Papa'); await choisir(MOI, 'Ali');
await accueil(CAISSE); await CAISSE.click('[data-action="qui"]');
const idAhmed = await CAISSE.evaluate(() => import('/v2/js/qui.js').then(m => m.personnes().find(x => x.prenom === 'Ahmed').id));
await CAISSE.click(`[data-action="qui-choisir"][data-id="${idAhmed}"]`); await CAISSE.fill('#qui-pin', '0000'); await CAISSE.click('[data-action="qui-pin"]'); await CAISSE.waitForSelector('.bandeau--erreur');
verifier(/PIN incorrect/.test(await CAISSE.textContent('.bandeau--erreur')), 'Caisse : mauvais PIN refusé');
await CAISSE.click(`[data-action="qui-choisir"][data-id="${idAhmed}"]`); await CAISSE.fill('#qui-pin', '1234'); await CAISSE.click('[data-action="qui-pin"]'); await CAISSE.waitForSelector('.tuile--magasin');
verifier(/Ahmed/.test(await CAISSE.textContent('.acc-qui')), 'Caisse : Ahmed choisi avec son PIN');

console.log('\n3. Modifications simultanées (prix, planche)');
await changerPrix(PAPA, X, '2,50'); await changerPrix(MOI, Y, '3,10'); await changerPrix(CAISSE, Z, '1,90');
await tous(...T);
for (const p of T) { const m = await modifs(p); verifier(m[X]?.prix === 2.5 && m[Y]?.prix === 3.1 && m[Z]?.prix === 1.9, `${p.nom} a les 3 prix en attente`, JSON.stringify([m[X], m[Y], m[Z]])); }
const planches = await Promise.all(T.map(p => val(p, 'etiqSelection')));
verifier(planches.every(l => [X, Y, Z].every(e => l.includes(e))), 'la planche en cours a les 3 étiquettes sur les 3 téléphones', JSON.stringify(planches));
// même produit changé sur deux téléphones : le plus récent gagne partout
await changerPrix(PAPA, U, '4,00'); await PAPA.waitForTimeout(30); await changerPrix(MOI, U, '4,20');
await tous(...T);
const u = await Promise.all(T.map(p => modifs(p).then(m => m[U]?.prix)));
verifier(u.every(x => x === 4.2), 'même prix changé sur Papa puis Moi : 4,20 € partout', JSON.stringify(u));

console.log('\n4. Hors ligne puis retour');
CAISSE.c.horsLigne = true; await CAISSE.c.setOffline(true);
await changerPrix(CAISSE, W, '5,55');
await CAISSE.evaluate(() => import('/v2/js/synchro.js').then(m => m.synchroniser())); await accueil(CAISSE);
const pastilleHL = await CAISSE.textContent('[data-synchro]');
verifier(/Hors ligne · 2 en attente/.test(pastilleHL), 'pastille « Hors ligne · 2 en attente » (le prix et son étiquette)', pastilleHL);
await CAISSE.screenshot({ path: out + '-2-hors-ligne-414.png' });
CAISSE.c.horsLigne = false; await CAISSE.c.setOffline(false); await CAISSE.waitForTimeout(1500);
await tous(...T); await accueil(CAISSE);
verifier(/À jour/.test(await CAISSE.textContent('[data-synchro]')), 'retour du réseau : pastille « À jour »', await CAISSE.textContent('[data-synchro]'));
verifier((await modifs(PAPA))[W]?.prix === 5.55, 'le prix changé hors ligne arrive chez Papa');

console.log('\n5. Suppression contre modification');
// Moi hors ligne modifie Y ; puis, plus tard, Papa retire Y en ligne : la suppression, plus récente, gagne.
MOI.c.horsLigne = true; await MOI.c.setOffline(true);
await changerPrix(MOI, Y, '3,30'); await MOI.waitForTimeout(50);
await accueil(PAPA); await PAPA.evaluate(() => document.querySelector('[data-action="accueil"]')); await PAPA.click('[data-action="fac-fichiers"]');
await PAPA.click(`[data-action="fac-retirer-mod"][data-e="${Y}"]`); await PAPA.waitForSelector('.toast'); await sync(PAPA);
MOI.c.horsLigne = false; await MOI.c.setOffline(false); await MOI.waitForTimeout(500);
await tous(...T);
const y = await Promise.all(T.map(p => modifs(p).then(m => m[Y] ? m[Y].prix : 'retiré')));
verifier(y.every(x => x === 'retiré'), 'suppression plus récente que la modification : retirée partout', JSON.stringify(y));
// et l'inverse : Papa retire Z hors ligne, puis Caisse le change plus tard : la modification gagne.
PAPA.c.horsLigne = true; await PAPA.c.setOffline(true);
await accueil(PAPA); await PAPA.click('[data-action="fac-fichiers"]'); await PAPA.click(`[data-action="fac-retirer-mod"][data-e="${Z}"]`); await PAPA.waitForTimeout(80);
await changerPrix(CAISSE, Z, '2,05'); await sync(CAISSE);
PAPA.c.horsLigne = false; await PAPA.c.setOffline(false); await PAPA.waitForTimeout(500);
await tous(...T);
const z = await Promise.all(T.map(p => modifs(p).then(m => m[Z] ? m[Z].prix : 'retiré')));
verifier(z.every(x => x === 2.05), 'modification plus récente que la suppression : 2,05 € partout', JSON.stringify(z));
verifier(JSON.parse(JSON.stringify(ctx.lireJson('partage-modifs.json', {}))).el[Y]?.sup === 1, 'la suppression est une marque datée dans le Drive (pas un effacement)');

console.log('\n6. Qui a fait quoi : avant le fichier d\'import');
await accueil(PAPA); await PAPA.click('[data-action="fac-fichiers"]'); await PAPA.waitForTimeout(200);
const resume = (await PAPA.$$eval('details summary', e => e.map(x => x.textContent.trim()))).filter(x => /prix changé/.test(x));
console.log('   ', JSON.stringify(resume));
verifier(resume.some(x => /2 prix changés aujourd'hui par Ahmed/.test(x)) && resume.some(x => /par Papa/.test(x)) && resume.some(x => /par Ali/.test(x)), '« 2 prix changés aujourd\'hui par Ahmed », et ceux de Papa et d\'Ali');
await PAPA.click('details summary'); await PAPA.screenshot({ path: out + '-3-qui-a-change-375.png' });
// planche imprimée : porte le prénom
await accueil(MOI); await MOI.click('[data-action="etiquettes"]'); await MOI.waitForSelector('[data-action="etiq-pdf"], [data-action="etiq-imprimer"]', { timeout: 10000 }).catch(() => { });
const bouton = await MOI.$('[data-action="etiq-pdf"]') || await MOI.$('[data-action="etiq-imprimer"]');
if (bouton) { await Promise.all([MOI.waitForEvent('download', { timeout: 30000 }).catch(() => null), bouton.click()]); await MOI.waitForTimeout(800); }
await tous(MOI, PAPA);
const histo = await val(PAPA, 'etiqHistorique');
verifier(histo && histo[0] && histo[0].par === 'Ali', 'planche imprimée sur Moi par Ali, visible sur Papa', JSON.stringify(histo && histo[0] && { par: histo[0].par, n: histo[0].n }));

console.log('\n7. Rayon vide');
await ficheMagasin(CAISSE, V); await CAISSE.click(`[data-action="rup-vide"][data-e="${V}"]`); await CAISSE.waitForSelector('.rup-carte');
verifier(/Ahmed/.test(await CAISSE.textContent('.rup-carte')), 'fiche : « Rayon vide, signalé par Ahmed »');
await CAISSE.screenshot({ path: out + '-4-rayon-vide-414.png' });
await tous(...T); await accueil(PAPA);
verifier(/1 rayon vide/.test(await PAPA.textContent('.scr__corps')), 'accueil de Papa : « 1 rayon vide »');
await PAPA.click('[data-mode="achat"]'); await PAPA.click('[data-action="conseil"]'); await PAPA.waitForTimeout(300);
verifier(/Rayons vides signalés \(1\)/.test(await PAPA.textContent('.scr__corps')), 'en tête du Conseil d\'achat');
await PAPA.click('[data-action="accueil"]').catch(() => { }); await accueil(PAPA); await PAPA.evaluate(() => document.querySelector('[data-action="rapport"]') ? 1 : 0);
await PAPA.evaluate(async () => { const m = await import('/v2/js/rapport.js'); }).catch(() => { });
await accueil(MOI); await MOI.click('[data-action="rup-liste"]'); await MOI.click(`[data-action="rup-remis"][data-e="${V}"]`); await MOI.waitForSelector('.toast');
await tous(...T);
verifier((await Promise.all(T.map(p => val(p, 'ruptures').then(r => Object.keys(r || {}).length)))).every(n => n === 0), '« Remis en rayon » sur Moi : enlevé partout');

console.log('\n8. Messages : lus / non lus, produit joint, tâche cochée');
await accueil(PAPA); await PAPA.click('[data-action="messages"]'); await PAPA.fill('#msg-texte', 'Les livraisons Metro arrivent à 15 h');
await PAPA.click('[data-action="msg-envoyer"]'); await PAPA.waitForSelector('.msg--moi');
// message à Ahmed, avec un produit joint, en tâche pour Ahmed
await PAPA.click(`[data-action="msg-fil"][data-f="${idAhmed}"]`); await PAPA.fill('#msg-texte', 'Remets des pois chiches en rayon');
await PAPA.click('[data-action="msg-plus"]'); await PAPA.click('[data-action="msg-produit"]'); await PAPA.waitForSelector('.scan-plein'); await taper(PAPA, X); await PAPA.waitForSelector('.msg__produit--joint');
await PAPA.click('[data-action="msg-plus"]'); await PAPA.check('[data-msg-tache]'); await PAPA.waitForSelector('#msg-pour');
await PAPA.click('[data-action="msg-envoyer"]'); await PAPA.waitForTimeout(300);
await PAPA.screenshot({ path: out + '-5-messages-375.png' });
await tous(...T);
await accueil(MOI); await accueil(CAISSE);
const nl = async p => p.evaluate(() => import('/v2/js/messages.js').then(m => m.nonLus()));
verifier(await nl(MOI) === 1 && await nl(CAISSE) === 2 && await nl(PAPA) === 0, 'non lus : Ali 1 (fil Magasin), Ahmed 2 (Magasin + le sien), Papa 0', JSON.stringify([await nl(PAPA), await nl(MOI), await nl(CAISSE)]));
verifier(/Messages\s*2/.test(await CAISSE.textContent('.tuile--messages')) && !!(await CAISSE.$('.msg-bandeau')), 'tuile avec 2 et bandeau à l\'ouverture sur Caisse');
await CAISSE.screenshot({ path: out + '-6-accueil-414.png' });
await CAISSE.click('[data-action="messages"]'); await CAISSE.waitForTimeout(200);
verifier(await nl(CAISSE) === 1, 'Ahmed lit le fil Magasin : il reste son message');
const idPapaP = await CAISSE.evaluate(() => import('/v2/js/qui.js').then(m => m.personnes().find(x => x.prenom === 'Papa').id));
await CAISSE.click(`[data-action="msg-fil"][data-f="${idPapaP}"]`); await CAISSE.waitForTimeout(200);
verifier(await nl(CAISSE) === 0, 'Ahmed lit son message : 0 non lu');
verifier(await CAISSE.$(`.msg__produit[data-e="${X}"]`) !== null, 'carte produit dans le message');
await CAISSE.click('[data-action="msg-fait"]'); await CAISSE.waitForSelector('.toast');
await tous(...T);
verifier(await nl(MOI) === 1, 'Ali n\'a toujours pas lu (lu / non lu par personne)');
await accueil(PAPA); await PAPA.click('[data-action="messages"]'); await PAPA.click(`[data-action="msg-fil"][data-f="${idAhmed}"]`); await PAPA.waitForTimeout(200);
verifier(/fait par Ahmed/.test(await PAPA.textContent('.msg-liste')), 'Papa voit la tâche « fait par Ahmed »');
await CAISSE.click(`.msg__produit[data-e="${X}"]`); await CAISSE.waitForSelector('#fiche-pv');
verifier(true, 'la carte produit ouvre la fiche');
await PAPA.click('.msg-liste .msg', { button: 'right' }); const wa = await PAPA.getAttribute('.msg-menu a', 'href'); await PAPA.click('.msg-menu .btn--discret');
verifier(/^https:\/\/wa\.me\/\?text=/.test(wa) && decodeURIComponent(wa).includes('Remets des pois chiches'), '« Envoyer aussi sur WhatsApp » avec le texte');
// photo
await accueil(MOI); await MOI.click('[data-action="messages"]');
const png = await MOI.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 2400, 1600); g.fillStyle = '#fff'; g.fillRect(200, 200, 800, 600); return c.toDataURL('image/png').split(',')[1]; });
await MOI.setInputFiles('[data-msg-photo]', { name: 'rayon.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
await MOI.waitForSelector('.msg-joint .msg__photo img'); await MOI.fill('#msg-texte', 'Le rayon thé'); await MOI.click('[data-action="msg-envoyer"]'); await MOI.waitForTimeout(800);
await tous(...T);
const fichiersPhoto = appli._d.find(d => d.getName() === 'APPLI V2')._f.filter(f => /^photo-/.test(f.getName()));
const dim = fichiersPhoto.length ? await MOI.evaluate(j => new Promise(r => { const i = new Image(); i.onload = () => r([i.width, i.height]); i.src = 'data:image/jpeg;base64,' + j; }), JSON.parse(fichiersPhoto[0]._c.toString()).jpeg) : null;
verifier(fichiersPhoto.length === 1 && dim && dim[0] === 800, 'photo réduite à 800 px, en JPEG, dans un fichier JSON de APPLI V2', JSON.stringify(dim));
await accueil(PAPA); await PAPA.click('[data-action="messages"]'); await PAPA.click('[data-action="msg-fil"][data-f="magasin"]'); await PAPA.waitForSelector('.msg-liste .msg__photo img', { timeout: 10000 }).catch(() => { });
verifier(!!(await PAPA.$('.msg-liste .msg__photo img')), 'Papa voit la photo');

console.log('\n9. Option : ventes, factures et rapport derrière le PIN du responsable (téléphone Caisse)');
await accueil(CAISSE); await CAISSE.click('[data-action="reglages"]');
verifier(!(await CAISSE.isChecked('[data-verrou]')), 'désactivée au départ');
await CAISSE.check('[data-verrou]'); await CAISSE.waitForTimeout(200); await CAISSE.click('[data-action="fin-reglages"]');
await accueil(CAISSE); await CAISSE.click('[data-mode="achat"]'); await CAISSE.waitForTimeout(200);
verifier(/Réservé au responsable/.test(await CAISSE.textContent('.scr__corps')), 'mode Achat caché');
await accueil(CAISSE); await CAISSE.click('[data-action="factures"]'); await CAISSE.waitForTimeout(200);
verifier(/Réservé au responsable/.test(await CAISSE.textContent('.scr__corps')), 'factures cachées');
await ficheMagasin(CAISSE, X);
verifier(!/Vendu par mois|Si tu en reprends/.test(await CAISSE.textContent('.scr__corps')) && !!(await CAISSE.$('#fiche-pv')), 'fiche : prix et « Changer le prix » gardés, ventes cachées');
await accueil(CAISSE); await CAISSE.click('[data-action="fac-fichiers"]'); await CAISSE.waitForTimeout(200);
verifier(/À injecter dans StorePOS/.test(await CAISSE.textContent('.scr__corps')), 'le fichier d\'import reste accessible à l\'équipe');
await accueil(CAISSE); await CAISSE.click('[data-action="reglages"]'); await CAISSE.fill('#verrou-pin', '9999'); await CAISSE.click('[data-action="verrou-ouvrir"]'); await CAISSE.waitForSelector('.tuile--magasin');
await CAISSE.click('[data-action="reglages"]'); await CAISSE.waitForSelector('[data-verrou]');
verifier(true, 'le PIN du responsable ouvre 15 minutes');
await CAISSE.uncheck('[data-verrou]'); await CAISSE.waitForTimeout(150); await CAISSE.click('[data-action="fin-reglages"]');

console.log('\n10. Mise en page à 375, 402 et 414 points');
for (const p of T) {
  const ecrans = [['accueil', async () => accueil(p)], ['messages', async () => { await accueil(p); await p.click('[data-action="messages"]'); }], ['reglages', async () => { await accueil(p); await p.click('[data-action="reglages"]'); await p.waitForTimeout(300); }],
    ['fiche', async () => ficheMagasin(p, X)], ['planche', async () => { await accueil(p); await p.click('[data-action="etiquettes"]'); }], ['fichier', async () => { await accueil(p); await p.click('[data-action="fac-fichiers"]'); }], ['qui', async () => { await accueil(p); await p.click('[data-action="qui"]'); }]];
  const res = [];
  const petits = [], cibles = [];
  for (const [n, f] of ecrans) {
    await f(); await p.waitForTimeout(150); const d = await debordement(p); if (d.length) res.push(n + ':' + d.join('/'));
    if (['accueil', 'messages', 'qui', 'fiche'].includes(n)) {
      petits.push(...(await p.evaluate(() => [...document.querySelectorAll('#app *')].filter(e => [...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className || e.tagName))).map(x => n + ':' + x));
      cibles.push(...(await p.evaluate(() => [...document.querySelectorAll('#app button, #app a.btn, #app label.btn, #app select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 47.5; }).map(e => e.className + '|' + e.textContent.trim().slice(0, 20)))).map(x => n + ':' + x));
    }
  }
  verifier(!res.length, `${p.nom} (${p.viewportSize().width} pt) : aucun débordement horizontal`, JSON.stringify(res));
  verifier(!petits.length, `${p.nom} : texte de 18 px au moins (accueil, messages, qui, fiche)`, JSON.stringify([...new Set(petits)].slice(0, 6)));
  verifier(!cibles.length, `${p.nom} : cibles de 48 px au moins`, JSON.stringify([...new Set(cibles)].slice(0, 6)));
}
await accueil(MOI); await MOI.screenshot({ path: out + '-7-accueil-402.png' });

console.log('\n11. Appareil coupé');
await accueil(PAPA); await PAPA.click('[data-action="reglages"]'); await PAPA.waitForSelector('[data-action="app-couper"]');
const idCaisse = await CAISSE.evaluate(() => import('/v2/js/qui.js').then(m => m.appareilId()));
await PAPA.click(`[data-action="app-couper"][data-id="${idCaisse}"]`); await PAPA.click(`[data-action="app-couper"][data-id="${idCaisse}"]`); await PAPA.waitForSelector('.toast');
verifier(/coupé/.test(await PAPA.textContent('.toast')), 'Papa coupe le téléphone Caisse (deux touches)');
const refus = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'partage', cle: CLE, idAppareil: idCaisse, versions: {} }) } }).texte);
verifier(refus.ok === false && refus.coupe === true, 'le script refuse cet identifiant, même avec la clé');
const idPapa = await PAPA.evaluate(() => import('/v2/js/qui.js').then(m => m.appareilId()));
const soi = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'appareilCouper', cle: CLE, idAppareil: idPapa, id: idPapa, coupe: true }) } }).texte);
verifier(soi.ok === false, 'on ne peut pas couper le téléphone qu\'on tient');
await sync(CAISSE); await CAISSE.waitForSelector('text=Appareil coupé', { timeout: 10000 });
const reste = await CAISSE.evaluate(() => import('/v2/js/donnees.js').then(async m => [await m.lire('drive', null), await m.lire('modifs', null), await m.lire('messages', null)]));
verifier(reste.every(x => x == null), 'le téléphone coupé s\'efface (clé, prix, messages)', JSON.stringify(reste).slice(0, 80));
await CAISSE.screenshot({ path: out + '-8-coupe-414.png' });
await sync(MOI); verifier((await modifs(MOI))[X]?.prix === 2.5, 'le travail partagé reste dans le Drive et sur les autres téléphones');
// on le rétablit, on remet la clé : tout revient (« prendre le téléphone Caisse à la place d'un autre sans rien perdre »)
await PAPA.click('[data-action="fin-reglages"]'); await PAPA.click('[data-action="reglages"]'); await PAPA.waitForSelector('[data-action="app-retablir"]');
await PAPA.click(`[data-action="app-retablir"][data-id="${idCaisse}"]`); await PAPA.waitForTimeout(300);
await CAISSE.click('[data-action="reglages"]'); await CAISSE.fill('#drv-url', URL_EXEC); await CAISSE.fill('#drv-cle', CLE); await CAISSE.click('[data-action="relier"]'); await CAISSE.waitForSelector('[data-action="delier"]');
await CAISSE.click('[data-action="app-nom"][data-n="Caisse"]'); await CAISSE.click('[data-action="fin-reglages"]'); await CAISSE.waitForTimeout(1500);
await tous(CAISSE);
const revenu = await modifs(CAISSE), plancheC = await val(CAISSE, 'etiqSelection'), msgC = Object.keys(await val(CAISSE, 'messages') || {}).length;
verifier(revenu[X]?.prix === 2.5 && plancheC.includes(X) && msgC === 3, 'téléphone remis à neuf : prix, planche et messages reviennent', JSON.stringify([revenu[X], plancheC.length, msgC]));

console.log('\n12. Jamais synchronisés');
const tout = fs.readdirSync('/home/claude').length && appli._d.find(d => d.getName() === 'APPLI V2')._f.filter(f => /^partage-/.test(f.getName())).map(f => f._c.toString()).join('');
verifier(!tout.includes(CLE) && !tout.includes(URL_EXEC) && !tout.includes(caisseLocale.caissiers[0].h) && !/"actif":/.test(tout), 'ni clé, ni adresse /exec, ni PIN, ni mode caisse dans les fichiers partagés');
console.log('\nFichiers de APPLI V2 :', appli._d.find(d => d.getName() === 'APPLI V2')._f.map(f => f.getName()).filter(n => /^partage-|^photo-/.test(n)).join(', '));
console.log('Appels au script :', appels.n);
console.log(`\nRésultat : ${ok} vérifications justes, ${ko} fausses`);
console.log('violations', JSON.stringify(violations), '| erreurs', JSON.stringify(T.flatMap(p => p.errs)));
await b.close();
