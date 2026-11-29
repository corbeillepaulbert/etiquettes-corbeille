// Rapport du matin (semaine 49, partie 4) : chiffres du dernier jour complet et des 7 jours (recoupés avec CA_JOUR),
// ruptures probables (recoupées avec les lignes de tickets brutes), hausses / baisses, nouveautés, « Ajouter à ma liste d'achat »
// avec « Annuler », résumé de l'accueil, hors ligne. Plus des cas construits : jours de fermeture, changement de code-barres.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { monDrive, violations } from './gas-mock.mjs';
import * as R from '../../v2/js/rapport-calcul.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/rapport-matin', NF = '/home/claude/nf525-test';
fs.mkdirSync(OUT, { recursive: true });
const pleine = pg => pg.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('app'), ...document.querySelectorAll('.scr, .scr__corps')]) if (e) { e.style.height = 'auto'; e.style.maxHeight = 'none'; e.style.overflow = 'visible'; } });
const ok = (t, c) => console.log(c ? 'OK ' : 'ÉCHEC', t);

// ---------- 1. cas construits (sans navigateur) ----------
{
  // magasin fermé le dimanche (pas de clôture) ; 28 jours finissant un mardi
  const au = '20261124', ca = [], jours = {};
  for (let i = 40; i >= 0; i--) { const d = R.dec(au, -i), dim = new Date(R.versIso(d) + 'T12:00').getDay() === 0; if (!dim) { ca.push([d, 500, 0, 0, 0, 100]); jours[d] = {}; } }
  const ouverts = ca.map(x => x[0]);
  const P = { A: { lib: 'PRODUIT A' }, B: { lib: 'PRODUIT B' }, C: { lib: 'PRODUIT C' }, G: { lib: 'EPICERIE TAUX REDUIT' } };
  for (const d of ouverts) { jours[d].B = [2, 3]; jours[d].G = [5, 10]; }
  // A : vendu chaque jour d'ouverture sauf les 3 derniers (le dimanche 22 entre les deux ne compte pas)
  ouverts.slice(0, -3).forEach(d => { jours[d].A = [2, 4]; });
  // C : vendu chaque jour sauf les 2 derniers jours d'ouverture : pas encore une rupture
  ouverts.slice(0, -2).forEach(d => { jours[d].C = [1, 2]; });
  delete jours[ouverts[ouverts.length - 1]].B; delete jours[ouverts[ouverts.length - 2]].B; delete jours[ouverts[ouverts.length - 3]].B;
  const rup = R.rupturesProbables({ jours, caJours: ca, au, produits: P });
  ok(`jours de fermeture : A et B en rupture après 3 jours d'ouverture (${rup.map(x => x.e + ':' + x.silence).join(', ')}), pas C (2 jours)`, rup.length === 2 && rup.every(x => x.silence === 3) && !rup.some(x => x.e === 'C'));
  ok('touche « EPICERIE TAUX REDUIT » jamais analysée', !rup.some(x => x.e === 'G') && R.generique(P.G));
  ok('classement par CA perdu par jour (A 4 € avant B 3 €)', rup[0].e === 'A');
  ok('même produit, nouveau code : « OEUFS FRAIS X30 » / « OEUFS PAR 30 », « REDBULL » / « RED BULL 25CL »', R.memeProduit('OEUFS FRAIS X30', 'OEUFS PAR 30') && R.memeProduit('REDBULL', 'RED BULL 25CL') && !R.memeProduit('PAIN BOLLANI', 'PAIN ROND'));
  // 4 mardis d'avant dont un fermé (pas de clôture) : la moyenne se fait sur 3
  const ca2 = ca.filter(x => x[0] !== R.dec(au, -14));
  const m = R.chiffresMagasin(ca2, au);
  ok(`moyenne des mardis d'avant sur les jours ouverts seulement (${m.jour.s4.n})`, m.jour.s4.n === 3 && m.jour.s4.ca === 500);
}

// ---------- 2. l'appli, avec les tickets réels ----------
const { ctx, props } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); appels.push(JSON.parse(body).action); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 180000 });
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
// à la synchronisation suivante, le rapport est recalculé avec le catalogue (il ne l'était pas sans produits)
await p.evaluate(() => import('/v2/js/rapport.js').then(m => m.majRapport()));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.rap-resume', { timeout: 60000 });
ok('ventesJours et indexProduits demandés au script', appels.includes('ventesJours') && appels.includes('indexProduits'));
const resume = (await p.textContent('.rap-resume')).replace(/\s+/g, ' ').trim();
console.log('   accueil :', resume);
ok('résumé d\'une ligne sous la carte des ventes', /rupture|nouveaut|hausse|Rien/.test(resume));
await p.screenshot({ path: OUT + '/1-accueil.png' });
const nAppels = appels.filter(a => a === 'ventesJours').length;

