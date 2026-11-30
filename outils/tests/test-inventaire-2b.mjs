// Lot 7, partie 2b : rapport d'étape, clôture recalée (tickets NF525 réels + export Vente PLU des jours manquants + factures lues),
// fichier de comptage pour StorePOS, fermeture différée (Annuler), téléphones effacés, QR des sous-zones (PDF lu par OpenCV).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { monDrive, violations, fichier } from './gas-mock.mjs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test';
const { ctx, props, metro } = monDrive({ nf525: '/home/claude/nf525-test' }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).texte);
let echecs = 0; const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };
const out = '/home/claude/rendu/inv2b'; fs.mkdirSync('/home/claude/rendu', { recursive: true });
const URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
async function tel(nom) {
  const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => errs.push(nom + ' : ' + e.message)); return { c, p };
}
const texte = async (p, s = '.scr__corps') => (await p.textContent(s)).replace(/\s+/g, ' ').trim();
const telecharger = async (p, sel) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); const f = `/home/claude/rendu/${d.suggestedFilename()}`; await d.saveAs(f); return f; };
// lignes d'un .xlsx de la V1 (fichier « stored », sans compression : le XML se lit tel quel)
const lignesXlsx = f => [...fs.readFileSync(f).toString('utf8').matchAll(/<row r="\d+">(.*?)<\/row>/g)].map(m => [...m[1].matchAll(/<c r="[A-Z]+\d+"( t="inlineStr")?>(?:<is><t>([^<]*)<\/t><\/is>|<v>([^<]*)<\/v>)<\/c>/g)].map(c => c[1] ? { texte: c[2] } : { nombre: Number(c[3]) }));

// ---- gérant : relier, ouvrir l'inventaire
const G = await tel('gérant'), g = G.p;
await g.goto('http://localhost:8766/v2/'); await g.waitForSelector('.tuile');
await g.click('[data-action="reglages"]'); await g.fill('#drv-url', URL_EXEC); await g.fill('#drv-cle', CLE); await g.click('[data-action="relier"]'); await g.waitForSelector('[data-action="delier"]'); await g.click('[data-action="fin-reglages"]');
await g.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 180000 });
await g.click('[data-mode="inventaire"]'); await g.waitForSelector('[data-ecran="inv-preparer"]');
await g.click('[data-action="inv-ouvrir"]'); await g.waitForSelector('[data-ecran="inv-gerant"]', { timeout: 30000 });
await g.waitForFunction(() => /Stock de référence prêt/.test(document.body.textContent), null, { timeout: 60000 });
ok('suivi : rapport, QR et clôture proposés', !!(await g.$('[data-action="invf-rapport"]')) && !!(await g.$('[data-action="invf-qr"]')) && !!(await g.$('[data-action="invf-cloture"]')));

// ---- comptages de la semaine (téléphones d'Ali et Sami, par le script) : 20/11, 24/11, 25/11 et aujourd'hui
const code = post({ action: 'invCode', cle: CLE }).code;
const ja = post({ action: 'invEntrer', code, prenom: 'Ali' }).jeton, js = post({ action: 'invEntrer', code, prenom: 'Sami' }).jeton;
const R = await g.evaluate(() => import('/v2/js/inv-ref.js').then(m => m.reference()));
const P = await g.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.produits));
const COCA = '5449000000996', CRIS = '3268840001008', INCONNU = '1234567890128';
const gros = Object.entries(R.ref).sort((a, b) => b[1] - a[1]).map(x => x[0]).filter(e => P[e] && ![COCA, CRIS].includes(e) && !/^2\d{12}$/.test(e) && !/FRUIT|LEG|PAIN|BOULANG/i.test(P[e].dep || '') && P[e].pa0 > 0)[0];
const autre = Object.keys(R.ref).filter(e => P[e] && ![COCA, CRIS, gros].includes(e) && !/^2\d{12}$/.test(e) && !/FRUIT|LEG|PAIN|BOULANG/i.test(P[e].dep || '') && P[e].pa0 > 0)[3];
const ilYa = m => new Date(Date.now() - m * 60e3).toISOString();
post({ action: 'invEnvoyer', jetonInv: ja, appareil: 'aliphone0001', lignes: [
  { id: 'ali-000001', e: COCA, q: 30, z: 'frigo-boissons', t: '2026-11-24T10:00:00.000Z' },
  { id: 'ali-000002', e: gros, q: 1, z: 'mur-1', t: '2026-11-20T10:00:00.000Z' },
  { id: 'ali-000003', e: INCONNU, q: 4, z: 'mur-1', t: '2026-11-25T10:00:00.000Z' },
  { id: 'ali-000004', e: '0000', q: 0, z: 'frigo-boissons', t: '2026-11-25T11:00:00.000Z' }] });
