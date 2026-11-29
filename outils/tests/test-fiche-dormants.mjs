// Semaine 49, partie 5 : fiche produit enrichie (7/28/90/365 jours, courbe des 52 semaines avec l'an dernier, meilleur jour,
// meilleure tranche horaire — script version 10 —, dernière et première vente, hors ligne), produits dormants (60 et 90 jours,
// classés par argent immobilisé, « À ne plus racheter » exclu du Conseil d'achat, « Garder », « Annuler »), bilan des nouveaux produits
// (30 premiers jours comparés à la famille, « Garder » / « Arrêter »). Recoupé avec les lignes de tickets brutes.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { monDrive, violations } from './gas-mock.mjs';
import * as S from '../../v2/js/suivi-calcul.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/fiche-dormants', NF = '/home/claude/nf525-test';
fs.mkdirSync(OUT, { recursive: true });
const pleine = pg => pg.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('app'), ...document.querySelectorAll('.scr, .scr__corps')]) if (e) { e.style.height = 'auto'; e.style.maxHeight = 'none'; e.style.overflow = 'visible'; } });
let echecs = 0;
const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };
const proche = (a, b) => Math.abs(a - b) < 0.01;

// ---------- 1. cas construits ----------
{
  const au = '20261126', ouverts = [], J = {};
  for (let i = 0; i < 120; i++) { const d = S.dec(au, -i), w = new Date(S.versIso(d) + 'T12:00Z').getUTCDay(); if (w === 0) continue; ouverts.push(d); J[d] = [w === 6 ? 4 : 1, w === 6 ? 8 : 2]; }
  const m = S.meilleurJour(J, ouverts, au);
  ok(`meilleur jour : le samedi (${m && m.jour}, ${m && m.moyenne} contre ${m && m.autres})`, m && m.jour === 'samedi' && m.moyenne === 4 && m.autres === 1);
  const plat = {}; ouverts.forEach(d => { plat[d] = [2, 4]; });
  ok('il se vend pareil tous les jours : pas de meilleur jour', S.meilleurJour(plat, ouverts, au).egal === true);
  ok('trop peu de ventes : rien', S.meilleurJour({ [au]: [2, 1] }, ouverts, au) === null);
  const h = S.meilleureHeure({ '09': [1, 1], '17': [6, 5], '18': [5, 5], '19': [1, 1] });
  ok(`meilleure tranche : 17 h – 19 h (${h.de}-${h.a}, ${h.part} %)`, h.de === 17 && h.a === 19 && h.part === 85);
  const F = S.chiffresFiche({ au, jours: J, ouverts, sem: null, heures: null, idx: ['20230105', '20261120', 300] }, 400);
  ok('périodes 7 / 28 / 90 / 365', F.periodes.map(x => x.n).join() === '7,28,90,365' && F.periodes[3].q === 400);
  ok(`dernière vente = le dernier jour vendu (${F.derniere}, il y a ${F.silence} j)`, F.derniere === au && F.silence === 0);
  const P = {
    A: { e: 'A', lib: 'POIS CHICHE', base: 1, dep: 'EPICERIE', stk: 10, pa0: 2 }, B: { e: 'B', lib: 'THON', base: 1, dep: 'EPICERIE', stk: 1, pa0: 50 },
    C: { e: 'C', lib: 'RIZ', base: 1, dep: 'EPICERIE' }, D: { e: 'D', lib: 'VIEUX', base: 1, dep: 'EPICERIE' }, G: { e: 'G', lib: 'EPICERIE TAUX REDUIT', base: 1, dep: 'EPICERIE' },
    V: { e: 'V', lib: 'ACTIF', base: 1, dep: 'EPICERIE', stk: 100, pa0: 3 }, L: { e: 'L', lib: 'TOMATE', base: 1, dep: 'FRUITS' } };
  const I = { A: ['20230101', S.dec(au, -61), 50], B: ['20230101', S.dec(au, -100), 10], C: ['20230101', S.dec(au, -70), 200], V: ['20230101', S.dec(au, -2), 500], G: ['20230101', S.dec(au, -300), 3], L: ['20230101', S.dec(au, -200), 3] };
  const cat = o => !/FRUIT/.test(o.dep);
  const D60 = S.dormants({ index: I, produits: P, au, categorie: cat, depuis: 60 }), D90 = S.dormants({ index: I, produits: P, au, categorie: cat, depuis: 90 });
  ok(`dormants 60 j : B (50 €), A (20 €), puis C, D sans stock (${D60.map(x => x.e).join('')})`, D60.map(x => x.e).join('') === 'BACD');
  ok(`dormants 90 j : B et D (${D90.map(x => x.e).join('')}) ; D « jamais vendu »`, D90.map(x => x.e).join('') === 'BD' && D90[1].jamais);
  ok('touches « divers » et fruits et légumes jamais proposés', !D60.some(x => x.e === 'G' || x.e === 'L'));
  // nouveaux : famille de 3 produits installés à 365 vendus par an (30 par 30 jours)
  const Q = { ...P }; for (const k of ['F1', 'F2', 'F3']) Q[k] = { e: k, lib: k, base: 1, fam: 'BISCUITS', dep: 'EPICERIE', q: 365 };
  Q.N1 = { e: 'N1', lib: 'NOUVEAU FORT', base: 1, fam: 'BISCUITS', dep: 'EPICERIE' }; Q.N2 = { e: 'N2', lib: 'NOUVEAU FAIBLE', base: 1, fam: 'BISCUITS', dep: 'EPICERIE' };
  const I2 = { ...I, F1: ['20230101', S.dec(au, -1), 500], F2: ['20230101', S.dec(au, -1), 500], F3: ['20230101', S.dec(au, -1), 500], N1: [S.dec(au, -60), S.dec(au, -1), 50], N2: [S.dec(au, -45), S.dec(au, -40), 2] };
  const JJ = {}; for (let i = 0; i < 30; i++) { (JJ[S.dec(au, -60 + i)] ||= {}).N1 = [2, 3]; } (JJ[S.dec(au, -45)] ||= {}).N2 = [1, 2]; (JJ[S.dec(au, -40)] ||= {}).N2 = [1, 2];
  const B = S.bilanNouveaux({ index: I2, jours: JJ, produits: Q, au, categorie: cat });
  const n1 = B.find(x => x.e === 'N1'), n2 = B.find(x => x.e === 'N2');
  ok(`nouveau : 60 en 30 jours contre 30 dans sa famille → très bon départ (${n1.q30}, ${n1.ref}, ${n1.verdict})`, n1.q30 === 60 && n1.ref === 30 && n1.verdict === 'fort');
  ok(`nouveau : 2 en 30 jours → ne prend pas, listé en premier (${n2.verdict})`, n2.verdict === 'faible' && B[0].e === 'N2');
  const svg = S.svgCourbe([{ lundi: '2026-11-16', q: 3, n1: 2 }, { lundi: '2026-11-23', q: 1, n1: 4, partielle: true }]);
  ok('courbe : barres de cette année et ligne de l\'an dernier', /<rect class="fv-b"/.test(svg) && /fv-b--partielle/.test(svg) && /<polyline class="fv-n1"/.test(svg));
}

