// Ramadan 2027 approfondi (semaine 49, partie 3) : magasin jour par jour, fiche Ramadan d'un produit, calendrier de commande
// par fournisseur, aide de vente Excel, nouveaux produits à tester, tuile à J-90. Tickets de caisse réels, Drive simulé.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { execFileSync } from 'child_process';
import fs from 'fs';
import { monDrive, violations } from './gas-mock.mjs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/ramadan27';
fs.mkdirSync(OUT, { recursive: true });
const { ctx, props } = monDrive({ nf525: '/home/claude/nf525-test' }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const ok = (t, c) => console.log(c ? 'OK ' : 'ÉCHEC', t);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); appels.push(JSON.parse(body).action); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 180000 });
// produits du catalogue (fournisseur, prix d'achat) : export produits du Drive simulé
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');

// 1. tuile à J-90
const tuile = await p.$('.tuile--ramadan');
const jours = await p.evaluate(() => import('/v2/js/ramadan.js').then(m => m.calendrier()).then(c => c.dans));
ok(`tuile de l'accueil à J-${jours} (affichée dès J-90)`, jours > 90 ? !tuile : !!tuile);
if (tuile) console.log('   tuile :', (await tuile.textContent()).replace(/\s+/g, ' ').trim());
await p.screenshot({ path: OUT + '/1-accueil.png' });

// 2. écran Ramadan : menu approfondi (données jour par jour demandées au script)
await p.click('.tuile--ramadan, [data-action="ramadan"]');
await p.waitForSelector('[data-action="ram-magasin"]', { timeout: 60000 });
ok('ramadanJours et indexProduits demandés au script', appels.includes('ramadanJours') && appels.includes('indexProduits'));
console.log('   menu :', (await p.textContent('.ram-menu')).replace(/\s+/g, ' ').trim().slice(0, 400));
await p.screenshot({ path: OUT + '/2-ramadan.png', fullPage: true });

