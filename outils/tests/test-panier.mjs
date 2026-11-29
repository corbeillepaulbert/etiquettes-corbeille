// Semaine 49, partie 7 : panier et produits achetés ensemble.
// 1. Cas construits (sans navigateur) : jours après le dernier jour complet écartés, mois en cours, comparaison 12/12 et 3/3,
//    phrase « plus de clients ou des clients qui achètent plus » dans tous les cas, évidences mises de côté (pain, sacs, divers,
//    produits trop courants), sens de la paire, seuils, idées, « Souvent acheté avec ».
// 2. Script version 11 sur les tickets réels : taille des paniers recomptée dans les lignes brutes, CA par taille, mois « #9 »
//    gardés lisibles et refaits seulement par le déclencheur, paires sur 6 mois au plus.
// 3. L'appli : écran Clients et panier recoupé avec les lignes de tickets brutes, Produits achetés ensemble (rayon, tri, voir plus,
//    paires recoupées avec les tickets bruts), « Souvent acheté avec » sur la fiche, accès depuis Magasin et Mon objectif, hors ligne.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { monDrive, violations } from './gas-mock.mjs';
import * as P from '../../v2/js/panier-calcul.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/panier', NF = '/home/claude/nf525-test';
fs.mkdirSync(OUT, { recursive: true });
let echecs = 0;
const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };

