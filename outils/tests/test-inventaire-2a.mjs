// Lot 7, partie 2a : stock de référence (tickets NF525 réels), onglets Écarts / Oublis / Journal, décisions du gérant.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations } from './gas-mock.mjs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test';
const { ctx, props } = monDrive({ nf525: '/home/claude/nf525-test' }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).texte);
const ok = (t, c) => console.log(c ? 'OK ' : 'ÉCHEC', t);
const out = '/home/claude/rendu/inv2a';
const URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
async function tel(nom) {
  const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => errs.push(nom + ' : ' + e.message)); return { c, p };
}
const texte = async (p, s = '.scr__corps') => (await p.textContent(s)).replace(/\s+/g, ' ').trim();
// ---- gérant : ouvrir l'inventaire
const G = await tel('gérant'), g = G.p;
await g.goto('http://localhost:8766/v2/'); await g.waitForSelector('.tuile');
await g.click('[data-action="reglages"]'); await g.fill('#drv-url', URL_EXEC); await g.fill('#drv-cle', CLE); await g.click('[data-action="relier"]'); await g.waitForSelector('[data-action="delier"]'); await g.click('[data-action="fin-reglages"]');
await g.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 180000 });
await g.click('[data-mode="inventaire"]'); await g.waitForSelector('[data-ecran="inv-preparer"]');
await g.click('[data-action="inv-ouvrir"]'); await g.waitForSelector('[data-ecran="inv-gerant"]', { timeout: 30000 });
await g.waitForFunction(() => /Stock de référence prêt/.test(document.body.textContent), null, { timeout: 60000 });
const R = await g.evaluate(() => import('/v2/js/inv-ref.js').then(m => { const r = m.reference(); return { source: r.source, au: r.au, n: Object.keys(r.ref).length, v24: r.vendus24.length, coca: r.ref['5449000000996'], q30: r.q30['5449000000996'], q365: r.q365['5449000000996'], top: Object.entries(r.ref).sort((a, b) => b[1] - a[1]).slice(0, 40) }; }));
ok(`référence depuis les tickets (${R.source}, au ${R.au}) : ${R.n} produits, ${R.v24} vendus en 24 mois`, R.source === 'NF525' && R.n > 500 && R.v24 > R.n);
ok(`Coca : référence ${R.coca} = max(30 j ${R.q30}, 12 mois ${R.q365} / 12)`, R.coca === Math.ceil(Math.max(R.q30, R.q365 / 12)));
console.log('   zones :', await texte(g, '.inv-onglets'));
// ---- inventoristes (par le script directement, comme leurs téléphones)
const code = post({ action: 'invCode', cle: CLE }).code;
const jet = p => post({ action: 'invEntrer', code, prenom: p }).jeton;
const ja = jet('Ali'), js = jet('Sami');
const P = await g.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.produits));
const gros = R.top.map(x => x[0]).filter(e => P[e] && !['5449000000996', '3268840001008'].includes(e) && !/^2\d{12}$/.test(e) && !/FRUIT|LEG|PAIN|BOULANG/i.test(P[e].dep || ''))[0];
const t = (m) => new Date(Date.now() - m * 60e3).toISOString();
post({ action: 'invEnvoyer', jetonInv: ja, appareil: 'aliphone0001', lignes: [
  { id: 'ali-000001', e: '5449000000996', q: 18, z: 'frigo-boissons', t: t(30) },
  { id: 'ali-000002', e: gros, q: 0, z: 'mur-1', t: t(29) },
  { id: 'ali-000003', e: '3268840001008', q: 12, z: 'frigo-boissons', t: t(28) }] });
post({ action: 'invEnvoyer', jetonInv: js, appareil: 'samiphone001', lignes: [
  { id: 'sami-00001', e: '5449000000996', q: 16, z: 'frigo-boissons', t: t(20) },
  { id: 'sami-00002', e: '3268840001008', q: 12, z: 'frigo-boissons', t: t(19) },
  { id: 'sami-00003', e: '0000', q: 0, z: 'reserve-haut', t: t(18) }] });
