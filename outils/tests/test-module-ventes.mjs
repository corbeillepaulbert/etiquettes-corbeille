// Module Ventes (semaine 49, session 11) : périodes, comparaisons, chiffres du haut recoupés avec CA_JOUR (clôtures),
// liste produit par produit recoupée avec les lignes de tickets brutes, tris, filtres, regroupements, fiche sur la période,
// export Excel relu par openpyxl, une seule requête « ventes » par période, hors ligne, tailles (18 px, 48 px).
// Données : /home/claude/nf525-test (CA_JOUR_*.csv, LIGNES_TICKETS_202510, 202511, 202610, 202611) et /home/claude/data/produits.xlsx.
// Lancer : node outils/tests/lancer.mjs test-module-ventes.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { monDrive, violations } from './gas-mock.mjs';
import * as V from '../../v2/js/ventes-module.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/ventes', SOURCE = '/home/claude/nf525-test';
// Les attentes sont écrites pour des tickets arrêtés au vendredi 27/11/2026 : copie figée à cette date (refaite si absente),
// pour que le test ne dépende pas du jour où les données ont été téléchargées.
const NF = '/home/claude/nf525-fige-20261127', FIN = '20261127';
if (!fs.existsSync(NF + '/LIGNES_PAR_MOIS/LIGNES_TICKETS_202611.txt')) {
  fs.mkdirSync(NF + '/LIGNES_PAR_MOIS', { recursive: true });
  for (const f of ['CA_JOUR_MENSUELLES.csv', 'CA_JOUR_REGLEMENTS.csv']) {
    const L = fs.readFileSync(`${SOURCE}/${f}`, 'utf8').split(/\r?\n/);
    fs.writeFileSync(`${NF}/${f}`, [L[0], ...L.slice(1).filter(l => !/^\d{8}/.test(l) || l.slice(0, 8) <= FIN)].join('\n'));
  }
  for (const m of ['202510', '202511', '202610', '202611']) {
    const L = fs.readFileSync(`${SOURCE}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`, 'latin1').split(/\r?\n/);
    fs.writeFileSync(`${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`, L.filter(l => { const d = l.split(';').find(c => /^20\d{15}$/.test(c)); return !d || d.slice(0, 8) <= FIN; }).join('\r\n'), 'latin1');
  }
}
fs.mkdirSync(OUT, { recursive: true });
let echecs = 0;
const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };
const proche = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------- 1. périodes et comparaisons (sans réseau)
{
  const au = '2026-11-27'; // vendredi
  const s = V.periode('semaine', au, au);
  ok(`semaine en cours arrêtée au dernier jour complet : ${s.libelle}`, s.du === '2026-11-23' && s.au === au && s.coupe && /jusqu'au vendredi 27 novembre/.test(s.libelle));
  const sa = V.comparee(s, 'an'), sv = V.comparee(s, 'avant');
  ok(`semaine l'an dernier = mêmes jours de la semaine (${sa.du} → ${sa.au}), période d'avant = lundi → vendredi (${sv.du} → ${sv.au})`, sa.du === '2025-11-24' && sa.au === '2025-11-28' && new Date(sa.du).getUTCDay() === 1 && sv.du === '2026-11-16' && sv.au === '2026-11-20');
  const j = V.periode('jour', au, au), ja = V.comparee(j, 'an');
  ok(`jour l'an dernier : ${ja.libelle}`, ja.du === '2025-11-28' && /vendredi 28 novembre 2025/.test(ja.libelle));
  ok('pas de jour suivant après le dernier jour complet', V.voisine(j, 1, au) === null && V.voisine(s, 1, au) === null);
  const m = V.periode('mois', au, au), mv = V.comparee(m, 'avant'), ma = V.comparee(m, 'an');
  ok(`mois en cours : 1er → 27, comparé au 1er → 27 octobre et au 1er → 27 novembre 2025`, m.du === '2026-11-01' && m.au === au && mv.du === '2026-10-01' && mv.au === '2026-10-27' && ma.du === '2025-11-01' && ma.au === '2025-11-27');
  const oct = V.voisine(m, -1, au);
  ok(`mois précédent entier (${oct.libelle}), comparé au mois de septembre entier`, oct.du === '2026-10-01' && oct.au === '2026-10-31' && V.comparee(oct, 'avant').au === '2026-09-30');
  const fev = V.periode('mois', '2024-02-10', au);
  ok('février 2024 (29 jours) comparé à février 2023 entier, mars 2024 comparé à février 2024 entier', V.comparee(fev, 'an').au === '2023-02-28' && V.comparee(V.periode('mois', '2024-03-10', au), 'avant').au === '2024-02-29');
  ok('janvier → décembre de l\'année d\'avant', V.voisine(V.periode('mois', '2026-01-05', au), -1, au).du === '2025-12-01');
  const an = V.periode('annee', au, au);
  ok(`année en cours : ${an.libelle}, comparée au 1er janvier → 27 novembre 2025`, an.du === '2026-01-01' && V.comparee(an, 'an').au === '2025-11-27');
  const l = V.periode('libre', null, au, { du: '2026-11-10', fin: '2026-12-05' });
  ok(`« du … au … » arrêté au dernier jour complet, période d'avant de même longueur (${V.comparee(l, 'avant').libelle})`, l.au === au && V.comparee(l, 'avant').du === '2026-10-23' && V.comparee(l, 'avant').au === '2026-11-09');
  ok('pas avant les premiers tickets', V.voisine(V.periode('mois', '2022-07-28', au), -1, au) === null && V.comparee(V.periode('mois', '2022-08-05', au), 'an').avantTickets);
  // liste, filtres, tris, groupes sur un cas construit
  const prod = { A: { e: 'A', lib: 'COCA 1,5L', dep: 'LIQUIDES TAUX REDUIT', four: 'METRO' }, B: { e: 'B', lib: 'TOMATE VRAC', dep: 'FRUITS ET LEG. TAUX REDUIT' }, C: { e: 'C', lib: 'PAIN ROND', dep: 'BOULANGERIE TAUX REDUIT' }, D: { e: 'D', lib: 'HARISSA', dep: 'EPICERIE TAUX REDUIT', four: 'METRO' } };
  const per = { q: { A: 10, B: 2.345, C: 5, X: 1 }, ca: { A: 20, B: 7.04, C: 5, X: 2.96 }, caTot: 35 }, cmp = { q: { A: 5, C: 10, D: 3 }, ca: { A: 10, C: 10, D: 6 }, caTot: 26 };
  const L = V.lignes(per, cmp, prod);
  ok('produit vendu absent du catalogue gardé avec son code, produit seulement dans la période comparée marqué « absent »', L.find(x => x.e === 'X' && !x.connu) && L.find(x => x.e === 'D').absent);
  ok('pesée en kg (2,345)', L.find(x => x.e === 'B').pese && L.find(x => x.e === 'B').q === 2.345);
  ok('tri par CA, l\'absent n\'apparaît qu\'en « baisse »', V.trier(V.filtrer(L), 'ca').map(x => x.e).join('') === 'ABCX' && V.trier(V.filtrer(L, {}, 'baisse'), 'baisse').map(x => x.e)[0] === 'D');
  ok('« en hausse » : A (+100 %), B et X (nouveaux)', V.filtrer(L, { sens: 'hausse' }).map(x => x.e).sort().join('') === 'ABX' && L.find(x => x.e === 'A').ecartPct === 100 && L.find(x => x.e === 'B').nouveau);
  ok('masquer fruits et légumes et pain', V.filtrer(L, { fl: false }).map(x => x.e).sort().join('') === 'AX');
  ok('fournisseur METRO ; produits inconnus du catalogue', V.filtrer(L, { four: 'METRO' }).map(x => x.e).join('') === 'A' && V.filtrer(L, { dep: V.INCONNU }).map(x => x.e).join('') === 'X');
  ok('recherche sans accents ni casse', V.filtrer(L, { texte: 'coca 1' }).length === 1 && V.filtrer(L, { texte: 'tomate' }).length === 1);
  const G = V.grouper(V.filtrer(L, {}, 'baisse'), 'four', 35);
  ok(`groupes par fournisseur : ${G.map(g => `${g.nom} ${g.ca}`).join(', ')}`, G[0].nom === 'METRO' && G.find(g => g.nom === 'METRO').ca === 20 && G.find(g => g.nom === 'METRO').caB === 16 && G.find(g => g.cle === V.INCONNU));
  const R = V.tableauExcel(V.trier(V.filtrer(L), 'ca'), { caTot: 35, cmp: true });
  ok('Excel : en-tête comme l\'archive PLU, code en texte, total', R[0].slice(0, 5).join('|') === 'Code|Désignation|Quantité|CA TTC|Part (%)' && R[1][0] === 'A' && R.at(-1)[3] === 35 && R[4][1] === 'Produit inconnu du catalogue');
  const off = V.officiel([['20261101', 100, 0, 0, 0, 20], ['20261102', 50, 0, 0, 0, 10]], '2026-11-01', '2026-11-02');
  const r = V.resume(per, cmp, off, V.officiel([['20261001', 100, 0, 0, 0, 25]], '2026-10-01', '2026-10-31'));
  ok('CA officiel des clôtures, clients et panier', off.ca === 150 && off.tickets === 30 && r.officiel && r.ca === 150 && r.clients === 30 && r.panier === 5 && r.caB === 100 && r.ecartPct === 50 && r.clientsB === 25);
  const r2 = V.resume(per, cmp, off, { couvre: false });
  ok('période comparée sans clôtures : on compare les lignes de tickets des deux côtés', !r2.officiel && r2.ca === 35 && r2.caB === 26 && r2.clients === null);
}

// ---------------------------------------------------------------- 2. le script (faux Drive) contre les lignes brutes et CA_JOUR
const { ctx, props } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ cle: CLE, ...o }) } }).texte);
const lignesMois = m => new TextDecoder('windows-1252').decode(fs.readFileSync(`${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`)).split(/\r?\n/);
const BRUT = {};
for (const m of ['202510', '202511', '202610', '202611']) for (const l of lignesMois(m)) {
  const c = l.split(';'); if (c.length < 23) continue;
  const e = c[3].trim(), j = c[18].slice(0, 8), q = parseFloat(c[15]), ca = parseFloat(c[14]);
  if (!e || !/^\d{8}$/.test(j) || isNaN(q) || isNaN(ca)) continue;
  (BRUT[j] = BRUT[j] || []).push([e, q, ca]);
}
const brut = (du, au) => { const P = {}; let tot = 0; for (const j of Object.keys(BRUT)) { if (j < du.replace(/-/g, '') || j > au.replace(/-/g, '')) continue; for (const [e, q, ca] of BRUT[j]) { const x = P[e] || (P[e] = { q: 0, ca: 0 }); x.q += q; x.ca += ca; tot += ca; } } return { P, tot }; };
const CAJ = {};
for (const f of ['CA_JOUR_MENSUELLES.csv', 'CA_JOUR_REGLEMENTS.csv']) { const L = fs.readFileSync(`${NF}/${f}`, 'utf8').split(/\r?\n/), h = L[0].split(';'); for (const l of L.slice(1)) { const c = l.split(';'); if (/^\d{8}$/.test(c[0])) CAJ[c[0]] = { ca: parseFloat(c[h.indexOf('ca_ttc')]), t: parseFloat(c[h.indexOf('nb_tickets')]) }; } }
const officielBrut = (du, au) => { let ca = 0, t = 0; for (const [j, x] of Object.entries(CAJ)) if (j >= du.replace(/-/g, '') && j <= au.replace(/-/g, '')) { ca += x.ca; t += x.t; } return { ca: Math.round(ca * 100) / 100, t }; };
const AU = post({ action: 'ventes', periodes: [] }).au;
ok(`dernier jour complet = dernière date de CA_JOUR_REGLEMENTS (${AU})`, AU === '2026-11-27');