// 3. le magasin jour par jour
await p.click('[data-action="ram-magasin"]'); await p.waitForSelector('[data-ecran="ram-magasin"]');
const nbBarres = await p.$$eval('.ram-graph rect:not(.rg-zone)', r => r.length);
ok(`graphique du magasin : ${nbBarres} barres (J-21 → Aïd)`, nbBarres >= 45 && nbBarres <= 53);
const faits = await p.$$eval('.ram-fait', f => f.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
faits.forEach(f => console.log('   ' + f));
ok('7 repères (démarrage, semaine avant, premiers jours, mois, week-ends, 10 derniers jours, veille) avec le détail par année', faits.length === 7 && faits.every(f => /2023/.test(f) && /2026/.test(f)));
await p.screenshot({ path: OUT + '/3-magasin.png', fullPage: true });
await p.click('[data-action="ram-mag-an"][data-an="2024"]'); await p.waitForSelector('.inv-puce--actif[data-an="2024"]');
ok('changement d\'année (2024)', /Ramadan 2024/.test(await p.textContent('.ram-carte-graph')));
// recoupement : CA du Ramadan 2025 à l'écran = somme de CA_JOUR du 01/03 au 29/03/2025
await p.click('[data-action="ram-mag-an"][data-an="2025"]'); await p.waitForSelector('.inv-puce--actif[data-an="2025"]');
const caEcran = +(await p.textContent('.ram-carte-graph .titre-3')).match(/:\s*([\d\s  ]+)/)[1].replace(/\D/g, '');
const caOff = Math.round(ctx.caJours().filter(x => x[0] >= '20250301' && x[0] <= '20250329').reduce((s, x) => s + x[1], 0));
ok(`CA du Ramadan 2025 à l'écran ${caEcran} € = CA_JOUR ${caOff} €`, Math.abs(caEcran - caOff) <= 1);
// tailles : texte ≥ 18 px, cibles ≥ 48 px
const petits = await p.evaluate(() => [...document.querySelectorAll('.scr__corps *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className + ':' + getComputedStyle(e).fontSize));
ok(`texte de 18 px minimum (${petits.length} trop petit${petits.length > 1 ? 's' : ''}) ${petits.slice(0, 3).join(' ')}`, !petits.length);
await p.click('[data-action="ramadan"]'); await p.waitForSelector('[data-ecran="ramadan"] .ram-menu');

// 4. fiche Ramadan d'un produit
await p.click('[data-action="ram-produit"] >> nth=0'); await p.waitForSelector('[data-ecran="ram-produit"]');
const minis = await p.$$('.ram-mini');
console.log('   fiche :', (await p.textContent('.scr__corps')).replace(/\s+/g, ' ').trim().slice(0, 420));
ok(`fiche produit : ${minis.length} petites courbes (une par année)`, minis.length >= 2 && minis.length <= 4);
ok('fiche produit : commandes et parts (début, milieu, fin, veille)', !!(await p.$('.ram-cmd')) && !!(await p.$('.ram-parts')));
await p.screenshot({ path: OUT + '/4-produit.png', fullPage: true });
await p.click('[data-action="ramadan"]'); await p.waitForSelector('[data-ecran="ramadan"] .ram-menu');

// 5. calendrier de commande
await p.click('[data-action="ram-cal"]'); await p.waitForSelector('[data-ecran="ram-cal"]');
const cal = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   calendrier :', cal.slice(0, 600));
ok('calendrier : dates 2027 (janvier et février) et budget', /janvier/.test(cal) && /février/.test(cal) && /€/.test(cal));
const calc = await p.evaluate(async () => {
  const C = await import('/v2/js/ramadan-calcul.js');
  // un produit à date limite courte (15 jours) : réassorts ; longue (365 jours) : une seule commande
  const P = { avantLoin: 7, avantPres: 7, parts: { debut: 0.3, milieu: 0.3, fin: 0.4 } }, cal = { debut: '2027-02-08', aid: '2027-03-10' };
  return { court: C.commandesProduit(30, P, cal, 15), long: C.commandesProduit(30, P, cal, 365) };
});
ok(`date limite 15 j : ${calc.court.length} livraisons (${calc.court.map(l => l.jour + ':' + l.qte).join(', ')})`, calc.court.length >= 3 && calc.court.every((l, i) => i === 0 || l.jour > calc.court[i - 1].jour));
ok(`date limite 1 an : une commande de ${calc.long[0].qte} le ${calc.long[0].jour}`, calc.long.length === 1 && calc.long[0].qte === 37 && calc.long[0].jour === "2027-01-31");
await p.screenshot({ path: OUT + '/5-calendrier.png', fullPage: true });
// budget d'un fournisseur = somme quantité × prix d'achat du catalogue ; produits sans prix comptés à part
await p.click('[data-action="ram-four"] >> nth=0'); await p.waitForSelector('[data-ecran="ram-four"]');
const four = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   fournisseur :', four.slice(0, 400));
const verif = await p.evaluate(async () => {
  const { etat } = await import('/v2/js/donnees.js'); const C = await import('/v2/js/ramadan-calcul.js');
  const nom = document.querySelector('[data-ecran="ram-four"] h1').textContent;
  const lignes = [...document.querySelectorAll('[data-ecran="ram-four"] .cons-ligne')].map(l => ({ e: l.querySelector('[data-e]').dataset.e, q: +l.querySelector('.cons-qte b').textContent }));
  let budget = 0, sans = 0; for (const l of lignes) { const o = etat.produits[l.e]; if (o.pa0 > 0) budget += l.q * o.pa0; else sans++; if ((o.four || '').trim() !== nom.trim() && nom !== 'Sans fournisseur dans la caisse') return { faux: o.lib }; }
  return { nom, budget: Math.round(budget), sans, n: lignes.length };
});
ok(`fournisseur ${verif.nom} : ${verif.n} lignes, budget recalculé ${verif.budget} € affiché`, !verif.faux && four.replace(/\s/g, '').includes(String(verif.budget).replace(/\B(?=(\d{3})+(?!\d))/g, '')) || four.replace(/[\s  ]/g, '').includes(verif.budget.toLocaleString('fr-FR').replace(/[\s  ]/g, '')));
await p.screenshot({ path: OUT + '/6-fournisseur.png', fullPage: true });

// 6. aide de vente : Excel par fournisseur et pour tous
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ecran="ram-four"] [data-action="ram-xlsx"]')]);
const f1 = OUT + '/' + dl.suggestedFilename(); await dl.saveAs(f1);
await p.click('[data-action="ram-cal"]'); await p.waitForSelector('[data-ecran="ram-cal"]');
const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-action="ram-xlsx"][data-f="*"]')]);
const f2 = OUT + '/' + dl2.suggestedFilename(); await dl2.saveAs(f2);
const lu = JSON.parse(execFileSync('python3', ['-I', '-c', `
import json,sys,openpyxl
out={}
for f in sys.argv[1:]:
  ws=openpyxl.load_workbook(f).active; rows=[[c.value for c in r] for r in ws.iter_rows()]
  out[f]={'tete':rows[0],'n':len(rows)-1,'ex':rows[1:4]}
print(json.dumps(out,default=str))`, f1, f2]).toString());
const a = lu[f1], t = lu[f2];
console.log('   ' + dl.suggestedFilename(), a.n, 'lignes |', a.tete.join(' | '));
console.log('   ex :', JSON.stringify(a.ex[0]));
const i23 = a.tete.indexOf('Ramadan 2023'), iMax = a.tete.indexOf('Plus haut'), iAn = a.tete.indexOf('Année du plus haut');
ok('aide de vente : colonnes par année, plus haut, année, prix d\'achat', i23 >= 0 && iMax > i23 && a.tete.includes("Prix d'achat HT (catalogue)"));
ok('plus haut = maximum des 4 Ramadans, avec la bonne année', a.ex.every(r => { const v = r.slice(i23, i23 + 4).map(x => +x || 0); return Math.abs(Math.max(...v) - r[iMax]) < 1e-6 && (r[iMax] === 0 || v[(+r[iAn]) - 2023] === r[iMax]); }));
ok(`tous les fournisseurs : ${t.n} lignes, colonne Fournisseur`, t.tete[0] === 'Fournisseur' && t.n > a.n);
// recoupement avec l'export « RAMADAN 2025 » (quantité vendue) sur le premier produit
const r25 = a.ex[0][a.tete.indexOf('Ramadan 2025')], e0 = String(a.ex[0][a.tete.indexOf('Code-barres')]);
const nf = ctx.doPost({ postData: { contents: JSON.stringify({ cle: CLE, action: 'ventes', periodes: [{ cle: 'x', du: '2025-03-01', au: '2025-03-29' }] }) } });
const q25 = JSON.parse(nf.texte).periodes.x.q[e0] || 0;
ok(`Ramadan 2025 du 1er produit : ${r25} = tickets ${q25}`, Math.abs((+r25 || 0) - q25) < 1e-6);

// 7. nouveaux produits à tester
await p.click('[data-action="ramadan"]'); await p.waitForSelector('[data-ecran="ramadan"] .ram-menu');
await p.click('[data-action="ram-nouveaux"]'); await p.waitForSelector('[data-ecran="ram-nouveaux"]');
const nouv = await p.evaluate(async () => {
  const idx = (await import('/v2/js/ramadan-plus.js')).indexProduits();
  return [...document.querySelectorAll('[data-action="ram-tester"]')].map(b => ({ e: b.dataset.e, premiere: idx[b.dataset.e][0] }));
});
console.log('   nouveaux :', (await p.textContent('.scr__corps')).replace(/\s+/g, ' ').slice(0, 400));
ok(`nouveaux : ${nouv.length} produits, tous vendus pour la première fois après le 20/03/2026`, nouv.length > 0 && nouv.every(n => n.premiere > '20260320'));
await p.screenshot({ path: OUT + '/7-nouveaux.png', fullPage: true });
if (nouv.length) {
  const avant = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.liste.length));
  await p.click('[data-action="ram-tester"] >> nth=0'); await p.waitForSelector('.cons-ligne--ok');
  const apres = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.liste.length));
  const annuler = await p.$('text=Annuler');
  ok(`« + » ajoute à la liste (${avant} → ${apres}) avec « Annuler »`, apres === avant + 1 && !!annuler);
  if (annuler) { await annuler.click(); await p.waitForTimeout(300); ok('Annuler retire la ligne', (await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.liste.length))) === avant); }
}