await g.waitForTimeout(11500);
// ---- onglet Écarts
await g.click('[data-action="invg-onglet"][data-o="ecarts"]'); await g.waitForTimeout(300);
const E = await texte(g);
ok('écart de recomptage Coca : Ali 18, Sami 16', /Ali 18, Sami 16/.test(E) && !!(await g.$('[data-action="invg-garder"][data-q="18"]')) && !!(await g.$('[data-action="invg-garder"][data-q="16"]')));
ok('Cristaline 12 / 12 : confirmé, pas un écart', !/Cristaline[^·]*Ali 12/i.test(E));
ok(`0 compté pour ${P[gros].lib} (référence ${R.top.find(x => x[0] === gros)[1]}) : loin de la référence`, E.includes('Compté 0 · référence'));
await g.screenshot({ path: out + '-1-ecarts.png', fullPage: true });
await g.click('[data-action="invg-garder"][data-q="18"]'); await g.waitForTimeout(300);
ok('« Garder 18 » : toast avec Annuler', /gardé/.test(await g.textContent('.toast')) && !!(await g.$('.toast button')));
ok('l\'écart disparaît', !/Ali 18, Sami 16/.test(await texte(g)));
await g.click(`[data-action="invg-recompter"][data-e="${gros}"]`); await g.waitForTimeout(300);
ok('« Faire recompter » : envoyé à recompter', /En attente de recomptage · 1/.test(await texte(g)));
await g.waitForTimeout(11500);
const lignesG = Object.values(post({ action: 'invLire', cle: CLE }).appareils).flatMap(a => a.lignes).filter(l => l.dec);
ok(`décisions dans le Drive : ${lignesG.map(l => `${l.dec} ${l.e.slice(-4)} ${l.q} ${l.z}`).join(', ')}`, lignesG.length === 2 && lignesG.some(l => l.dec === 'garder' && l.q === 18));
const tot = await g.evaluate(() => Promise.all([import('/v2/js/comptage.js'), import('/v2/js/inv-calcul.js')]).then(([c, k]) => k.totaux(c.toutesLignes())['5449000000996']));
ok(`total Coca retenu : ${tot}`, tot === 18);
// ---- Ali voit « À recompter » dans le Mur 1
const A = await tel('Ali'), a = A.p;
const lien = await g.evaluate(() => import('/v2/js/drive.js').then(m => m.lienInventaire()));
await a.goto(lien.replace('https://corbeillepaulbert.github.io/etiquettes-corbeille', 'http://localhost:8766'));
await a.waitForSelector('[data-ecran="inv-entrer"]'); await a.fill('#inv-prenom', 'Ali'); await a.fill('#inv-code', code); await a.click('[data-action="inv-entrer"]');
await a.waitForSelector('[data-ecran="inv-zones"]', { timeout: 20000 }); await a.waitForTimeout(1500);
ok('Ali : « Demandé par le gérant »', /Demandé par le gérant · 1/.test(await texte(a)));
await a.click('[data-action="inv-zone"][data-z="mur-1"]'); await a.waitForSelector('[data-ecran="inv-compter"]');
ok('Ali, Mur 1 : « À recompter ici »', /À recompter ici · 1/.test(await texte(a)));
ok('aucun prix ni référence chez l\'inventoriste', !/€|référence/.test(await texte(a)));
await a.screenshot({ path: out + '-2-recompter.png', fullPage: true });
await a.click('[data-action="inv-scanner"]'); await a.click('.scan-plein [data-t="taper"]'); await a.fill('.feuille-saisie input', gros); await a.click('.feuille-saisie button');
await a.waitForSelector('.inv-pave'); for (const ch of '24') await a.click(`[data-action="inv-touche"][data-v="${ch}"]`);
await a.click('[data-action="inv-valider"]:not([data-suite])'); await a.waitForTimeout(400);
ok('après recomptage, plus rien à recompter', !/À recompter ici/.test(await texte(a)));
await a.waitForTimeout(11500); await g.waitForTimeout(11000);
const tot2 = await g.evaluate(e => Promise.all([import('/v2/js/comptage.js'), import('/v2/js/inv-calcul.js')]).then(([c, k]) => k.totaux(c.toutesLignes())[e]), gros);
ok(`recomptage d'Ali (24) remplace son 0 : total ${tot2}`, tot2 === 24);
// ---- Oublis
await g.click('[data-action="invg-onglet"][data-o="oublis"]'); await g.waitForTimeout(300);
const O = await g.evaluate(() => Promise.all([import('/v2/js/comptage.js'), import('/v2/js/inv-calcul.js'), import('/v2/js/inv-ref.js'), import('/v2/js/donnees.js')]).then(([c, k, r, d]) => k.oublis(c.toutesLignes(), r.reference().vendus24, r.reference().ref, d.etat.produits).slice(0, 5)));
console.log('   oublis en tête :', O.map(x => `${x.lib} réf ${x.ref} ≈ ${x.valeur} €`).join(' | '));
ok('oublis triés par valeur, sans fruits et légumes ni produits pesés', O.length === 5 && O.every((x, i) => i === 0 || (O[i - 1].valeur ?? -1) >= (x.valeur ?? -1)) && O.every(x => !/^2\d{12}$/.test(x.e)));
ok('Coca compté : pas dans les oublis', !(await texte(g)).includes('Coca Cola 33 cl'));
await g.screenshot({ path: out + '-3-oublis.png', fullPage: false });
await g.click('[data-action="invg-recompter"][data-z=""] >> nth=0'); await g.waitForTimeout(300);
ok('« Faire chercher » : marqué « À chercher »', /À chercher/.test(await texte(g)));
// ---- Journal
await g.click('[data-action="invg-onglet"][data-o="journal"]'); await g.waitForTimeout(300);
const J1 = await texte(g);
await g.click('[data-action="invg-filtre"][data-k="qui"][data-v="Sami"]'); await g.waitForTimeout(200);
const J2 = await g.$$eval('.ligne .ligne__detail', e => e.map(x => x.textContent));
ok(`journal filtré sur Sami : ${J2.length} lignes, toutes de Sami`, J2.length === 3 && J2.every(x => x.startsWith('Sami')));
await g.click('[data-action="invg-filtre"][data-k="qui"][data-v=""]'); await g.click('[data-action="invg-filtre"][data-k="z"][data-v="mur-1"]'); await g.waitForTimeout(200);
const J3 = await g.$$eval('.ligne .ligne__detail', e => e.map(x => x.textContent));
ok(`journal filtré sur le Mur 1 : ${J3.length} lignes`, J3.length >= 3 && J3.every(x => /Mur 1/.test(x)));
ok('journal : décisions visibles', /décision : garder 18/.test(J1) && /à recompter/.test(J1));
await g.screenshot({ path: out + '-4-journal.png', fullPage: true });
// ---- Annuler une décision
await g.click('[data-action="invg-onglet"][data-o="ecarts"]');
const nAvant = (await g.$$('.inv-ecart')).length;
const premier = await g.$('[data-action="invg-ok"]');
if (premier) { await premier.click(); await g.waitForTimeout(200); await g.click('.toast button'); await g.waitForTimeout(300); ok('Annuler remet l\'écart', (await g.$$('.inv-ecart')).length === nAvant); }
// ---- le défilement reste en place à la mise à jour
await g.click('[data-action="invg-onglet"][data-o="oublis"]'); await g.evaluate(() => { const e = document.querySelector('.scr__corps'); e.scrollTop = 600; document.getElementById('app').scrollTop = 600; });
const y1 = await g.evaluate(() => document.querySelector('.scr__corps').scrollTop + document.getElementById('app').scrollTop); await g.waitForTimeout(11000);
const y2 = await g.evaluate(() => document.querySelector('.scr__corps').scrollTop + document.getElementById('app').scrollTop);
ok(`défilement gardé à la mise à jour (${y1} → ${y2})`, y1 === y2);
console.log('violations :', violations, '| erreurs :', errs);
await b.close();