// ---------- 2. lignes de tickets brutes ----------
const lignes = m => { const f = `${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`; return fs.existsSync(f) ? new TextDecoder('windows-1252').decode(fs.readFileSync(f)).split(/\r?\n/).map(l => l.split(';')).filter(c => c.length >= 23 && /^\d{8}/.test(c[18])) : []; };
const moisFichiers = fs.readdirSync(`${NF}/LIGNES_PAR_MOIS`).map(f => f.match(/(\d{6})/)[1]).sort();
const derniere = {}, premiere = {};
for (const m of moisFichiers) for (const c of lignes(m)) { const q = parseFloat(c[15]), d = c[18].slice(0, 8), e = c[3].trim(); if (q > 0) { if (!derniere[e] || d > derniere[e]) derniere[e] = d; if (!premiere[e] || d < premiere[e]) premiere[e] = d; } }

// ---------- 3. le script (version 10) : heuresProduits ----------
const { ctx, props } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ cle: CLE, ...o }) } }).texte);
ok(`ping : version ${post({ action: 'ping' }).version}`, post({ action: 'ping' }).version >= 10);
const CA = ctx.caJours(), au = CA[CA.length - 1][0];
// produit test : le plus vendu des 90 derniers jours (hors touches génériques)
const q90 = {};
for (const m of moisFichiers.slice(-4)) for (const c of lignes(m)) { const d = c[18].slice(0, 8); if (d > S.dec(au, -90) && d <= au && !/DIVERS|TAUX/.test(c[5]) && !/^2/.test(c[3].trim())) q90[c[3].trim()] = (q90[c[3].trim()] || 0) + parseFloat(c[15]); }
const E = Object.entries(q90).sort((a, b) => b[1] - a[1])[5][0];
const t0 = Date.now(), H = post({ action: 'heuresProduits', e: [E], mois: 3 });
const hb = {}; for (const m of moisFichiers.slice(-3)) for (const c of lignes(m)) if (c[3].trim() === E && c[17] !== '2' && parseFloat(c[15]) > 0) { const h = c[18].slice(8, 10); hb[h] = (hb[h] || 0) + parseFloat(c[15]); }
ok(`heuresProduits (${Date.now() - t0} ms, mois ${H.mois.join(', ')}) = lignes brutes heure par heure`, H.ok && Object.keys(hb).every(h => proche(H.heures[E][h][0], hb[h])) && Object.keys(H.heures[E]).length === Object.keys(hb).length);
ok('heuresProduits refuse sans clé', JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'heuresProduits', e: [E] }) } }).texte).ok === false);
ok('heuresProduits : 10 codes-barres au plus, 6 mois au plus', Object.keys(post({ action: 'heuresProduits', e: Array.from({ length: 15 }, (_, i) => String(3000000000000 + i)), mois: 12 }).heures).length === 10 && post({ action: 'heuresProduits', e: [E], mois: 12 }).mois.length === 6);