// 8. « + » sur un produit du Ramadan : quantité de la première commande
await p.click('[data-action="ramadan"]'); await p.waitForSelector('[data-ecran="ramadan"] .ram-menu');
const e1 = await p.getAttribute('[data-action="ram-ajouter"] >> nth=0', 'data-e');
await p.click('[data-action="ram-ajouter"] >> nth=0'); await p.waitForTimeout(400);
const l1 = await p.evaluate(e => import('/v2/js/donnees.js').then(m => m.etat.liste.find(l => l.e === e)), e1);
console.log('   ligne de liste :', JSON.stringify(l1));
ok('liste : quantité et date de la première commande', l1 && /à recevoir avant le \d\d\/\d\d\/2027/.test(l1.raison));

// 9. hors ligne : l'écran Ramadan se rouvre avec les données gardées
await c.setOffline(true); await p.reload(); await p.waitForSelector('.tuile');
await p.click('.tuile--ramadan, [data-action="ramadan"]'); await p.waitForSelector('[data-ecran="ramadan"] .ram-menu', { timeout: 20000 });
ok('hors ligne : menu Ramadan toujours là', !!(await p.$('[data-action="ram-cal"]')));
await c.setOffline(false);
console.log('violations :', violations, '| erreurs :', errs);
await b.close();
