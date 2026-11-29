// Semaine 49, partie 6 : affluence par heure, suivi de l'objectif, classement A/B/C/D.
// 1. Cas construits (sans navigateur) : jours fermés, moyennes par jour d'ouverture, heures creuses sans les heures entamées,
//    projection, classes (régularité, marge inconnue, tendance sur un an, fruits et légumes jamais « à sortir », nouveaux).
// 2. L'appli avec les tickets réels : affluence recoupée avec CA_JOUR (8 semaines et les mêmes l'an dernier), objectif recoupé
//    avec CA_JOUR et les repères 2023-2025, page imprimable, classement recoupé avec les lignes de tickets brutes,
//    « Passer en Top vente » + « Annuler », ruptures A d'abord, filtre du Conseil d'achat, tri de l'inventaire, hors ligne.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { monDrive, violations } from './gas-mock.mjs';
import * as A from '../../v2/js/affluence-calcul.js';
import * as O from '../../v2/js/objectif-calcul.js';
import * as K from '../../v2/js/abc-calcul.js';
import { dec } from '../../v2/js/rapport-calcul.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/pilotage', NF = '/home/claude/nf525-test';
fs.mkdirSync(OUT, { recursive: true });
const pleine = pg => pg.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('app'), ...document.querySelectorAll('.scr, .scr__corps')]) if (e) { e.style.height = 'auto'; e.style.maxHeight = 'none'; e.style.overflow = 'visible'; } });
let echecs = 0;
const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };

// ---------- 1. cas construits ----------
{
  // affluence : 2 semaines, fermé le dimanche, le lundi 14/12 sans ticket = fermé
  const H = {}, du = '20261130', au = '20261213';
  for (let i = 0; i < 14; i++) {
    const d = dec(du, i), w = (new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6))).getUTCDay() + 6) % 7;
    if (w === 6) continue;
    H[d] = { '09': [20, 2], '10': [50, 5], '11': [10, 1], '17': [w === 5 ? 300 : 100, w === 5 ? 30 : 10], '18': [40, 4], '22': [i === 3 ? 5 : 0, i === 3 ? 1 : 0] };
  }
  const G = A.grille(H, du, au);
  ok(`dimanche fermé (${G.ouverts.join(',')}), heure isolée de 22 h écartée (${G.heures.join(',')})`, G.ouverts[6] === 0 && G.ouverts[0] === 2 && !G.heures.includes('22'));
  ok(`moyenne par jour d'ouverture : samedi 17 h = 30 clients, ${G.cellules[5]['17'].cl}`, G.cellules[5]['17'].cl === 30 && G.cellules[0]['17'].cl === 10);
  const X = A.extremes(G, 'cl', 2);
  ok(`heures pleines : « ${X.textePleines} »`, /samedi de 17 h à 18 h/.test(X.textePleines));
  ok(`heures creuses sans la première ni la dernière heure : « ${X.texteCreuses} »`, X.creuses.every(c => c.h !== '09' && c.h !== '18') && /11 h/.test(X.texteCreuses));
  ok('niveaux de couleur 0 à 3', A.niveau(0, 10) === 0 && A.niveau(3, 10) === 1 && A.niveau(6, 10) === 2 && A.niveau(10, 10) === 3);
  const N1 = A.grille(Object.fromEntries(Object.entries(H).map(([d, x]) => [dec(d, -364), Object.fromEntries(Object.entries(x).map(([h, v]) => [h, [v[0] / 2, v[1] / 2]]))])), dec(du, -364), dec(au, -364));
  const c = A.comparer(G, N1);
  ok(`comparaison avec l'an dernier : CA par jour ${signe(c.ecartCa)}, clients ${signe(c.ecartCl)}`, c.ecartCa === 100 && c.ecartCl === 100 && /\+100 %/.test(A.phraseN1(c)));
}
function signe(n) { return `${n >= 0 ? '+' : ''}${n} %`; }
{
  // objectif : 3 ans de 100 € par jour, puis 110 € en 2026 jusqu'au 30/06
  const L = [];
  for (let d = '20240101'; d <= '20260630'; d = dec(d, 1)) L.push([d, d >= '20260101' ? 110 : 100]);
  const mois = O.caParJour(L, [['20240101', 999]]); // une date déjà vue n'est pas comptée deux fois
  const S = O.suivi(mois, '20260630', 2024);
  ok(`années : 2024 = ${S.annees[0].ca} € (366 jours), 2025 = ${S.annees[1].ca} €`, S.annees[0].ca === 36600 && S.annees[1].ca === 36500 && S.annees[0].ecart === null);
  ok(`2026 partiel comparé aux mêmes jours : ${S.annees[2].ecart} %`, S.annees[2].partiel && S.annees[2].ecart === 10);
  ok(`projection au rythme actuel : ${S.projection.auRythme} € (moitié de 2025 × 1,1 + 181 × 110)`, Math.abs(S.projection.auRythme - (181 * 110 + 184 * 100 * 1.1)) < 0.05 && S.projection.commeAnDernier === 181 * 110 + 184 * 100);
  ok(`12 mois glissants : ${S.glissant.ca} € contre ${S.glissant.avant} €`, S.glissant.ca === 181 * 110 + 184 * 100 && S.glissant.ecart != null);
  ok('mois en cours marqué partiel', O.suivi(mois, '20260615', 2024).mensuel.slice(-1)[0].partiel);
}
{
  // classement : 100 jours ouverts, des produits construits
  const au = '20261126', ca = [], jours = {}, j1 = {};
  for (let i = 0; i < 90; i++) { const d = dec(au, -i); ca.push([d, 1000, 0, 0, 0, 100]); jours[d] = {}; const d1 = dec(d, -364); ca.push([d1, 900, 0, 0, 0, 90]); j1[d1] = {}; }
  ca.sort((a, b) => a[0].localeCompare(b[0]));
  const P = {
    REG: { lib: 'PAIN', base: 1, prix: 1.2, pa0: 0.5, tva: 5.5, dep: 'EPICERIE' }, // tous les jours, gros chiffre
    RARE: { lib: 'RARE', base: 1, prix: 50, pa0: 30, tva: 20, dep: 'EPICERIE' }, // 5 jours, gros chiffre
    SANSPA: { lib: 'SANS PRIX ACHAT', base: 1, prix: 2, tva: 5.5, dep: 'EPICERIE' },
    CHUTE: { lib: 'CHUTE', base: 1, prix: 3, pa0: 1, tva: 5.5, dep: 'EPICERIE' },
    DORT: { lib: 'DORMANT', base: 1, prix: 3, pa0: 1, tva: 5.5, dep: 'EPICERIE' },
    FL: { lib: 'MANGUE', base: 1, prix: 3, dep: 'FRUITS ET LEGUMES' },
    NEUF: { lib: 'NOUVEAU', base: 1, prix: 3, pa0: 1, tva: 5.5, dep: 'EPICERIE' },
    G: { lib: 'EPICERIE TAUX REDUIT', base: 1, prix: 1, dep: 'EPICERIE' }
  };
  for (let i = 0; i < 90; i++) {
    const d = dec(au, -i);
    jours[d].REG = [20, 24]; jours[d].SANSPA = [3, 6]; jours[d].G = [30, 30]; jours[d].CHUTE = [i % 3 === 0 ? 2 : 1, 3];
    if (i < 20) jours[d].NEUF = [1, 3];
    if (i % 18 === 0) jours[d].RARE = [2, 100];
    j1[dec(d, -364)].CHUTE = [10, 30];
  }
  for (let k = 0; k < 40; k++) { const e = 'P' + k; P[e] = { lib: 'PETIT ' + k, base: 1, prix: 1, pa0: 0.6, tva: 5.5, dep: 'EPICERIE' }; for (let i = 0; i < 90; i += 9 + (k % 5)) jours[dec(au, -i)][e] = [1, 1]; }
  const index = { NEUF: [dec(au, -19), au, 20], DORT: ['20240101', '20250101', 40] };
  const cat = o => /FRUIT|LEG/.test(o.dep) ? null : true;
  const R = K.classer({ jours, joursN1: j1, caJours: ca, au, produits: P, index, categorie: cat });
  const c = e => R.classes[e] && R.classes[e].c;
  ok(`PAIN vendu tous les jours, gros chiffre → A (${c('REG')}) : « ${R.classes.REG.raison} »`, c('REG') === 'A' && /vendu 90 jours sur 90/.test(R.classes.REG.raison) && /marge \d+ %/.test(R.classes.REG.raison));
  ok(`gros chiffre mais 5 jours sur 90 → pas A (${c('RARE')})`, c('RARE') !== 'A');
  ok(`sans prix d'achat : « marge inconnue » (${R.sansMarge} produit)`, /marge inconnue/.test(R.classes.SANSPA.raison) && R.sansMarge === 1);
  ok(`en baisse sur un an (${R.classes.CHUTE.tend}) : dit dans la raison`, /en baisse \(-\d+ % sur un an\)/.test(R.classes.CHUTE.raison));
  ok(`aucune vente depuis 90 jours → D : « ${R.classes.DORT.raison} »`, c('DORT') === 'D' && /01\/01\/2025/.test(R.classes.DORT.raison));
  ok('fruits et légumes sans vente : jamais « à sortir »', !R.classes.FL);
  ok(`nouveau (première vente il y a 20 jours) : pas classé (« ${R.classes.NEUF.raison} »)`, R.classes.NEUF.c === null && R.classes.NEUF.nouveau);
  ok('touche générique jamais classée', !R.classes.G);
  ok(`les petites ventes en C (${R.compte.C}), compte ${JSON.stringify(R.compte)}`, R.compte.C >= 30 && R.compte.D === 1);
  ok('tri : A, B, C, D', K.trier(R.classes).map(x => K.ORDRE[x.c]).every((v, i, L) => i === 0 || v >= L[i - 1]));
  ok('marge unitaire HT : 1,20 € TTC à 5,5 %, achat 0,50 € → 0,64 €', K.margeUnitaire(P.REG).euros === 0.64);
}