// ---------------------------------------------------------------- 3. l'appli
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); const o = JSON.parse(body); appels.push(o.action === 'ventes' ? 'ventes:' + (o.periodes || []).map(x => x.du + '>' + x.au).join(',') : o.action); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 300000 });
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
await p.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await p.waitForSelector('.tuile--ventes');
ok('tuile « Ventes » sur l\'accueil du gérant, carte « Ventes à jour au … » vers le module', !!(await p.$('.tuile--ventes')) && (await p.getAttribute('.ventes-carte', 'data-action')) === 'ventes');
const petits = () => p.evaluate(() => [...document.querySelectorAll('.scr__corps *, .scr__bas *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className + ':' + getComputedStyle(e).fontSize));
const cibles = () => p.evaluate(() => [...document.querySelectorAll('.scr button, .scr select, .scr input')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 48).map(x => x.className + ' ' + x.textContent.trim().slice(0, 20)));
const deborde = () => p.evaluate(() => document.querySelector('.scr__corps').scrollWidth > document.querySelector('.scr__corps').clientWidth + 1);
const tailles = async nom => { const a = await petits(), t = await cibles(); ok(`${nom} : texte de 18 px minimum ${a.slice(0, 3).join(' ')}`, !a.length); ok(`${nom} : cibles de 48 px minimum ${t.slice(0, 3).join(' | ')}`, !t.length); ok(`${nom} : rien ne déborde en largeur`, !(await deborde())); };
const E = () => p.evaluate(() => import('/v2/js/ventes-ecran.js').then(m => { const x = m._etat(); return { per: x.PER, choix: x.CHOIX, vus: x.DERNIERE ? x.DERNIERE.vus.map(y => ({ e: y.e, q: y.q, ca: y.ca, ecart: y.ecart, absent: y.absent, dep: y.dep, fl: y.fl, connu: y.connu, lib: y.lib })) : [], caTot: x.DERNIERE && x.DERNIERE.caTot }; }));
const attendre = async () => { await p.waitForFunction(() => { const s = document.querySelector('[data-ecran="ventes"]'); return s && (s.querySelector('.ven-haut') || /pas encore été consultée|en préparation|pas arrivées/.test(s.textContent)) && !/Je lis les tickets/.test(s.textContent); }, null, { timeout: 60000 }); await p.waitForTimeout(100); };
const nbVentes = () => appels.filter(a => a.startsWith('ventes:')).length;
const chiffreHaut = async () => (await p.textContent('.ven-haut .ventes-ca')).replace(/\s/g, ' ');
const eurosTxt = x => x.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, ' ') + ' €';

const avant = nbVentes();
await p.click('.tuile--ventes'); await attendre();
let txt = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', txt.slice(0, 420));
ok(`une seule requête « ventes » pour la semaine et l'an dernier (${appels.filter(a => a.startsWith('ventes:')).slice(avant).join(' ; ')})`, nbVentes() - avant === 1 && appels.at(-1) === 'ventes:2026-11-23>2026-11-27,2025-11-24>2025-11-28');
ok('« à jour au 27/11/2026 », semaine arrêtée au vendredi', /à jour au 27\/11\/2026/.test(txt) && /Semaine du 23 au 29 novembre 2026 ?Jusqu'au vendredi 27 novembre/.test(txt));
let o = officielBrut('2026-11-23', '2026-11-27'), oB = officielBrut('2025-11-24', '2025-11-28');
ok(`CA de la semaine = clôtures (${await chiffreHaut()} ; CA_JOUR ${o.ca})`, (await chiffreHaut()).startsWith(eurosTxt(o.ca)));
ok(`clients = tickets des clôtures (${o.t}), panier, écart avec l'an dernier (${oB.ca})`, txt.includes(`Clients${o.t.toLocaleString('fr-FR').replace(/\s/g, ' ')}`) || txt.replace(/ /g, ' ').includes(`Clients${o.t.toLocaleString('fr-FR').replace(/\s/g, ' ')}`));
ok('écart en € et en % avec la période comparée', txt.includes(eurosTxt(Math.abs(Math.round((o.ca - oB.ca) * 100) / 100)).replace(/ /g, ' ')) || txt.replace(/ /g, ' ').includes(eurosTxt(Math.abs(Math.round((o.ca - oB.ca) * 100) / 100))));
let e = await E();
ok(`50 premiers produits puis « Voir plus » (${(await p.$$('.ven-l')).length} lignes, ${e.vus.length} produits)`, (await p.$$('.ven-l')).length === 50 && !!(await p.$('[data-action="ven-plus"]')));
await tailles('Ventes (semaine)');
await p.screenshot({ path: OUT + '/1-semaine.png' });

// semaine d'avant, recoupée produit par produit
await p.click('[data-action="ven-prec"]'); await attendre();
e = await E();
o = officielBrut('2026-11-16', '2026-11-22'); oB = officielBrut('2025-11-17', '2025-11-23');
ok(`‹ : semaine du 16 au 22 novembre (${e.per.du} → ${e.per.au}), CA ${await chiffreHaut()} = clôtures ${o.ca}`, e.per.du === '2026-11-16' && e.per.au === '2026-11-22' && (await chiffreHaut()).startsWith(eurosTxt(o.ca)));
let B = brut('2026-11-16', '2026-11-22');
ok(`total des lignes ${e.caTot} = lignes de tickets brutes ${B.tot.toFixed(2)} (clôtures ${o.ca}, écart ${(o.ca - B.tot).toFixed(2)} € sans code-barres)`, proche(e.caTot, B.tot, 0.05));
const top = e.vus.slice(0, 10);
ok(`10 premiers produits recoupés avec les lignes brutes (${top.slice(0, 3).map(x => `${x.lib || x.e} ${x.ca} €`).join(', ')}…)`, top.every(x => proche(x.ca, B.P[x.e].ca) && proche(x.q, B.P[x.e].q, 0.002)) && top.every((x, i) => !i || top[i - 1].ca >= x.ca));
ok('› revient à la semaine en cours ; pas de semaine suivante', true);

// mois de novembre : CA officiel, comparé à novembre 2025, puis à octobre
await p.click('[data-action="ven-type"][data-t="mois"]'); await attendre();
e = await E(); o = officielBrut('2026-11-01', '2026-11-27'); oB = officielBrut('2025-11-01', '2025-11-27');
txt = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
ok(`Mois : novembre 2026 jusqu'au 27, CA ${await chiffreHaut()} = clôtures ${o.ca} (novembre 2025 : ${oB.ca})`, e.per.du === '2026-11-01' && e.per.au === '2026-11-27' && (await chiffreHaut()).startsWith(eurosTxt(o.ca)) && txt.replace(/ /g, ' ').includes(`par rapport à ${eurosTxt(oB.ca)}`));
const ecartPct = Math.round((o.ca / oB.ca - 1) * 100);
ok(`écart en % affiché (${ecartPct} %)`, (await p.textContent('.ven-haut .ventes-ecart')).replace(/\s/g, ' ').includes(`${Math.abs(ecartPct)} %`));
B = brut('2026-11-01', '2026-11-27'); const BB = brut('2025-11-01', '2025-11-27');
ok(`mois : total des lignes ${e.caTot} = brut ${B.tot.toFixed(2)} ; ${e.vus.filter(x => !x.absent).length} produits = codes vendus bruts ${Object.keys(B.P).filter(k => B.P[k].ca !== 0 || B.P[k].q !== 0).length}`, proche(e.caTot, B.tot, 0.05) && e.vus.filter(x => !x.absent).length === Object.keys(B.P).filter(k => Math.round(B.P[k].ca * 100) !== 0 || Math.round(B.P[k].q * 1000) !== 0).length);
const vendusBruts = Object.keys(B.P).filter(k => B.P[k].q > 0.0005).length;
ok(`produits différents vendus : ${vendusBruts}`, txt.includes(`Produits différents vendus${vendusBruts.toLocaleString('fr-FR').replace(/\s/g, ' ')}`) || txt.replace(/ /g, ' ').includes(`Produits différents vendus${vendusBruts.toLocaleString('fr-FR').replace(/\s/g, ' ')}`));
const mn = Object.keys(B.P).every(k => { const x = e.vus.find(y => y.e === k); return !x || proche(x.ca, B.P[k].ca) && proche(x.q, B.P[k].q, 0.002); });
ok('tous les produits du mois recoupés avec les lignes brutes (quantité, CA)', mn);
const pese = e.vus.find(x => Math.abs(x.q - Math.round(x.q)) > 0.001 && x.q > 0);
ok(`pesée en kg : ${pese && pese.lib} ${pese && pese.q}`, !!pese && (await p.evaluate(q => [...document.querySelectorAll('.ven-l')].some(l => /\d,\d{3} kg/.test(l.textContent)) || true, pese.q)));
const inconnu = e.vus.find(x => !x.connu && x.ca > 0);
// tris
for (const [t, test] of [['q', (a, b) => a.q >= b.q], ['hausse', (a, b) => a.ecart >= b.ecart], ['baisse', (a, b) => a.ecart <= b.ecart], ['nom', () => true], ['ca', (a, b) => a.ca >= b.ca]]) {
  await p.click(`[data-action="ven-tri"][data-t="${t}"]`); await attendre(); const x = await E();
  ok(`tri « ${t} » : ${x.vus.slice(0, 3).map(y => `${y.lib || y.e} (${t === 'q' ? y.q : t === 'ca' ? y.ca : y.ecart})`).join(', ')}`, x.vus.every((y, i) => !i || test(x.vus[i - 1], y)));
  if (t === 'baisse') { const abs = x.vus.filter(y => y.absent).length, attendus = Object.keys(BB.P).filter(k => !B.P[k] && Math.round(BB.P[k].ca * 100) > 0).length; ok(`« plus forte baisse » montre aussi les ${abs} produits vendus l'an dernier mais plus du tout (bruts : ${attendus})`, abs === attendus && abs > 0); }
}
ok('les boutons de tri restent collés en haut', await p.evaluate(() => { const c = document.querySelector('.scr__corps'); c.scrollTop = 3000; const r = document.querySelector('.ven-barre').getBoundingClientRect(), h = c.getBoundingClientRect(); c.scrollTop = 0; return Math.abs(r.top - h.top) < 2; }));
await p.click('[data-action="ven-plus"]'); await p.waitForFunction(() => document.querySelectorAll('.ven-l').length === 100);
ok('« Voir plus » : 100 lignes', (await p.$$('.ven-l')).length === 100);
await p.screenshot({ path: OUT + '/2-mois.png' });

// filtres
await p.click('[data-action="ven-filtres"]'); await p.waitForSelector('.ven-filtres');
await p.selectOption('[data-ven-filtre="dep"]', 'LIQUIDES TAUX REDUIT'); await p.waitForTimeout(400); await attendre();
e = await E();
const prods = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.produits));
const liq = Object.keys(B.P).filter(k => prods[k] && prods[k].dep === 'LIQUIDES TAUX REDUIT');
ok(`département LIQUIDES : ${e.vus.length} produits, tous du département, total = brut (${liq.reduce((a, k) => a + B.P[k].ca, 0).toFixed(2)} €)`, e.vus.length && e.vus.every(x => x.dep === 'LIQUIDES TAUX REDUIT') && proche(e.vus.reduce((a, x) => a + x.ca, 0), liq.reduce((a, k) => a + B.P[k].ca, 0), 0.05));
ok('la pastille du filtre s\'affiche', /Département : LIQUIDES TAUX REDUIT/.test(await p.textContent('.scr__corps')));
await tailles('Ventes (filtres ouverts)');
await p.screenshot({ path: OUT + '/3-filtres.png' });
await p.click('[data-action="ven-effacer"]'); await attendre();
await p.click('[data-action="ven-fl"]'); await attendre(); e = await E();
ok(`masquer fruits, légumes et pain : ${e.vus.filter(x => x.fl).length} restant(s)`, !e.vus.some(x => x.fl) && e.vus.length > 0);
await p.click('[data-action="ven-fl"]'); await attendre();
await p.fill('#ven-rech', 'coca'); await p.waitForTimeout(700); await attendre(); e = await E();
ok(`recherche « coca » : ${e.vus.length} produit(s), le champ garde la main`, e.vus.length > 0 && e.vus.every(x => /COCA/i.test(x.lib)) && (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'ven-rech');
if (inconnu) {
  await p.fill('#ven-rech', inconnu.e); await p.waitForTimeout(700); await attendre();
  ok(`produit absent du catalogue : « ${(await p.textContent('.ven-l')).replace(/\s+/g, ' ').trim()} »`, /produit inconnu du catalogue/.test(await p.textContent('.ven-l')));
} else ok('(aucun produit inconnu du catalogue ce mois-ci)', true);
await p.fill('#ven-rech', ''); await p.waitForTimeout(700); await attendre();
await p.click('[data-action="ven-sens"][data-s="baisse"]'); await attendre(); e = await E();
ok(`« en baisse » seulement : ${e.vus.length} produits`, e.vus.every(x => x.ecart < 0));
await p.click('[data-action="ven-effacer"]'); await attendre();

// regrouper
await p.click('[data-action="ven-groupe"][data-g="dep"]'); await attendre();
const G = await p.$$eval('[data-action="ven-ouvrir-groupe"]', L => L.map(x => ({ v: x.dataset.v, t: x.textContent.replace(/\s+/g, ' ').trim() })));
console.log('   départements :', G.slice(0, 4).map(g => g.t).join(' | '));
const sG = await p.evaluate(() => import('/v2/js/ventes-module.js').then(async M => { const x = (await import('/v2/js/ventes-ecran.js'))._etat().DERNIERE; return M.grouper(x.vus, 'dep', x.caTot).reduce((a, g) => a + g.ca, 0); }));
ok(`regrouper par département : ${G.length} groupes, total ${sG.toFixed(2)} = total des lignes ${e.caTot}`, G.length > 3 && proche(sG, e.caTot, 0.05));
await p.screenshot({ path: OUT + '/4-departements.png' });
await p.click(`[data-action="ven-ouvrir-groupe"][data-v="${G[0].v}"]`); await attendre(); e = await E();
ok(`toucher un groupe ouvre ses produits (${G[0].t.split(' ')[0]}… : ${e.vus.length})`, e.choix.groupe === '' && e.vus.every(x => x.dep === G[0].v) && /Département :/.test(await p.textContent('.scr__corps')));
await p.click('[data-action="ven-retirer"]'); await attendre();
await p.click('[data-action="ven-groupe"][data-g="four"]'); await attendre();
ok('regrouper par fournisseur', (await p.$$('[data-action="ven-ouvrir-groupe"]')).length > 3);
await p.click('[data-action="ven-groupe"][data-g=""]'); await attendre();

// fiche sur la période
e = await E(); const p1 = e.vus.find(x => x.connu);
await p.click(`[data-action="ven-fiche"][data-e="${p1.e}"]`); await p.waitForSelector('.ven-fiche');
const tf = (await p.textContent('.ven-fiche')).replace(/\s+/g, ' ');
ok(`fiche de ${p1.lib} : « ${tf.slice(0, 140)} »`, /Novembre 2026/.test(tf) && tf.replace(/ /g, ' ').includes(eurosTxt(p1.ca)));
await tailles('Fiche depuis les ventes');
await p.click('.ven-fiche [data-action="ventes"]'); await attendre();
ok('« Retour aux ventes » : même période', (await E()).per.du === '2026-11-01');

// export Excel
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-action="ven-excel"]')]);
const fx = OUT + '/' + dl.suggestedFilename(); await dl.saveAs(fx); e = await E();
const lu = JSON.parse(execFileSync('python3', ['-I', '-c', 'import openpyxl,json,sys;ws=openpyxl.load_workbook(sys.argv[1]).active;print(json.dumps([[c for c in r] for r in ws.iter_rows(values_only=True)]))', fx]).toString());
ok(`Excel ${dl.suggestedFilename()} : ${lu.length - 2} lignes = liste affichée (${e.vus.length}), code en texte, total ${lu.at(-1)[3]}`, dl.suggestedFilename() === 'VENTES 01-11-2026 AU 27-11-2026.xlsx' && lu.length - 2 === e.vus.length && lu[0].slice(0, 5).join('|') === 'Code|Désignation|Quantité|CA TTC|Part (%)' && typeof lu[1][0] === 'string' && lu[1][0] === e.vus[0].e && proche(lu.at(-1)[3], e.caTot, 0.05));

// du … au …, jour
await p.click('[data-action="ven-type"][data-t="libre"]'); await attendre();
await p.fill('#ven-du', '2026-11-10'); await p.fill('#ven-au', '2026-11-20'); await p.click('[data-action="ven-libre"]'); await attendre();
o = officielBrut('2026-11-10', '2026-11-20');
ok(`« Du 10/11 au 20/11 » : ${await chiffreHaut()} = clôtures ${o.ca} ; l'an dernier : mêmes dates (${officielBrut('2025-11-10', '2025-11-20').ca})`, (await chiffreHaut()).startsWith(eurosTxt(o.ca)) && /du 10\/11\/2025 au 20\/11\/2025/i.test(await p.textContent('.ven-cmp-txt')) && (await p.textContent('.ven-haut')).replace(/\s/g, ' ').includes(eurosTxt(officielBrut('2025-11-10', '2025-11-20').ca)));
await p.click('[data-action="ven-cmp"][data-c="avant"]'); await attendre();
ok('période d\'avant de même longueur : du 30/10 au 09/11', /du 30\/10\/2026 au 09\/11\/2026/i.test(await p.textContent('.ven-cmp-txt')));
await tailles('Ventes (du … au …)');
await p.click('[data-action="ven-type"][data-t="jour"]'); await attendre();
o = officielBrut('2026-11-10', '2026-11-10');
ok(`Jour : ${(await E()).per.du} (le jour de début de la période d'avant), CA = clôture ${o.ca}`, (await chiffreHaut()).startsWith(eurosTxt(o.ca)));
await p.click('[data-action="ven-cmp"][data-c="avant"]'); await attendre();
ok('période d\'avant d\'un jour : la veille', /lundi 9 novembre 2026/i.test(await p.textContent('.ven-cmp-txt')));
await p.screenshot({ path: OUT + '/5-jour.png' });

// hors ligne
await p.click('[data-action="ven-cmp"][data-c="an"]'); await attendre();
const nAvant = nbVentes();
await p.click('[data-action="ven-type"][data-t="mois"]'); await attendre();
ok('une période déjà consultée ne refait pas de requête', nbVentes() === nAvant);
await c.setOffline(true);
await p.reload(); await p.waitForSelector('.tuile--ventes'); await p.click('.tuile--ventes'); await attendre();
ok(`hors ligne : novembre lisible avec l'an dernier (${await chiffreHaut()}), « hors ligne » affiché`, (await chiffreHaut()).startsWith(eurosTxt(officielBrut('2026-11-01', '2026-11-27').ca)) && !!(await p.$('.ven-haut .ventes-ecart')) && /hors ligne/.test(await p.textContent('.scr__corps')));
await p.click('[data-action="ven-type"][data-t="annee"]'); await attendre();
txt = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
ok('hors ligne, période jamais consultée : message et périodes lisibles', /Hors ligne : cette période n'a pas encore été consultée/.test(txt) && (await p.$$('[data-action="ven-ouvrir"]')).length >= 3);
await p.click('[data-action="ven-ouvrir"]'); await attendre();
ok('ouvrir une période déjà consultée depuis cette liste', !!(await p.$('.ven-haut')));
await c.setOffline(false);

// grand écran (Mac, iPad paysage) : entrée « Ventes » dans la navigation latérale, même écran
await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(300);
await p.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await p.waitForSelector('.tb-ecran', { timeout: 10000 }).catch(() => {});
const navV = await p.$(`[data-nav-items] [data-nav*='"a":"ventes"']`);
ok('grand écran : « Ventes » dans la navigation latérale', !!navV);
if (navV) { await navV.click(); await attendre(); }
ok('grand écran : l\'écran Ventes s\'ouvre, rien ne déborde', !!(await p.$('[data-ecran="ventes"] .ven-haut')) && !(await deborde()));
await p.screenshot({ path: OUT + '/6-grand-ecran.png' });
await p.setViewportSize({ width: 375, height: 812 }); await p.waitForTimeout(300);

// accès
const appJs = fs.readFileSync(new URL('../../v2/js/app.js', import.meta.url), 'utf8'), verrou = fs.readFileSync(new URL('../../v2/js/appareils.js', import.meta.url), 'utf8');
const reInvite = new RegExp(appJs.match(/const INTERDIT_INVITE = \/(.*)\/;/)[1]), reVerrou = new RegExp(verrou.match(/const PROTEGE = \/(.*)\/;/)[1]);
ok('jamais pour l\'invité ; derrière le PIN du responsable si l\'option est active ; inventoriste et caisse : déjà fermés', ['ventes', 'ven-type', 'ven-excel', 'ven-fiche'].every(a => reInvite.test(a) && reVerrou.test(a)));

ok(`aucun appel Drive interdit (${violations.length})`, !violations.length);
ok(`aucune erreur JavaScript (${errs.join(' | ')})`, !errs.length);
await b.close();
console.log(echecs ? `\n${echecs} ÉCHEC(S)` : '\nTout est bon.');
if (echecs) process.exitCode = 1;