post({ action: 'invEnvoyer', jetonInv: js, appareil: 'samiphone001', lignes: [
  { id: 'sami-00001', e: CRIS, q: 12, z: 'reserve-haut', t: '2026-11-25T15:00:00.000Z' },
  { id: 'sami-00002', e: autre, q: 5, z: 'mur-2', t: ilYa(60) }] });
// une facture Metro arrive pendant l'inventaire (pas encore lue) ; une autre a été lue (Coca, datée du 25/11)
metro._f.push(fichier(`METRO ${new Date().toISOString().slice(0, 10)}.pdf`, Buffer.from('%PDF'), { cree: new Date(), ro: true })); ctx.passage15min();
await g.evaluate(c => import('/v2/js/achats-lus.js').then(m => m.noterAchats('test-promocash', { nom: 'PROMOCASH 2026-11-25.pdf', sup: 'PROMOCASH', date: '2026-11-25', driveId: '', lignes: [[c, 24]] })), COCA);
await g.click('[data-action="accueil"]'); await g.waitForSelector('.tuile');
await g.click('[data-action="a-traiter"]'); await g.waitForSelector('[data-action="rafraichir"]'); await g.click('[data-action="rafraichir"]'); await g.waitForTimeout(1500);
await g.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await g.waitForSelector('.tuile');
await g.click('[data-mode="inventaire"]'); await g.waitForSelector('[data-ecran="inv-gerant"]'); await g.waitForTimeout(1500);