// ---------- 2. l'appli, avec les tickets réels ----------
const { ctx, props } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); appels.push(JSON.parse(body).action); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { window.__imprime = 0; window.print = () => { window.__imprime++; }; });
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 300000 });
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
await p.evaluate(() => import('/v2/js/rapport.js').then(m => m.majRapport({ forcer: true })));
const okABC = await p.evaluate(() => import('/v2/js/abc.js').then(m => m.majABC({ forcer: true })));
ok('classement calculé à la synchronisation (ventesJours 90 jours + les mêmes l\'an dernier)', okABC && appels.filter(a => a === 'ventesJours').length >= 3);

const CA = ctx.caJours(), au = CA[CA.length - 1][0], parJ = Object.fromEntries(CA.map(x => [x[0], x]));
const sommeCA = (du, a) => CA.filter(x => x[0] >= du && x[0] <= a).reduce((s, x) => s + x[1], 0);
const eur = s => +String(s).replace(/[^\d,−-]/g, '').replace(',', '.').replace('−', '-');
const petits = () => p.evaluate(() => [...document.querySelectorAll('.scr__corps *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.className + ':' + getComputedStyle(e).fontSize));
const cibles = () => p.evaluate(() => [...document.querySelectorAll('.scr button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 48).map(x => x.className + ' ' + x.textContent.trim().slice(0, 20)));
const tailles = async nom => { const a = await petits(), t = await cibles(); ok(`${nom} : texte de 18 px minimum ${a.slice(0, 3).join(' ')}`, !a.length); ok(`${nom} : cibles de 48 px minimum ${t.slice(0, 3).join(' | ')}`, !t.length); };

const allerMagasin = async () => { await p.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await p.waitForSelector('.tuile'); await p.evaluate(() => document.querySelector('[data-mode="magasin"]').click()); await p.waitForSelector('[data-action="affluence"]'); };
// --- affluence
await p.click('[data-action="mode"][data-mode="magasin"], .tuile[data-mode="magasin"]').catch(() => p.evaluate(() => document.querySelector('[data-mode="magasin"]').click()));
await p.waitForSelector('[data-action="affluence"]');
await p.click('[data-action="affluence"]'); await p.waitForSelector('.aff-grille', { timeout: 60000 });
ok('action « heures » demandée deux fois (8 semaines et l\'an dernier)', appels.filter(a => a === 'heures').length === 2);
const AFF = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.lire('affluence')));
const P = A.periodes(au);
ok(`8 dernières semaines finies au dernier jour complet (${P.du} → ${P.au})`, AFF.P.du === P.du && AFF.P.au === au);
const G = A.grille(AFF.heures, P.du, P.au), GN1 = A.grille(AFF.heuresN1, P.duN1, P.auN1);
ok(`CA des 8 semaines par heure = CA_JOUR : ${Math.round(G.total.ca)} € / ${Math.round(sommeCA(P.du, P.au))} €`, Math.abs(G.total.ca - sommeCA(P.du, P.au)) < 1);
ok(`même période l'an dernier = CA_JOUR : ${Math.round(GN1.total.ca)} € / ${Math.round(sommeCA(P.duN1, P.auN1))} €`, Math.abs(GN1.total.ca - sommeCA(P.duN1, P.auN1)) < 1);
const clJour = CA.filter(x => x[0] >= P.du && x[0] <= P.au).reduce((s, x) => s + x[5], 0);
ok(`clients des 8 semaines : ${G.total.cl} tickets dans les heures, ${clJour} dans CA_JOUR (écart < 2 %)`, Math.abs(G.total.cl - clJour) / clJour < 0.02);
const lignesH = await p.$$eval('.aff-ligne:not(.aff-ligne--tete)', L => L.length);
ok(`grille : ${lignesH} heures × 7 jours, intensité en couleur`, lignesH === G.heures.length && (await p.$$('.aff-n3')).length > 0);
const txtAff = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', txtAff.match(/Heures pleines[^.]*\.[^.]*\./)?.[0]);
ok('heures pleines et creuses en une phrase', /Heures pleines : le \w+ de \d+ h/.test(txtAff) && /Heures creuses : le \w+/.test(txtAff));
ok('comparaison avec l\'an dernier (CA, clients, panier, tranches)', /Comparé à l'an dernier/.test(txtAff) && /Panier moyen/.test(txtAff) && /le matin/.test(txtAff));
await tailles('affluence');
await p.screenshot({ path: OUT + '/1-affluence.png' });
await p.click('.aff-ligne[data-h] >> nth=3'); await p.waitForTimeout(150);
ok('toucher une heure montre le détail jour par jour', /De \d+ h à \d+ h/.test(await p.textContent('#aff-detail')) && (await p.$$('#aff-detail .info')).length >= 7);
await p.click('[data-action="aff-cle"][data-k="cl"]'); await p.waitForSelector('.aff-grille');
await pleine(p); await p.screenshot({ path: OUT + '/2-affluence-clients-entier.png', fullPage: true });

// --- objectif
await p.evaluate(() => document.querySelector('[data-action="mode"][data-mode="magasin"]').click());
await p.waitForSelector('[data-action="objectif"]'); const nVJo = appels.filter(a => a === 'ventesJours').length; await p.click('[data-action="objectif"]'); await p.waitForSelector('.obj-table', { timeout: 120000 });
const OBJ = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.lire('objectif')));
const S = O.suivi(O.caParJour(OBJ.recents, OBJ.histo), OBJ.au);
ok(`CA officiel jour par jour depuis le ${OBJ.histoDe} (${OBJ.histo.length} jours anciens demandés une fois, ${OBJ.recents.length} récents)`, OBJ.histo.length > 300 && OBJ.histo[0][0] >= '20220728');
for (const a of S.annees.filter(x => O.REPERES[x.annee])) ok(`${a.annee} : ${Math.round(a.ca)} € = repère ${O.REPERES[a.annee]} €`, Math.abs(a.ca - O.REPERES[a.annee]) <= 1);
ok(`12 mois glissants ${Math.round(S.glissant.ca)} € = CA_JOUR ${Math.round(sommeCA(dec(au, -364), au))} €, 12 mois d'avant ${Math.round(S.glissant.avant)} €`, Math.abs(S.glissant.ca - sommeCA(dec(au, -364), au)) < 1 && Math.abs(S.glissant.avant - sommeCA(dec(au, -729), dec(au, -365))) < 1);
ok(`mois par mois depuis janvier 2023 (${S.mensuel.length} mois), mois en cours partiel`, S.mensuel[0].mois === '202301' && S.mensuel.length === (+au.slice(0, 4) - 2023) * 12 + +au.slice(4, 6) && S.mensuel.slice(-1)[0].partiel === (au.slice(6) !== String(new Date(Date.UTC(+au.slice(0, 4), +au.slice(4, 6), 0)).getUTCDate())));
const mNov = S.mensuel.find(m => m.mois === '202511');
ok(`novembre 2025 = ${Math.round(mNov.ca)} € = CA_JOUR ${Math.round(sommeCA('20251101', '20251130'))} €`, Math.abs(mNov.ca - sommeCA('20251101', '20251130')) < 1);
const txtObj = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', txtObj.slice(0, 420));
ok('projection présentée comme telle', /Projection pour \d{4} \(pas une promesse\)/.test(txtObj) && /Au rythme actuel/.test(txtObj));
ok('aucune valeur du fonds calculée (pas de coefficient)', !/coefficient de|× ?\d+[,.]?\d* ?(fois|x) le CA/i.test(txtObj) && /ne calcule pas de valeur du fonds/.test(txtObj));
await allerMagasin(); await p.click('[data-action="objectif"]'); await p.waitForSelector('.obj-table');
ok(`historique demandé une seule fois (${appels.filter(a => a === 'ventesJours').length - nVJo} appels par tranches de 120 jours)`, appels.filter(a => a === 'ventesJours').length - nVJo <= 8);
const p12 = await p.textContent('.obj-carte .rap-ca');
ok(`12 derniers mois affichés : ${p12.trim()}`, Math.abs(eur(p12) - Math.round(S.glissant.ca)) <= 1);
await tailles('objectif');
await p.screenshot({ path: OUT + '/3-objectif.png' });
await pleine(p); await p.screenshot({ path: OUT + '/4-objectif-entier.png', fullPage: true });

// --- page imprimable
await p.evaluate(() => document.querySelector('[data-action="chiffres"]').click()); await p.waitForSelector('[data-ecran="chiffres"]');
await p.click('[data-action="chiffres-imprimer"]');
ok('« Imprimer » ouvre l\'impression', await p.evaluate(() => window.__imprime) === 1);
await p.emulateMedia({ media: 'print' });
ok('à l\'impression : bandeau et boutons cachés, page entière', await p.evaluate(() => getComputedStyle(document.querySelector('.chiffres .scr__bas')).display === 'none' && getComputedStyle(document.querySelector('.chiffres .mode')).display === 'none' && getComputedStyle(document.querySelector('.chiffres .scr__corps')).overflowY === 'visible'));
await p.pdf({ path: OUT + '/5-mon-magasin-en-chiffres.pdf', format: 'A4', printBackground: true }).catch(() => { });
await p.emulateMedia({ media: 'screen' });
const txtCh = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
ok('« Mon magasin en chiffres » : 12 mois, années, mois par mois, affluence, classement', /12 derniers mois/.test(txtCh) && /Mois par mois/.test(txtCh) && /Affluence/.test(txtCh) && /Indispensables \(A\)/.test(txtCh));
await pleine(p); await p.screenshot({ path: OUT + '/6-chiffres-entier.png', fullPage: true });

// --- classement A/B/C/D
const ABC = await p.evaluate(() => import('/v2/js/abc.js').then(m => m.classementABC()));
console.log('   classes :', JSON.stringify(ABC.compte), '· sans prix d\'achat :', ABC.sansMarge, '· jours d\'ouverture :', ABC.jo);
ok('A, B, C et D tous présents, A minoritaire', ABC.compte.A > 10 && ABC.compte.B > ABC.compte.A && ABC.compte.C > 0 && ABC.compte.D > 0);
const brut = {}, brutN1 = {}; const d90 = dec(au, -89);
for (const f of fs.readdirSync(NF + '/LIGNES_PAR_MOIS')) {
  const m = f.slice(15, 21); if (m < d90.slice(0, 6) && m < dec(d90, -400).slice(0, 6)) continue;
  for (const l of new TextDecoder('windows-1252').decode(fs.readFileSync(NF + '/LIGNES_PAR_MOIS/' + f)).split(/\r?\n/)) {
    const x = l.split(';'); if (x.length < 23) continue; const d = x[18].slice(0, 8), q = +x[15];
    if (d >= d90 && d <= au) { const s = brut[x[3].trim()] || (brut[x[3].trim()] = { q: 0, ca: 0, j: {} }); s.q += q; s.ca += +x[14]; s.j[d] = (s.j[d] || 0) + q; }
  }
}
const prods = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.etat.produits));
let bonsA = 0; const As = Object.entries(ABC.classes).filter(([, x]) => x.c === 'A');
for (const [e, x] of As) { const s = brut[e]; const jv = s ? Object.values(s.j).filter(q => q > 0).length : 0; if (s && jv === x.jv && Math.abs(s.ca - x.ca90) < 0.05 && x.jv / x.jo >= 0.4) bonsA++; else console.log('   A à revoir :', prods[e]?.lib, jv, x.jv, s && s.ca, x.ca90); }
ok(`${As.length} A : jours de vente et CA 90 jours recoupés avec les tickets bruts (${bonsA})`, bonsA === As.length);
const Ds = Object.entries(ABC.classes).filter(([, x]) => x.c === 'D');
ok(`${Ds.length} D : aucune vente dans les tickets bruts des 90 derniers jours`, Ds.every(([e]) => !brut[e] || brut[e].q <= 0));
ok('chaque produit classé a sa raison en une ligne', Object.values(ABC.classes).filter(x => x.c).every(x => x.raison && !/\n/.test(x.raison) && x.raison.length < 220));
const sansPA = Object.entries(ABC.classes).filter(([e, x]) => x.c && x.c !== 'D' && !(prods[e]?.pa0 > 0));
ok(`${sansPA.length} produits vendus sans prix d'achat : « marge inconnue » dit`, sansPA.every(([, x]) => /marge inconnue|baisse|décolle/.test(x.raison)));
await allerMagasin(); await p.click('[data-action="abc"]'); await p.waitForSelector('[data-ecran="abc"] .abc-legende');
const txtAbc = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', [...(await p.$$eval('[data-ecran="abc"] .suivi-ligne', L => L.slice(0, 3).map(x => x.textContent.replace(/\s+/g, ' ').trim())))].join('\n    '));
ok('légende des 4 classes avec leurs nombres', ['Indispensables', 'Bonnes ventes', 'Petites ventes', 'À sortir'].every(t => txtAbc.includes(t)) && txtAbc.includes(`Indispensables (${ABC.compte.A})`));
await tailles('classement');
await p.screenshot({ path: OUT + '/7-classement.png' });
// « Passer en Top vente » : planche + modèle, puis « Annuler »
const topAvant = await p.evaluate(() => import('/v2/js/etiquettes.js').then(m => m.surPlanche().length));
if (await p.$('[data-action="abc-top"]')) {
  const n = +((await p.textContent('[data-action="abc-top"]')).match(/\((\d+)\)/) || [])[1];
  await p.click('[data-action="abc-top"]'); await p.waitForTimeout(300);
  const apres = await p.evaluate(() => import('/v2/js/donnees.js').then(async m => ({ force: await m.lire('etiqForce', {}), sel: await m.lire('etiqSelection', []) })));
  const forces = Object.values(apres.force).filter(v => v === 'top').length;
  ok(`« Passer en Top vente » : ${n} A en modèle Top vente et sur la planche (${forces}, ${apres.sel.length - topAvant} ajoutés)`, forces >= n && apres.sel.length - topAvant <= n && apres.sel.length > topAvant && !(await p.$('[data-action="abc-top"]')));
  const ann = await p.$('text=Annuler'); ok('« Annuler » proposé', !!ann);
  if (ann) { await ann.click(); await p.waitForTimeout(300); const r = await p.evaluate(() => import('/v2/js/donnees.js').then(async m => ({ force: await m.lire('etiqForce', {}), sel: await m.lire('etiqSelection', []) }))); ok('« Annuler » remet modèles et planche', Object.keys(r.force).length === 0 && r.sel.length === topAvant); }
} else ok('bouton « Passer en Top vente »', false);
await p.click('[data-action="abc-filtre"][data-c="D"]'); await p.waitForTimeout(100);
ok('filtre D : produits « À sortir »', /À sortir :/.test(await p.textContent('.scr__corps')));
await p.screenshot({ path: OUT + '/8-classement-D.png' });

// --- ruptures du rapport : A d'abord
await p.evaluate(() => document.querySelector('[data-action="accueil"]').click()); await p.waitForSelector('.ventes-carte');
await p.click('.rap-resume'); await p.waitForSelector('[data-ecran="rapport"]'); // la carte des ventes ouvre le module Ventes depuis la session 11
const RAP = await p.evaluate(() => import('/v2/js/rapport.js').then(m => m.rapport()));
const ordre = await p.$$eval('.rap-ligne .abc', L => L.map(x => x.textContent));
const rangs = { A: 0, B: 1, C: 2, D: 3 };
ok(`ruptures probables triées A d'abord (${ordre.join(' ') || 'aucune rupture classée'})`, ordre.every((v, i) => i === 0 || rangs[v] >= rangs[ordre[i - 1]]));
ok('« Pour aller plus loin » mène à l\'affluence, l\'objectif et au classement', !!(await p.$('[data-ecran="rapport"] [data-action="affluence"]')) && !!(await p.$('[data-ecran="rapport"] [data-action="abc"]')));
console.log('   ruptures :', RAP.ruptures.length);

// --- Conseil d'achat : filtre A seulement
await p.evaluate(() => document.querySelector('[data-action="accueil"]').click()); await p.waitForSelector('.tuile');
await p.evaluate(() => document.querySelector('[data-mode="achat"]').click()); await p.waitForSelector('[data-action="conseil"]');
await p.click('[data-action="conseil"]'); await p.waitForSelector('[data-action="cons-four"]');
// le fournisseur qui a le plus de A
const four = await p.evaluate(() => Promise.all([import('/v2/js/abc.js'), import('/v2/js/donnees.js')]).then(([a, d]) => { const n = {}; for (const [e, o] of Object.entries(d.etat.produits)) if (a.classeDe(e) === 'A' && o.four) n[o.four] = (n[o.four] || 0) + 1; return Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0]; }));
const btnF = await p.$(`[data-action="cons-four"][data-f="${four}"]`) || await p.$('[data-action="cons-four"]');
await btnF.click(); await p.waitForSelector('[data-ecran="conseil"]');
if (await p.$('[data-action="cons-abc"]')) {
  const nTout = (await p.$$('.cons-ligne')).length;
  await p.click('[data-action="cons-abc"][data-k="A"]'); await p.waitForSelector('[data-ecran="conseil"]');
  const classes = await p.$$eval('.cons-ligne', L => L.map(x => x.querySelector('.abc')?.textContent || '-'));
  ok(`Conseil d'achat (${four}) : filtre « A seulement » ${classes.length} sur ${nTout}`, classes.every(x => x === 'A') && classes.length <= nTout);
  await p.screenshot({ path: OUT + '/9-conseil-A.png' });
  await p.click('[data-action="cons-abc"][data-k=""]');
} else ok('Conseil d\'achat : filtre A/B (export des 4 semaines nécessaire)', false);