// ---------- 1. cas construits ----------
{
  const pj = (m, n, t, ca, art) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${m}${String(i + 1).padStart(2, '0')}`, [t, ca, art]]));
  const st = {};
  // 24 mois : l'an 1 à 100 tickets × 5 €, l'an 2 à 110 tickets × 5 € (plus de clients) ; mois en cours partiel
  for (let i = 0; i < 25; i++) { const m = P.moisAvant('202611', 24 - i), an2 = i >= 12; st[m] = { parJour: pj(m, 28, an2 ? 110 : 100, an2 ? 550 : 500, an2 ? 220 : 200), tailles: [50, 30, 15, 4, 1], taillesCa: [100, 120, 180, 80, 20] }; }
  st['202611'].parJour['20261128'] = [999, 9999, 999]; // après le dernier jour complet : ignoré
  const L = P.moisPanier(st, '20261127');
  const nov = L.at(-1);
  ok(`mois en cours : partiel, sans les jours après le 27/11 (${nov.tickets} tickets sur ${nov.jours} jours)`, nov.partiel && nov.tickets === 27 * 110 && nov.jours === 27 && nov.petits == null);
  ok(`petits paniers 80 % ; articles par ticket 2 (${L[0].petits} %, ${L[0].articles})`, L[0].petits === 80 && L[0].articles === 2);
  const c = P.comparaison(L), x = P.explication(c);
  ok(`12 mois contre 12 : ${c.duA} → ${c.auA}, clients +10 %, panier 0`, c.type === '12' && c.duA === '202511' && c.auA === '202610' && Math.round(x.eT) === 10 && x.eP === 0);
  console.log('   «', x.phrase, '»'); console.log('   «', x.utile, '»');
  ok('phrase : surtout plus de clients', x.moteur === 'clients' && /surtout parce que tu as plus de clients \(\+10 %\)/.test(x.phrase) && /faire venir du monde/.test(x.utile));
  // panier qui tire : mêmes clients, panier +8 %
  const A = { tickets: 1000, ca: 5400, panier: 5.4 }, B = { tickets: 1000, ca: 5000, panier: 5 };
  const y = P.explication({ type: '12', a: A, b: B });
  ok(`panier : « ${y.phrase} »`, y.moteur === 'panier' && /chaque client achète plus/.test(y.phrase));
  const z = P.explication({ type: '12', a: { tickets: 1010, ca: 4646, panier: 4.6 }, b: { tickets: 1000, ca: 5000, panier: 5 } });
  ok(`sens contraires : « ${z.phrase} »`, z.moteur === 'panier' && /baisse/.test(z.phrase) && /à cause du panier \(−8 %\)/.test(z.phrase) && /autre sens \(\+1 %\)/.test(z.phrase) && /achète moins/.test(z.utile));
  const s = P.explication({ type: '3', a: { tickets: 1000, ca: 5050, panier: 5.05 }, b: B });
  ok(`stable : « ${s.phrase} »`, s.moteur === 'stable' && /stable sur les 3 derniers mois/.test(s.phrase));
  const d = P.explication({ type: '12', a: { tickets: 1100, ca: 6050, panier: 5.5 }, b: B });
  ok(`les deux : « ${d.phrase} »`, d.moteur === 'les deux' && /autant par plus de clients/.test(d.phrase));
  ok('moins de 15 mois : pas de comparaison', P.comparaison(L.slice(-14)) === null);
  ok('15 à 23 mois : 3 derniers mois contre les mêmes l\'an dernier', P.comparaison(L.slice(-16)).type === '3');
}
{
  const prod = {
    A: { e: 'A', lib: 'HARISSA', dep: 'EPICERIE TAUX REDUIT' }, B: { e: 'B', lib: 'OEUFS', dep: 'EPICERIE TAUX REDUIT' },
    T: { e: 'T', lib: 'TOMATE', dep: 'FRUITS ET LEG. TAUX REDUIT' }, PI: { e: 'PI', lib: 'PIMENT', dep: 'FRUITS ET LEG. TAUX REDUIT' },
    PA: { e: 'PA', lib: 'PAIN ROND', dep: 'BOULANGERIE TAUX REDUIT' }, S: { e: 'S', lib: 'SAC', dep: 'EPICERIE TAUX NORMAL' },
    S5: { e: 'S5', lib: 'SAC 5KG OIGNON', dep: 'FRUITS ET LEG. TAUX REDUIT' }, D: { e: 'D', lib: 'EPICERIE TAUX REDUIT', dep: 'EPICERIE TAUX REDUIT' },
    C: { e: 'C', lib: 'COCA', dep: 'LIQUIDES TAUX REDUIT' }, R: { e: 'R', lib: 'RARE', dep: 'EPICERIE TAUX REDUIT' }, Q: { e: 'Q', lib: 'AUTRE', dep: 'EPICERIE TAUX REDUIT' }
  };
  const categorie = o => (/BOULANG|FRUIT|LEG/.test(o.dep) ? null : /LIQ/.test(o.dep) ? { nom: 'Boissons' } : { nom: 'Épicerie' });
  const st = { '202610': { tickets: 1000, eanTickets: { A: 20, B: 25, T: 60, PI: 30, PA: 400, S: 60, S5: 12, D: 80, C: 150, R: 8, Q: 100 },
    paires: [['A', 'B', 8], ['PI', 'T', 15], ['A', 'PA', 15], ['B', 'S', 7], ['D', 'T', 9], ['C', 'T', 9], ['S5', 'T', 6], ['A', 'R', 4], ['Q', 'T', 6]] } };
  const E = P.ensemble(st, prod, { categorie });
  const cles = E.paires.map(p => `${p.a}>${p.b}`);
  console.log('   paires gardées :', cles.join(' '), '| mises de côté :', JSON.stringify(E.ecartes));
  ok('pain, sacs de caisse, touches « divers » et produit dans plus d\'un ticket sur 10 mis de côté', !cles.some(k => /PA|(^|>)S($|>)|D|C/.test(k.replace('S5', 'x'))) && E.ecartes.pain[0] === 'PA' && E.ecartes.sac[0] === 'S' && E.ecartes.divers[0] === 'D' && E.ecartes.courant[0] === 'C');
  ok('un sac de 5 kg d\'oignons est un vrai produit', cles.includes('S5>T'));
  ok('moins de 6 tickets ensemble : écarté (A + R)', !cles.some(k => k.includes('R')));
  ok('pas deux fois plus souvent que d\'habitude : écarté (Q + T : 6 tickets, la tomate est dans 6 % des tickets et Q dans 10 %)', !cles.includes('Q>T'));
  const pt = E.paires.find(p => p.a === 'PI');
  ok(`sens : quand on achète le piment, la tomate est là ${P.sur(pt.pAB)} (d'habitude ${P.sur(pt.base)}, ${pt.lift} fois plus)`, pt.b === 'T' && P.sur(pt.pAB) === '5 fois sur 10' && P.sur(pt.base) === '6 fois sur 100' && pt.lift === 8.3);
  ok('tri « fréquents » puis « étonnants »', E.paires[0].a === 'PI' && P.trier(E.paires, 'surprise')[0].lift >= P.trier(E.paires, 'surprise').at(-1).lift);
  ok('filtre par rayon : Épicerie', P.duRayon(E.paires, 'Épicerie').every(p => p.rayonA === 'Épicerie' || p.rayonB === 'Épicerie') && P.duRayon(E.paires, 'Épicerie').length === 1);
  const nom = e => prod[e].lib;
  const iAB = P.idee(E.paires.find(p => p.a === 'A'), nom), iPT = P.idee(pt, nom), iS5 = P.idee(E.paires.find(p => p.a === 'S5'), nom);
  console.log('   idées :', iAB, '|', iPT, '|', iS5);
  ok('idée : lot quand chacun appelle l\'autre (sans prix inventé)', /lot HARISSA \+ OEUFS/.test(iAB) && /prix à choisir dans StorePOS/.test(iAB) && !/\d+[,.]\d+ ?€/.test(iAB));
  ok('idée : même rayon → côte à côte', /Range TOMATE juste à côté de PIMENT/.test(iPT));
  ok('idée : produit A et produit C → mise en avant', /en avant/.test(P.idee(pt, nom, e => (e === 'PI' ? 'A' : 'C'))));
  const sa = P.souventAvec(E, 'T');
  ok(`souvent acheté avec la tomate : ${sa.map(x => `${x.e} ${P.sur(x.p)}`).join(', ')}`, sa[0].e === 'PI' && sa.length <= 3 && sa[0].p === 0.25);
  ok('pas de paires : liste vide', P.ensemble({ '202610': { tickets: 10 } }, prod).paires.length === 0);
}

// ---------- 2. script version 11 ----------
const { ctx, props } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ cle: CLE, ...o }) } }).texte);
ok(`ping : version ${post({ action: 'ping' }).version}`, post({ action: 'ping' }).version === 11);
const lignes = m => new TextDecoder('windows-1252').decode(fs.readFileSync(`${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`)).split(/\r?\n/);
function brut(m) {
  const T = {};
  for (const l of lignes(m)) {
    const c = l.split(';'); if (c.length < 23) continue;
    const e = c[3].trim(), j = c[18].slice(0, 8), q = parseFloat(c[15]), v = parseFloat(c[14]);
    if (!e || !/^\d{8}$/.test(j) || isNaN(q) || isNaN(v)) continue;
    const t = T[c[1] + '|' + c[19]] || (T[c[1] + '|' + c[19]] = { ca: 0, n: 0, e: new Set(), j });
    t.ca += v; if (c[17] !== '2' && q > 0) { t.n++; t.e.add(e); }
  }
  return Object.values(T).filter(t => t.n || Math.abs(t.ca) >= 0.005);
}
const S = post({ action: 'statsMois', mois: ['202609', '202610'], paires: 6 });
const B10 = brut('202610'), tl = [0, 0, 0, 0, 0];
for (const t of B10) tl[t.n <= 1 ? 0 : t.n === 2 ? 1 : t.n <= 5 ? 2 : t.n <= 10 ? 3 : 4]++;
ok(`octobre 2026 : tailles ${JSON.stringify(S.mois['202610'].tailles)} = recomptées dans les lignes brutes ${JSON.stringify(tl)}`, JSON.stringify(S.mois['202610'].tailles) === JSON.stringify(tl) && tl.reduce((a, x) => a + x, 0) === S.mois['202610'].tickets);
ok(`CA par taille : ${Math.round(S.mois['202610'].taillesCa.reduce((a, x) => a + x, 0))} € = CA du mois ${Math.round(S.mois['202610'].ca)} €`, Math.abs(S.mois['202610'].taillesCa.reduce((a, x) => a + x, 0) - S.mois['202610'].ca) < 1);
ok('paires : 2 mois demandés, 2 mois avec paires (6 au plus)', S.mois['202609'].paires && S.mois['202610'].paires);
const S9 = post({ action: 'statsMois', mois: P.moisVoulus('20261127', 9), paires: 9 });
ok('paires sur 6 mois au plus', Object.values(S9.mois).filter(m => m.paires).length === 6);
// un mois résumé en version 9 : lisible, pas refait pendant un appel de l'appli, refait par le déclencheur
const VM = () => JSON.parse(props.VENTES_MOIS), etat = VM(), cle9 = etat['202608'].replace('+11', '');
props.VENTES_MOIS = JSON.stringify({ ...etat, '202608': cle9 });
post({ action: 'ventes', periodes: [{ cle: 'x', du: '2026-08-01', au: '2026-08-31' }] });
ok('mois « #9 » : pas refait pendant un appel de l\'appli', VM()['202608'] === cle9);
ok('mois « #9 » : toujours lu par statsMois', post({ action: 'statsMois', mois: ['202608'] }).mois['202608'].tickets > 0);
const annees = () => JSON.parse(props.ANNEES_A_FAIRE || '[]');
const anneesAvant = annees().length;
ctx.preparerJours(60000, true); // ce que fait le déclencheur
ok(`mois « #9 » : refait par le déclencheur, sans refaire les années (${anneesAvant} → ${annees().length} à refaire)`, VM()['202608'].endsWith('+11') && annees().length === anneesAvant);