// ---- rapport d'étape
await g.click('[data-action="invf-rapport"]'); await g.waitForSelector('[data-ecran="inv-rapport"]');
const RA = await texte(g);
ok('rapport : produits comptés et valeur au prix d\'achat', /produits comptés sur/.test(RA) && /Stock compté, au prix d'achat\s*≈/.test(RA));
const valAttendue = 30 * P[COCA].pa0 + 1 * P[gros].pa0 + 12 * (P[CRIS].pa0 || 0) + 5 * P[autre].pa0;
const valLue = await g.evaluate(() => [...document.querySelectorAll('.info')].find(i => /prix d'achat/.test(i.textContent))?.textContent);
ok(`valeur ≈ ${Math.round(valAttendue)} € (lu : ${valLue?.replace(/\s+/g, ' ')})`, valLue && valLue.replace(/\D/g, '').includes(String(Math.round(valAttendue))));
ok('rapport : progression depuis hier (+1 produit compté aujourd\'hui)', /Produits comptés\s*\+1/.test(RA));
ok('rapport : sous-zones finies et à finir', /Frigo boissons\s*finie/.test(RA) && /Mur 1\s*à finir/.test(RA));
ok('rapport : factures reçues pendant l\'inventaire (Metro à lire)', /Factures reçues pendant l'inventaire · 1/.test(RA) && /à lire/.test(RA));
ok('rapport : rappel « peu d\'achats »', /achète le moins possible cette semaine/.test(RA));
ok('rapport : nouveaux écarts et oublis', /Nouveaux écarts/.test(RA) && /Oublis ·/.test(RA));
await g.screenshot({ path: out + '-1-rapport.png', fullPage: true });
await g.click('[data-action="invf-moment"][data-m="matin"]'); await g.waitForTimeout(300);
ok('choix du matin : toast avec Annuler', /du matin/.test(await g.textContent('.toast')) && !!(await g.$('.toast button')));
await g.click('.toast button'); await g.waitForTimeout(300);
ok('Annuler remet le soir', (await g.getAttribute('.inv-puce--actif', 'data-m')) === 'soir');
await g.click('[data-action="inv-gerant"]'); await g.waitForSelector('[data-ecran="inv-gerant"]');

// ---- QR des sous-zones : PDF, une feuille par sous-zone, QR lisible
await g.click('[data-action="invf-qr"]'); await g.waitForSelector('[data-ecran="inv-qr"]');
ok('écran QR : ni clé ni adresse du script', !/AKfycb|exec|une-phrase/.test(await g.content()));
await g.click('[data-action="invf-qr-pdf"]'); await g.waitForSelector('[data-action="invf-qr-partager"]', { timeout: 60000 });
const pdf = await telecharger(g, '[data-action="invf-qr-partager"]'), PDF = fs.readFileSync(pdf);
const nSous = await g.evaluate(() => import('/v2/js/comptage.js').then(m => m.zones().filter(z => z.parent).length));
ok(`PDF ${pdf.split('/').pop()} : ${(PDF.toString('latin1').match(/\/Type \/Page /g) || []).length} pages pour ${nSous} sous-zones`, PDF.slice(0, 5).toString() === '%PDF-' && (PDF.toString('latin1').match(/\/Type \/Page /g) || []).length === nSous);
const deb = PDF.indexOf(Buffer.from([0xFF, 0xD8, 0xFF])), fin = PDF.indexOf(Buffer.from('\nendstream'), deb);
fs.writeFileSync('/home/claude/rendu/inv2b-qr-page1.jpg', PDF.slice(deb, fin));
const lu = execFileSync('python3', ['-I', '-c', 'import cv2,sys;im=cv2.imread(sys.argv[1],0);print(cv2.QRCodeDetector().detectAndDecode(im)[0])', '/home/claude/rendu/inv2b-qr-page1.jpg']).toString().trim();
ok(`QR de la 1re feuille lu par OpenCV : ${lu}`, /\/v2\/#zone=frigo-boissons$/.test(lu) && !/exec|cle|AKfycb/.test(lu));
await g.click('[data-action="inv-gerant"]'); await g.waitForSelector('[data-ecran="inv-gerant"]');

// ---- un inventoriste ouvre une feuille QR (lien #zone=…) : il arrive dans la bonne sous-zone
const A = await tel('Ali'), a = A.p;
const lien = (await g.evaluate(() => import('/v2/js/drive.js').then(m => m.lienInventaire()))).replace('https://corbeillepaulbert.github.io/etiquettes-corbeille', 'http://localhost:8766');
await a.goto(lien); await a.waitForSelector('[data-ecran="inv-entrer"]'); await a.fill('#inv-prenom', 'Ali'); await a.fill('#inv-code', code); await a.click('[data-action="inv-entrer"]');
await a.waitForSelector('[data-ecran="inv-zones"]', { timeout: 20000 });
ok('Ali : bouton « Scanner le QR de la sous-zone »', !!(await a.$('[data-action="inv-qr"]')));
await a.goto('http://localhost:8766/v2/#zone=reserve-bas'); await a.waitForSelector('[data-ecran="inv-compter"]', { timeout: 20000 });
ok('QR ouvert par l\'appareil photo : Ali compte dans « Réserve du bas »', /Réserve du bas/.test(await a.textContent('.mode')));
await a.evaluate(() => { location.hash = 'zone=pas-une-zone'; }); await a.waitForTimeout(800);
ok('QR d\'une sous-zone inconnue : retour à la liste avec un message', /pas une sous-zone de cet inventaire/.test(await texte(a)));
// lecture dans l'appli (Photo du QR) : dépend de ZXing (jsdelivr), mis en cache par le service worker sur l'iPhone
await a.click('[data-action="inv-qr"]'); await a.waitForSelector('.scan-plein[data-qr] input[type=file]', { state: 'attached' });
await a.setInputFiles('.scan-plein[data-qr] input[type=file]', '/home/claude/rendu/inv2b-qr-page1.jpg');
const lecture = await a.waitForSelector('[data-ecran="inv-compter"]', { timeout: 20000 }).then(() => a.textContent('.mode'), () => a.textContent('.scan-plein [data-msg]').catch(() => ''));
console.log(/Frigo boissons/.test(lecture) ? 'OK  QR lu dans l\'appli (photo) : Frigo boissons' : `(non bloquant) QR dans l'appli pas lu ici : ${lecture} — ZXing injoignable sans réseau dans le test`);
await a.evaluate(() => document.querySelector('.scan-plein .mode__fermer')?.click());

// ---- clôture : jours manquants, export Vente PLU, achats
await g.click('[data-action="invf-cloture"]'); await g.waitForSelector('[data-action="invf-creer"]', { timeout: 60000 });
let C = await texte(g);
const dernier = post({ action: 'ventesJours', cle: CLE, du: '2026-11-20', au: '2026-11-28' }).dernier;
const auj = await g.evaluate(() => import('/v2/js/inv-cloture.js').then(m => m.jourDe(Date.now())));
ok(`tickets jusqu'au ${dernier} : il manque les ventes jusqu'au ${auj}, bouton désactivé`, /Il manque les ventes/.test(C) && await g.$eval('[data-action="invf-creer"]', x => x.disabled));
ok('les deux choix : déposer un export nommé avec ses dates, ou attendre', /Vente PLU \d{2}-\d{2}-\d{4} au \d{2}-\d{2}-\d{4}\.xlsx|Vente PLU \d{2}-\d{2}-\d{4} au/.test(C) && /attendre les tickets/i.test(C));
ok('clôture : avertit des sous-zones pas finies et de la facture pas lue', /pas finies/.test(C) && /pas encore lue/.test(C));
await g.screenshot({ path: out + '-2-cloture-manque.png', fullPage: true });
const nomEx = await g.textContent('.inv-nom-fichier');
const VJ = post({ action: 'ventesJours', cle: CLE, du: '2026-11-20', au: dernier });
const jour = k => VJ.jours[k.replace(/-/g, '')] || {};
// export des jours manquants : Coca 6, gros 3
const xlsxB64 = await g.evaluate(([n, c, gr]) => import('/v2/js/moteur/import.js').then(async m => { const bl = m.xlsx('Vente PLU', [['CODEBAR', 'LIBELLE', 'Qté vendue'], [c, 'COCA', 6], [gr, 'GROS', 3]]); const ab = await bl.arrayBuffer(); let s = ''; new Uint8Array(ab).forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }), [nomEx, COCA, gros]);
await g.setInputFiles('[data-invf-export]', { name: nomEx, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(xlsxB64, 'base64') });
await g.waitForFunction(() => document.querySelector('[data-action="invf-creer"]') && !document.querySelector('[data-action="invf-creer"]').disabled, null, { timeout: 30000 });
C = await texte(g);
ok(`export « ${nomEx} » rangé : plus rien ne manque`, /rangé/.test(C) && !/Il manque les ventes/.test(C));
const res = await g.evaluate(() => Promise.all([import('/v2/js/comptage.js'), import('/v2/js/inv-cloture.js'), import('/v2/js/donnees.js'), import('/v2/js/achats-lus.js')]).then(async ([c, k, d, ac]) => {
  const per = Object.values(await d.lirePeriodes()).filter(p => p.src !== 'NF525' && p.du && p.q);
  const v = await d.lire('invVentesJours', null);
  return k.recaler({ toutes: c.toutesLignes(), produits: d.etat.produits, arret: k.jourDe(Date.now()), ventesJours: v.jours, dernierTicket: v.dernier, exports: per, achats: ac.achatsLus() });
}));
const L = Object.fromEntries(res.lignes.map(l => [l.e, l]));
const sCoca = d => (jour(d)[COCA] || [0])[0];
const joursApres = [];
for (let d = new Date('2026-11-25T12:00Z'); d.toISOString().slice(0, 10) <= dernier; d.setUTCDate(d.getUTCDate() + 1)) joursApres.push(d.toISOString().slice(0, 10));
const nManque = (new Date(auj + 'T12:00Z') - new Date(dernier + 'T12:00Z')) / 864e5;
const venduCoca = 0.5 * sCoca('2026-11-24') + joursApres.reduce((s, d) => s + sCoca(d), 0) + 6 * nManque / nManque;
ok(`Coca : compté 30 le 24/11 − vendu ${L[COCA].vendu} (moitié du 24, tickets jusqu'au ${dernier}, export pour la suite) + reçu ${L[COCA].recu} (facture du 25/11) = ${L[COCA].importe}`,
  Math.abs(L[COCA].vendu - venduCoca) < 0.02 && L[COCA].recu === 24 && L[COCA].importe === Math.max(0, Math.round(30 - venduCoca + 24)));
ok(`${P[gros].lib} : compté 1, vendu ${L[gros].vendu} → importé 0 et dans les écarts`, L[gros].importe === 0 && L[gros].aZero);
ok('code inconnu en caisse mis à part', res.inconnus.some(x => x.e === INCONNU && x.q === 4) && !L[INCONNU]);
ok('Cristaline comptée le 25/11 : moitié du 25 + 26 retirés', Math.abs(L[CRIS].vendu - (0.5 * ((jour('2026-11-25')[CRIS] || [0])[0]) + joursApres.slice(1).reduce((s, d) => s + ((jour(d)[CRIS] || [0])[0]), 0) + 0)) < 0.02);
ok('clôture : écarts du recalage (mis à 0)', /Écarts du recalage · \d/.test(C) && C.includes(`→ 0`));
await g.screenshot({ path: out + '-3-cloture-prete.png', fullPage: true });
await g.click('[data-action="invf-detail"]'); await g.waitForSelector('[data-ecran="inv-detail"]');
const D = await texte(g);
ok('détail compté / vendu / reçu / importé', /Compté/.test(D) && /Vendu/.test(D) && /Reçu/.test(D) && /Importé/.test(D) && /reçu : PROMOCASH/.test(D));
await g.screenshot({ path: out + '-4-detail.png', fullPage: false });
await g.click('[data-action="invf-cloture"]'); await g.waitForSelector('[data-action="invf-creer"]:not([disabled])', { timeout: 30000 });

// ---- créer le fichier, puis Annuler : l'inventaire reste ouvert
await g.click('[data-action="invf-creer"]'); await g.waitForSelector('[data-ecran="inv-consigne"]');
ok('toast « l\'inventaire se ferme » avec Annuler', /se ferme/.test(await g.textContent('.toast')) && !!(await g.$('.toast button')));
await g.click('.toast button'); await g.waitForTimeout(7000);
ok('Annuler : inventaire toujours ouvert, clôture retirée', post({ action: 'invEtat', cle: CLE }).inv.ferme === false && (await g.evaluate(() => import('/v2/js/inv-fin.js').then(m => m.cloturesFaites()))).length === 0);
// ---- pour de bon
await g.waitForSelector('[data-action="invf-creer"]:not([disabled])', { timeout: 30000 });
await g.click('[data-action="invf-creer"]'); await g.waitForSelector('[data-ecran="inv-consigne"]');
const K = await texte(g);
ok('consigne : Stock › Inventaire, clôture partielle, tester une ligne d\'abord', /Stock › Inventaire/.test(K) && /partielle/.test(K) && /Teste d'abord une ligne/.test(K));
ok('consigne : code inconnu listé à part', K.includes(INCONNU));
const fx = await telecharger(g, '[data-action="invf-fichier"]'), rows = lignesXlsx(fx);
const codes = rows.map(r => r[0].texte);
ok(`fichier ${fx.split('/').pop()} : ${rows.length} lignes, code-barres en texte, quantités en nombres, aucun doublon`, rows.length === res.lignes.length && rows.every(r => r.length === 2 && typeof r[0].texte === 'string' && Number.isInteger(r[1].nombre) && r[1].nombre >= 0) && new Set(codes).size === codes.length);
ok('fichier : Coca à sa quantité recalée, inconnu absent', rows.find(r => r[0].texte === COCA)?.[1].nombre === L[COCA].importe && !codes.includes(INCONNU));
const fe = await telecharger(g, '[data-action="invf-essai"]');
ok(`fichier d'essai : ${lignesXlsx(fe).length} ligne`, lignesXlsx(fe).length === 1 && /ESSAI-1-LIGNE/.test(fe));
await g.screenshot({ path: out + '-5-consigne.png', fullPage: true });
await g.waitForTimeout(7500);
ok('après 6 s : inventaire fermé dans le Drive', post({ action: 'invEtat', cle: CLE }).inv.ferme === true);
ok('consigne : « Inventaire fermé »', /Inventaire fermé/.test(await texte(g)));
// ---- le téléphone d'Ali s'efface
await a.goto('http://localhost:8766/v2/'); await a.waitForFunction(() => /Merci/.test(document.querySelector('h1')?.textContent || ''), null, { timeout: 30000 }).catch(() => { });
const vide = await a.evaluate(() => import('/v2/js/donnees.js').then(async m => ({ tel: await m.lire('invTel', null), prod: await m.lire('invProduits', null) })));
ok('téléphone d\'Ali : « Merci », base effacée', /Merci/.test(await a.textContent('h1')) && !vide.tel?.inv && !vide.prod);
// ---- après la clôture, le gérant retrouve le fichier
await g.click('[data-action="accueil"]'); await g.waitForSelector('.tuile'); await g.click('[data-mode="inventaire"]'); await g.waitForSelector('[data-ecran="inv-preparer"]');
ok('après la clôture : « Dernière clôture » avec le fichier', /Dernière clôture/.test(await texte(g)) && !!(await g.$('[data-action="invf-consigne"]')));
console.log('violations :', violations, '| erreurs :', errs);
await b.close();
process.exit(echecs || violations.length || errs.length ? 1 : 0);