// --- inventaire : priorité de recomptage
const tri = await p.evaluate(() => import('/v2/js/abc.js').then(m => { const c = m.classementABC().classes, L = Object.keys(c).filter(e => c[e].c).slice(0, 300).reverse().map(e => ({ e })); return m.trierParClasse(L).map(x => c[x.e].c); }));
ok('inventaire : écarts, loin de la référence et oublis triés A d\'abord (trierParClasse)', tri.every((v, i) => i === 0 || rangs[v] >= rangs[tri[i - 1]]));
ok('inventaire : le tri est branché sur les trois listes', /trierParClasse\(loin/.test(fs.readFileSync('v2/js/inv-gerant.js', 'utf8')) && /trierParClasse\(ecarts\)/.test(fs.readFileSync('v2/js/inv-gerant.js', 'utf8')) && /trierParClasse\(oubl\)/.test(fs.readFileSync('v2/js/inv-gerant.js', 'utf8')));

// --- une fois par jour, puis hors ligne
const nVJ = appels.filter(a => a === 'ventesJours').length, nH = appels.filter(a => a === 'heures').length;
await p.evaluate(() => import('/v2/js/abc.js').then(m => m.majABC()));
ok('classement : un seul calcul par jour', appels.filter(a => a === 'ventesJours').length === nVJ);
await c.setOffline(true); await p.reload(); await p.waitForSelector('.tuile');
await allerMagasin(); await p.click('[data-action="affluence"]'); await p.waitForSelector('.aff-grille');
await allerMagasin(); await p.click('[data-action="objectif"]'); await p.waitForSelector('.obj-table');
await allerMagasin(); await p.click('[data-action="abc"]'); await p.waitForSelector('.abc-legende');
ok('hors ligne : affluence, objectif et classement toujours là, sans nouvel appel', appels.filter(a => a === 'heures').length === nH && appels.filter(a => a === 'ventesJours').length === nVJ);
await c.setOffline(false);
console.log('violations :', violations, '| erreurs :', errs);
console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON');
await b.close();