// ---------- 3. l'appli ----------
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); appels.push(JSON.parse(body).action); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 300000 });
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
const petits = () => p.evaluate(() => [...document.querySelectorAll('.scr__corps *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className + ':' + getComputedStyle(e).fontSize));
const cibles = () => p.evaluate(() => [...document.querySelectorAll('.scr button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 48).map(x => x.className + ' ' + x.textContent.trim().slice(0, 20)));
const tailles = async nom => { const a = await petits(), t = await cibles(); ok(`${nom} : texte de 18 px minimum ${a.slice(0, 3).join(' ')}`, !a.length); ok(`${nom} : cibles de 48 px minimum ${t.slice(0, 3).join(' | ')}`, !t.length); };
const pleine = pg => pg.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('app'), ...document.querySelectorAll('.scr, .scr__corps')]) if (e) { e.style.height = 'auto'; e.style.maxHeight = 'none'; e.style.overflow = 'visible'; } });
const allerMagasin = async () => { await p.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await p.waitForSelector('.tuile'); await p.evaluate(() => document.querySelector('[data-mode="magasin"]').click()); await p.waitForSelector('[data-action="panier"]'); };

await allerMagasin();
ok('mode Magasin : ligne « Clients et panier »', /Clients et panier/.test(await p.textContent('[data-action="panier"]')));
await p.click('[data-action="panier"]'); await p.waitForSelector('[data-ecran="panier"] .pan-table');
const PAN = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.lire('panier')));
const txt = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', txt.slice(0, 700));
ok(`une seule demande statsMois (${appels.filter(a => a === 'statsMois').length}), ${Object.keys(PAN.mois).length} mois reçus`, appels.filter(a => a === 'statsMois').length === 1 && Object.keys(PAN.mois).length >= 25);
ok('phrase « d\'où vient l\'évolution » et « pourquoi c\'est utile »', /D'où vient l'évolution \?/.test(txt) && /Ton chiffre d'affaires (monte|baisse|est stable)/.test(txt) && /Pourquoi c'est utile : chiffre d'affaires = nombre de clients × panier moyen/.test(txt));
ok('les 3 derniers mois comparés à l\'an dernier', /Ces 3 derniers mois, comparés aux mêmes mois l'an dernier : chiffre d'affaires ([+−]\d+|0) %, clients ([+−]\d+|0) %, panier ([+−]\d+|0) %/.test(txt));
// recoupement avec les tickets bruts : octobre 2025 (tickets, panier, articles, petits paniers)
const B25 = brut('202510'), t25 = B25.length, ca25 = B25.reduce((a, t) => a + t.ca, 0), n25 = B25.reduce((a, t) => a + t.n, 0), p25 = B25.filter(t => t.n <= 2).length;
const ligneOct = await p.$$eval('.pan-mois tbody tr', L => L.map(r => [...r.children].map(c => c.textContent.trim())).find(r => r[0] === 'oct. 25'));
console.log('   octobre 2025 à l\'écran :', ligneOct.join(' | '), '· tickets bruts :', t25, (ca25 / t25).toFixed(2), (n25 / t25).toFixed(1), Math.round(p25 / t25 * 100) + ' %');
ok('octobre 2025 : tickets, panier, articles et petits paniers = lignes de tickets brutes', +ligneOct[1].replace(/\s/g, '') === t25 && ligneOct[2] === (ca25 / t25).toFixed(2).replace('.', ',') && ligneOct[3] === (Math.round(n25 / t25 * 10) / 10).toLocaleString('fr-FR', { minimumFractionDigits: 1 }) && ligneOct[4] === `${Math.round(p25 / t25 * 100)} %`);
ok('24 mois complets et le mois en cours marqué *', (await p.$$('.pan-mois tbody tr')).length === 25 && /\*$/.test(await p.textContent('.pan-mois tbody tr:first-child th')));
// CA des 12 derniers mois : tickets ≈ CA officiel (lignes sans code-barres : 0,4 %)
const L = P.moisPanier(PAN.mois, PAN.au), cmp = P.comparaison(L);
const caOff = ctx.caJours().filter(x => x[0].slice(0, 6) >= cmp.duA && x[0].slice(0, 6) <= cmp.auA).reduce((a, x) => a + x[1], 0);
ok(`12 derniers mois : CA des tickets ${Math.round(cmp.a.ca)} € ≈ CA officiel ${Math.round(caOff)} € (écart ${(Math.abs(cmp.a.ca - caOff) / caOff * 100).toFixed(2)} %)`, Math.abs(cmp.a.ca - caOff) / caOff < 0.01);
ok('taille des paniers : 5 tranches, part des tickets et du CA', (await p.$$('.pan-table')).length === 2 && /des clients repartent avec 1 ou 2 articles ; ils font \d+ % du chiffre d'affaires/.test(txt));
await tailles('clients et panier');
await pleine(p); await p.screenshot({ path: OUT + '/1-panier.png', fullPage: true }); await p.reload(); await p.waitForSelector('.tuile');

// produits achetés ensemble
await allerMagasin(); await p.click('[data-action="panier"]'); await p.waitForSelector('[data-ecran="panier"]');
await p.click('[data-action="ensemble"]'); await p.waitForSelector('[data-ecran="ensemble"] .pan-paire');
const nP = (await p.$$('.pan-paire')).length, t2 = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', (await p.$$eval('.pan-paire', L => L.slice(0, 4).map(x => x.textContent.replace(/\s+/g, ' ').trim()))).join('\n    '));
ok(`${nP} paires (20 d'abord), chacune avec « X fois sur 10 » et une idée`, nP === 20 && (await p.$$eval('.pan-paire', L => L.every(x => /Quand on achète .+ est dans le ticket \d+ fois sur (10|100)/.test(x.textContent) && x.querySelector('.pan-idee')))));
const prods = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.produits));
const E = await p.evaluate(() => import('/v2/js/panier-calcul.js').then(async m => { const d = await import('/v2/js/donnees.js'), c = await import('/v2/js/conseil.js'); const E = m.ensemble((await d.lire('panier')).mois, d.etat.produits, { categorie: c.categorie }); return { N: E.N, mois: E.mois, paires: E.paires.slice(0, 5) }; }));
ok('ni pain, ni sac de caisse, ni touche « divers » dans les paires', E.paires.every(x => ![x.a, x.b].some(e => /BOULANG/.test(prods[e].dep) || /DIVERS|TAUX REDUIT/.test(prods[e].lib) || /^SAC$/.test(prods[e].lib))));
// recoupement de la première paire avec les tickets bruts des mêmes mois
const P0 = E.paires[0]; let nAB = 0, nA = 0, N = 0;
for (const m of E.mois) for (const t of brut(m)) { N++; const a = t.e.has(P0.a), bb = t.e.has(P0.b); if (a) nA++; if (a && bb && t.e.size <= 40) nAB++; }
console.log(`   1re paire : ${prods[P0.a].lib} + ${prods[P0.b].lib} : ${P0.n} tickets (bruts ${nAB}), ${P0.na} tickets avec ${prods[P0.a].lib} (bruts ${nA}), ${E.N} tickets (bruts ${N})`);
ok('première paire recoupée avec les tickets bruts (tickets ensemble, tickets du produit, tickets en tout)', P0.n === nAB && P0.na === nA && E.N === N);
await p.click('[data-action="ens-plus"]'); await p.waitForTimeout(200);
ok('« Voir 20 de plus »', (await p.$$('.pan-paire')).length > 20);
const rayon = await p.$('[data-action="ens-rayon"][data-r="Boissons"]') || await p.$$('[data-action="ens-rayon"]').then(L => L[1]);
const nomR = await rayon.getAttribute('data-r'); await rayon.click(); await p.waitForSelector('.inv-puce--actif');
const rayonsVus = await p.$$eval('.pan-paire .ligne__detail', L => L.map(x => x.textContent));
ok(`filtre ${nomR} : chaque paire touche ce rayon`, rayonsVus.length > 0 && rayonsVus.every(t => t.includes(nomR)));
await p.click('[data-action="ens-tri"][data-t="surprise"]'); await p.waitForTimeout(200);
ok('tri « Les plus étonnants »', /écart avec l'habitude/.test(await p.textContent('.scr__corps')));
await p.click('[data-action="ens-rayon"][data-r=""]'); await p.waitForTimeout(200);
ok('« Mis de côté » dit ce qui est écarté', /Mis de côté/.test(t2) && /le pain/.test(await p.textContent('details')));
await tailles('produits achetés ensemble');
await pleine(p); await p.screenshot({ path: OUT + '/2-ensemble.png', fullPage: true }); await p.reload(); await p.waitForSelector('.tuile');

// fiche produit : « Souvent acheté avec »
await allerMagasin(); await p.click('[data-action="panier"]'); await p.waitForSelector('[data-ecran="panier"]');
await p.click('[data-action="ensemble"]'); await p.waitForSelector('.pan-paire');
await p.click('.pan-paire .suivi-titre'); await p.waitForSelector('.pan-fiche');
const tf = (await p.textContent('.pan-fiche')).replace(/\s+/g, ' ');
console.log('   fiche :', tf);
ok('fiche : « Souvent acheté avec », 3 produits au plus, « X fois sur 10 »', /Souvent acheté avec/.test(tf) && (await p.$$('.pan-avec')).length <= 3 && /\d+ fois sur (10|100) dans le même ticket/.test(tf));
await p.click('.pan-avec'); await p.waitForSelector('.pan-fiche, #fiche-ventes');
ok('toucher un produit cité ouvre sa fiche', !!(await p.$('#fiche-ventes')));
await p.screenshot({ path: OUT + '/3-fiche.png' });

// accès depuis Mon objectif
await allerMagasin(); await p.click('[data-action="objectif"]'); await p.waitForSelector('[data-ecran="objectif"] [data-action="panier"]');
ok('Mon objectif : « D\'où vient l\'évolution ? » mène à Clients et panier', /D'où vient l'évolution/.test(await p.textContent('[data-ecran="objectif"] [data-action="panier"]')));
await p.click('[data-ecran="objectif"] [data-action="panier"]'); await p.waitForSelector('[data-ecran="panier"]');

// une fois par jour, puis hors ligne
const nS = appels.filter(a => a === 'statsMois').length;
await allerMagasin(); await p.click('[data-action="panier"]'); await p.waitForSelector('[data-ecran="panier"] .pan-table');
ok('pas de nouvelle demande le même jour', appels.filter(a => a === 'statsMois').length === nS && nS === 1);
await c.setOffline(true); await p.reload(); await p.waitForSelector('.tuile');
await allerMagasin(); await p.click('[data-action="panier"]'); await p.waitForSelector('.pan-table');
await p.click('[data-action="ensemble"]'); await p.waitForSelector('.pan-paire');
await p.click('.pan-paire .suivi-titre'); await p.waitForSelector('.pan-fiche');
ok('hors ligne : Clients et panier, Produits achetés ensemble et « Souvent acheté avec » toujours là', appels.filter(a => a === 'statsMois').length === nS);
await c.setOffline(false);
// mode invité : actions refusées
ok('mode invité : panier, ensemble, affluence et objectif refusés', /\|panier\|ensemble\|ens-\.\*/.test(fs.readFileSync('v2/js/app.js', 'utf8')) && /\|affluence\|aff-\.\*\|objectif/.test(fs.readFileSync('v2/js/app.js', 'utf8')));
ok('service worker : panier.js et panier-calcul.js en cache', /js\/panier\.js/.test(fs.readFileSync('v2/sw.js', 'utf8')) && /js\/panier-calcul\.js/.test(fs.readFileSync('v2/sw.js', 'utf8')));
console.log('violations :', violations, '| erreurs :', errs);
if (violations.length || errs.length) echecs++;
console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON');
await b.close();