// ---------- 4. l'appli ----------
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); appels.push(JSON.parse(body).action); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 180000 });
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
await p.evaluate(() => import('/v2/js/ventes.js').then(m => m.synchroniserVentes({ forcer: true })));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
const lib = await p.evaluate(e => import('/v2/js/donnees.js').then(m => m.etat.produits[e] && m.etat.produits[e].lib), E);
console.log('   produit test :', E, lib);

// fiche Magasin
const ouvrirFiche = async (mode, e, mot) => {
  await p.click(`[data-action="mode"][data-mode="${mode}"]`); await p.waitForSelector('#rech');
  await p.fill('#rech', mot); await p.waitForSelector(`#rech-res [data-e="${e}"]`); await p.click(`#rech-res [data-e="${e}"]`);
};
const mot = lib.split(/\s+/).filter(w => w.length >= 3).slice(0, 2).join(' ');
await ouvrirFiche('magasin', E, mot);
await p.waitForSelector('#fiche-ventes .fv-graph', { timeout: 60000 });
ok('ventesJours, ventesSemaines et heuresProduits demandés pour la fiche', ['ventesJours', 'ventesSemaines', 'heuresProduits'].every(a => appels.includes(a)));
const fiche = (await p.textContent('#fiche-ventes')).replace(/\s+/g, ' ');
console.log('   fiche :', fiche.slice(0, 600));
await p.screenshot({ path: OUT + '/1-fiche-magasin.png' }); await pleine(p); await p.screenshot({ path: OUT + '/2-fiche-magasin-entiere.png', fullPage: true });
const pers = await p.$$eval('.fv-per', L => L.map(x => ({ n: x.querySelector('span').textContent, q: +x.querySelector('b').textContent.replace(/\s/g, '').replace(/[^\d,.-]/g, '').replace(',', '.') })));
const brut = n => { let q = 0; const du = S.dec(au, -(n - 1)); for (const m of moisFichiers.slice(-5)) for (const c of lignes(m)) { const d = c[18].slice(0, 8); if (c[3].trim() === E && d >= du && d <= au && !isNaN(parseFloat(c[15]))) q += parseFloat(c[15]); } return Math.round(q * 10) / 10; };
for (const [i, n] of [[0, 7], [1, 28], [2, 90]]) ok(`${n} jours : ${pers[i].q} = lignes brutes ${brut(n)}`, proche(pers[i].q, brut(n)));
let q365 = 0; for (const m of moisFichiers.slice(-14)) for (const c of lignes(m)) { const d = c[18].slice(0, 8); if (c[3].trim() === E && d >= S.dec(au, -364) && d <= au) q365 += parseFloat(c[15]); }
ok(`365 jours : ${pers[3].q} = lignes brutes ${Math.round(q365 * 10) / 10}`, Math.abs(pers[3].q - Math.round(q365 * 10) / 10) < 0.06);
const barres = await p.$$eval('.fv-graph rect', L => L.length), ligneN1 = await p.$('.fv-graph polyline');
ok(`courbe de 52 semaines (${barres} barres) avec l'an dernier`, barres >= 40 && barres <= 52 && !!ligneN1);
const der = derniere[E], il = S.ecart(der, au);
ok(`dernière vente (${der}) écrite en clair`, il === 0 ? fiche.includes('Vendu le dernier jour complet') : fiche.includes(`il y a ${il} jour`));
ok(`première vente (${premiere[E]})`, premiere[E] < '20220815' ? fiche.includes('début des tickets') : fiche.includes(`${premiere[E].slice(6, 8)}/${premiere[E].slice(4, 6)}/${premiere[E].slice(0, 4)}`));
const hbest = S.meilleureHeure(Object.fromEntries(Object.entries(hb).map(([h, q]) => [h, [q, 0]])));
ok(`meilleure tranche horaire ${hbest.de} h – ${hbest.a} h`, fiche.includes(`${hbest.de} h – ${hbest.a} h`));
ok('meilleur jour affiché', /Meilleur jour\s*(le (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|aucun)/.test(fiche));
const petits = await p.evaluate(() => [...document.querySelectorAll('#fiche-ventes *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className + ':' + getComputedStyle(e).fontSize));
ok(`texte de 18 px minimum ${petits.slice(0, 3).join(' ')}`, !petits.length);
const large = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
ok('rien ne dépasse en largeur (iPhone 13 mini)', large);

// fiche Achat : même carte, sans nouvel appel (gardée)
const n0 = appels.length;
await p.click('[data-action="accueil"]'); await ouvrirFiche('achat', E, mot); await p.waitForSelector('#fiche-ventes .fv-graph');
ok('fiche Achat : mêmes ventes, sans redemander au script', appels.length === n0 && (await p.$('[data-action="ajouter"]')) !== null);
await p.screenshot({ path: OUT + '/3-fiche-achat.png' });

// hors ligne
await c.setOffline(true); await p.reload(); await p.waitForSelector('.tuile');
await ouvrirFiche('magasin', E, mot); await p.waitForSelector('#fiche-ventes .fv-graph');
ok('hors ligne : la fiche garde ses ventes et sa courbe', (await p.textContent('#fiche-ventes')).includes('52 dernières semaines'));
await c.setOffline(false); await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');

// produits dormants
await p.click('[data-action="mode"][data-mode="magasin"]'); await p.waitForSelector('[data-action="dormants"]');
await p.click('[data-action="dormants"]'); await p.waitForSelector('[data-ecran="dormants"] .suivi-ligne', { timeout: 60000 });
const eligibles = await p.evaluate(() => Promise.all([import('/v2/js/donnees.js'), import('/v2/js/conseil.js'), import('/v2/js/suivi-calcul.js')]).then(([d, c, s]) => Object.values(d.etat.produits).filter(o => o.base && !s.generique(o) && c.categorie(o)).map(o => o.e)));
const dormBrut = j => eligibles.filter(e => !derniere[e] || derniere[e] <= S.dec(au, -j)).length;
const txtD = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
const n60 = +txtD.match(/60 jours \((\d+)\)/)[1], n90 = +txtD.match(/90 jours \((\d+)\)/)[1];
ok(`dormants 60 jours : ${n60} = lignes brutes ${dormBrut(60)}`, n60 === dormBrut(60));
ok(`dormants 90 jours : ${n90} = lignes brutes ${dormBrut(90)}`, n90 === dormBrut(90));
ok('le stock pas fiable avant l\'inventaire est dit', txtD.includes('pas fiable avant l\'inventaire'));
const valeurs = await p.$$eval('.suivi-ligne b', L => L.map(x => +x.textContent.replace(/\s/g, '').replace(/[^\d]/g, '')).filter(x => x > 0));
ok(`classés par argent immobilisé (${valeurs.slice(0, 4).join(' €, ')} €…)`, valeurs.length > 3 && valeurs.slice(0, 10).every((v, i) => i === 0 || v <= valeurs[i - 1]));
await p.screenshot({ path: OUT + '/4-dormants.png' });
const cibles = await p.evaluate(() => [...document.querySelectorAll('[data-ecran="dormants"] button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 48).map(x => x.textContent.trim()));
ok(`cibles de 48 px minimum ${cibles.slice(0, 3).join(' | ')}`, !cibles.length);
// un dormant avec fournisseur, dans le Conseil d'achat → « À ne plus racheter »
const cible = await p.evaluate(() => Promise.all([import('/v2/js/suivi.js'), import('/v2/js/suivi-calcul.js'), import('/v2/js/donnees.js'), import('/v2/js/conseil.js'), import('/v2/js/ventes.js')]).then(([su, s, d, c, v]) =>
  s.dormants({ index: su.indexCourant(), produits: d.etat.produits, au: v.infoVentes().au.replace(/-/g, ''), categorie: c.categorie }).find(x => x.four && x.valeur != null && x.joursVente > 20)));
console.log('   dormant choisi :', cible.lib, '·', cible.four, '·', cible.valeur, '€');
await p.click(`[data-action="suivi-dec"][data-e="${cible.e}"][data-d="arreter"]`); await p.waitForTimeout(300);
ok('« À ne plus racheter » : sort de la liste, « Annuler » proposé', !(await p.$(`.suivi-ligne [data-action="suivi-dec"][data-e="${cible.e}"][data-d="arreter"]`)) && !!(await p.$('.toast >> text=Annuler')) && (await p.textContent('.suivi-decides summary')).includes('Déjà décidé (1)'));
// Garder puis Annuler
const autre = await p.$eval('.suivi-ligne [data-d="garder"]', x => x.dataset.e);
await p.click(`[data-action="suivi-dec"][data-e="${autre}"][data-d="garder"]`); await p.waitForTimeout(300);
await p.click('.toast >> text=Annuler'); await p.waitForTimeout(300);
ok('« Garder » puis « Annuler » : le produit revient dans la liste', !!(await p.$(`.suivi-ligne [data-e="${autre}"][data-d="garder"]`)) && (await p.evaluate(e => import('/v2/js/decisions.js').then(m => m.decision(e)), autre)) === null);
// Conseil d'achat
await p.click('[data-action="accueil"]'); await p.click('[data-action="mode"][data-mode="achat"]'); await p.click('[data-action="conseil"]');
await p.click(`[data-action="cons-four"][data-f="${cible.four}"]`); await p.waitForSelector('[data-ecran="conseil"]');
const pas = (await p.textContent('[data-ecran="conseil"]')).replace(/\s+/g, ' ');
const prendre = await p.$$eval('[data-action="cons-ajouter"]', L => L.map(x => x.dataset.e));
ok(`Conseil d'achat ${cible.four} : il est dans « À ne pas prendre » (« tu as choisi de ne plus le racheter »), pas dans « À prendre »`, pas.includes('tu as choisi de ne plus le racheter') && !prendre.includes(cible.e));
// changer d'avis
await p.click('[data-action="accueil"]'); await p.click('[data-action="mode"][data-mode="magasin"]'); await p.click('[data-action="dormants"]'); await p.waitForSelector('.suivi-decides');
await p.click('.suivi-decides summary'); await p.click(`.suivi-decides [data-e="${cible.e}"]`); await p.waitForTimeout(300);
ok('« Changer d\'avis » : de retour dans la liste', (await p.evaluate(e => import('/v2/js/decisions.js').then(m => m.decision(e)), cible.e)) === null);
await p.click('[data-action="dor-depuis"][data-j="90"]');
ok('liste à 90 jours', (await p.textContent('.scr__corps')).includes('aucune vente depuis 90 jours'));

// bilan des nouveaux produits
await p.click('[data-action="mode"][data-mode="magasin"]'); await p.click('[data-action="nouveaux"]');
await p.waitForSelector('[data-ecran="nouveaux"] .suivi-ligne', { timeout: 60000 });
const BN = await p.evaluate(() => Promise.all([import('/v2/js/suivi.js'), import('/v2/js/suivi-calcul.js'), import('/v2/js/donnees.js'), import('/v2/js/conseil.js'), import('/v2/js/ventes.js')]).then(async ([su, s, d, c, v]) => {
  const B = await d.lire('bilanNouveaux'); return s.bilanNouveaux({ index: su.indexCourant(), jours: B.jours, produits: d.etat.produits, au: B.au, categorie: c.categorie }); }));
ok(`${BN.length} nouveaux produits, première vente il y a 30 à 90 jours (lignes brutes)`, BN.length > 0 && BN.every(x => premiere[x.e] === x.premiere && x.age >= 30 && x.age <= 90));
let bons = 0;
const q30brut = {}; for (const m of moisFichiers.slice(-5)) for (const c of lignes(m)) { const e = c[3].trim(), x = BN.find(y => y.e === e); if (!x) continue; const d = c[18].slice(0, 8); if (d >= x.premiere && d <= S.dec(x.premiere, 29)) q30brut[e] = (q30brut[e] || 0) + parseFloat(c[15]); }
for (const x of BN) if (proche(x.q30, Math.round((q30brut[x.e] || 0) * 100) / 100)) bons++; else console.log('   à revoir :', x.lib, x.q30, q30brut[x.e]);
ok(`ventes des 30 premiers jours recoupées avec les tickets bruts (${bons}/${BN.length})`, bons === BN.length);
BN.slice(0, 4).forEach(x => console.log(`   nouveau : ${x.lib} · ${x.premiere} · ${x.q30} en 30 j · famille ${x.fam} ${x.ref} · ${x.verdict}`));
ok('aucune touche « divers »', !BN.some(x => /DIVERS|TAUX REDUIT/.test(x.lib)));
const txtN = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
ok('groupes « Ne prend pas » / « Départ lent » / « Comme sa famille » / « Très bon départ »', /Ne prend pas|Départ lent|Comme sa famille|Très bon départ/.test(txtN));
await p.screenshot({ path: OUT + '/5-nouveaux.png' }); await pleine(p); await p.screenshot({ path: OUT + '/6-nouveaux-entier.png', fullPage: true });
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="mode"][data-mode="magasin"]'); await p.click('[data-action="nouveaux"]'); await p.waitForSelector('[data-ecran="nouveaux"] .suivi-ligne');
const premierN = await p.$eval('.suivi-ligne [data-d="arreter"]', x => x.dataset.e);
const nAvant = appels.filter(a => a === 'ventesJours').length;
await p.click(`[data-action="suivi-dec"][data-e="${premierN}"][data-d="arreter"]`); await p.waitForTimeout(400);
ok('« Arrêter » un nouveau produit, avec « Annuler » ; le bilan n\'est pas redemandé', (await p.evaluate(e => import('/v2/js/decisions.js').then(m => m.nePlusRacheter(e)), premierN)) && !!(await p.$('.toast >> text=Annuler')) && appels.filter(a => a === 'ventesJours').length === nAvant);
// accès depuis le rapport du matin
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.evaluate(() => import('/v2/js/rapport.js').then(m => m.majRapport({ forcer: true })));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.ventes-carte');
await p.click('.rap-resume'); await p.waitForSelector('[data-ecran="rapport"]'); // la carte des ventes ouvre le module Ventes depuis la session 11
ok('rapport du matin : liens vers les dormants et le bilan des nouveaux produits', !!(await p.$('[data-ecran="rapport"] [data-action="dormants"]')) && !!(await p.$('[data-ecran="rapport"] [data-action="nouveaux"]')));
// invité : interdit
ok('mode invité : dormants et nouveaux interdits', await p.evaluate(() => fetch('/v2/js/app.js').then(r => r.text()).then(t => /dormants\|dor-\.\*\|nouveaux\|suivi-\.\*/.test(t))));

console.log('violations :', violations, '| erreurs :', errs, '| échecs :', echecs);
await b.close();