// l'écran
await p.click('.rap-resume'); await p.waitForSelector('[data-ecran="rapport"]'); // la carte des ventes ouvre le module Ventes depuis la session 11
const texte = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   rapport :', texte.slice(0, 700));
await p.screenshot({ path: OUT + '/2-rapport-haut.png' });
const CA = ctx.caJours(), der = CA[CA.length - 1], au = der[0];
const eur = s => +String(s).replace(/[^\d,]/g, '').replace(',', '.');
const cartes = await p.$$eval('.rap-carte', cs => cs.map(c => ({ ca: c.querySelector('.rap-ca').textContent, txt: c.textContent.replace(/\s+/g, ' ') })));
ok(`dernier jour complet daté (${au}) et CA ${cartes[0].ca} = CA_JOUR ${der[1]} €`, Math.abs(eur(cartes[0].ca) - der[1]) < 0.01 && /dernier jour complet/.test(cartes[0].txt));
ok(`clients ${der[5]} et panier ${(der[1] / der[5]).toFixed(2)} €`, cartes[0].txt.includes(`${der[5]} clients`) && cartes[0].txt.includes((der[1] / der[5]).toFixed(2).replace('.', ',')));
const s7 = CA.filter(x => x[0] > R.dec(au, -7)).reduce((s, x) => s + x[1], 0), s7n1 = CA.filter(x => x[0] > R.dec(au, -371) && x[0] <= R.dec(au, -364)).reduce((s, x) => s + x[1], 0);
ok(`7 jours : ${cartes[1].ca} = CA_JOUR ${Math.round(s7)} €`, Math.abs(eur(cartes[1].ca) - Math.round(s7)) <= 1);
ok(`7 jours il y a un an : ${Math.round(s7n1)} € affiché`, cartes[1].txt.replace(/\s/g, '').includes(Math.round(s7n1).toLocaleString('fr-FR').replace(/\s/g, '')));
const n1 = CA.find(x => x[0] === R.dec(au, -364));
ok(`même jour de la semaine il y a un an (${n1 && n1[0]}) : ${n1 && n1[1]} €`, !n1 || cartes[0].txt.replace(/\s/g, '').includes(Math.round(n1[1]).toLocaleString('fr-FR').replace(/\s/g, '')));
const nAlertes = (await p.$$('.rap-alerte')).length;
ok(`${nAlertes} alerte(s) en tête, 3 au plus`, nAlertes <= 3);
for (const t of ['Ruptures probables', 'Ce qui monte', 'Ce qui baisse', 'Nouveaux produits à surveiller']) ok(`section « ${t} »`, texte.includes(t));

// recoupement des ruptures avec les lignes de tickets brutes (quantité mesure, champ 16)
const RAP = await p.evaluate(() => import('/v2/js/rapport.js').then(m => m.rapport()));
const brut = {}; // ean → jours vendus
for (const m of [R.dec(au, -40).slice(0, 6), au.slice(0, 6)].filter((x, i, a) => a.indexOf(x) === i)) {
  const f = `${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`; if (!fs.existsSync(f)) continue;
  for (const l of new TextDecoder('windows-1252').decode(fs.readFileSync(f)).split(/\r?\n/)) {
    const x = l.split(';'); if (x.length < 23) continue; const d = x[18].slice(0, 8), q = +x[15];
    if (q > 0) (brut[x[3]] = brut[x[3]] || new Set()).add(d);
  }
}
const ouverts = R.joursOuverts(CA, R.dec(au, -27), au);
let bons = 0;
for (const x of RAP.ruptures) {
  const S = brut[x.e] || new Set(), fin = ouverts.slice(-x.silence), avant = ouverts.slice(0, -x.silence);
  const vide = fin.every(d => !S.has(d)), part = avant.filter(d => S.has(d)).length / avant.length;
  if (vide && part >= 0.8 && S.has(x.depuis)) bons++; else console.log('   à revoir :', x.lib, x.silence, part);
}
ok(`${RAP.ruptures.length} rupture(s) probable(s) vérifiée(s) dans les tickets bruts (${bons})`, bons === RAP.ruptures.length);
RAP.ruptures.slice(0, 4).forEach(x => console.log(`   rupture : ${x.lib} · ${x.silence} jours · ${x.part} % · ${x.caJour} €/jour`));
ok('ruptures classées par CA par jour', RAP.ruptures.every((x, i) => i === 0 || x.caJour <= RAP.ruptures[i - 1].caJour));
ok('aucune touche générique (DIVERS, TAUX REDUIT) dans le rapport', ![...RAP.ruptures, ...RAP.hausses, ...RAP.baisses, ...RAP.nouveautes].some(x => /DIVERS|TAUX REDUIT/.test(x.lib)));
// nouveautés : première vente il y a moins de 30 jours, d'après l'index
const idx = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ cle: CLE, action: 'indexProduits' }) } }).texte).index;
ok(`${RAP.nouveautes.length} nouveauté(s), toutes vendues pour la première fois depuis le ${R.dec(au, -29)}`, RAP.nouveautes.every(x => idx[x.e] && idx[x.e][0] >= R.dec(au, -29)));
RAP.nouveautes.slice(0, 3).forEach(x => console.log(`   nouveauté : ${x.lib} · depuis le ${x.premiere} · ${x.q} vendus · ${x.parSemaine}/sem.`));
// hausses / baisses : volume minimum (6 par semaine) et écart d'au moins 3
ok(`${RAP.hausses.length} hausse(s) et ${RAP.baisses.length} baisse(s) au-dessus du bruit`, [...RAP.hausses, ...RAP.baisses].every(x => Math.max(x.q7, x.base) >= 6 && Math.abs(x.q7 - x.base) >= 3));

// tailles : texte ≥ 18 px, cibles ≥ 48 px
const petits = await p.evaluate(() => [...document.querySelectorAll('.scr__corps *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className + ':' + getComputedStyle(e).fontSize));
ok(`texte de 18 px minimum ${petits.slice(0, 3).join(' ')}`, !petits.length);
const cibles = await p.evaluate(() => [...document.querySelectorAll('[data-ecran="rapport"] button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 48).map(x => x.textContent.trim()));
ok(`cibles de 48 px minimum ${cibles.join(' ')}`, !cibles.length);

// « Ajouter à ma liste d'achat » avec « Annuler »
const liste = () => p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.liste.map(l => l.e)));
if (RAP.ruptures.length) {
  const avant = (await liste()).length;
  await p.click('[data-action="rap-ajouter"] >> nth=0'); await p.waitForTimeout(300);
  const apres = await liste(), annuler = await p.$('text=Annuler');
  const ligne = (await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.liste[m.etat.liste.length - 1])));
  ok(`« + » ajoute ${ligne.qte} × ${ligne.lib} (une semaine de ventes) avec « Annuler »`, apres.length === avant + 1 && !!annuler && ligne.qte === Math.max(1, Math.ceil(RAP.ruptures[0].parJour * 7)));
  if (annuler) { await annuler.click(); await p.waitForTimeout(300); ok('Annuler retire la ligne', (await liste()).length === avant); }
  await p.click('[data-action="rap-tout"]'); await p.waitForTimeout(300);
  const L = await liste();
  ok('« Ajouter les ruptures à ma liste d\'achat » les ajoute toutes', RAP.ruptures.every(x => L.includes(x.e)) && L.length === avant + RAP.ruptures.length);
  ok('plus de bouton « + » une fois ajoutées', !(await p.$('[data-action="rap-ajouter"]')) && !(await p.$('[data-action="rap-tout"]')));
  await pleine(p); await p.screenshot({ path: OUT + '/3-rapport-entier.png', fullPage: true });
}

// une fois par jour : la synchronisation suivante ne redemande rien
await p.evaluate(() => import('/v2/js/rapport.js').then(m => m.majRapport()));
ok('calculé une seule fois par jour (pas de nouvel appel ventesJours)', appels.filter(a => a === 'ventesJours').length === nAppels);

// hors ligne : rapport toujours lisible
await c.setOffline(true); await p.reload(); await p.waitForSelector('.tuile');
await p.click('.rap-resume'); await p.waitForSelector('[data-ecran="rapport"]'); // la carte des ventes ouvre le module Ventes depuis la session 11
ok('hors ligne : rapport toujours là', (await p.textContent('.scr__corps')).includes('Ruptures probables'));
await c.setOffline(false);
console.log('violations :', violations, '| erreurs :', errs);
await b.close();
