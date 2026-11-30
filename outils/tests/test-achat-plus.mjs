// Mode Achat amélioré (semaine 49, session 10) : règle de quantité (rythme des 4 dernières semaines contre les mêmes semaines à venir
// des 3 années d'avant), garde-fous (rupture, vraie baisse, produit nouveau, date limite), arrondi au carton, rythme par fournisseur
// et ce qu'il change, dormants et « à ne plus racheter » hors du Conseil (réaffichables), ruptures en tête, historique du prix d'achat,
// bandeau du Ramadan. Cas construits, puis l'appli sur les tickets réels (recoupés avec les lignes de tickets brutes), hors ligne.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { monDrive, violations } from './gas-mock.mjs';
import * as A from '../../v2/js/achat-calcul.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/achat-plus', NF = '/home/claude/nf525-test';
fs.mkdirSync(OUT, { recursive: true });
let echecs = 0;
const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };
const pleine = pg => pg.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('app'), ...document.querySelectorAll('.scr, .scr__corps')]) if (e) { e.style.height = 'auto'; e.style.maxHeight = 'none'; e.style.overflow = 'visible'; } });

// ---------- 1. cas construits ----------
{
  const P = A.periodesAchat('2026-11-30', '2026-11-27');
  ok(`13 périodes demandées au script (20 au plus) : ${P.length}`, P.length === 13);
  ok('mêmes dates en 2025, 2024, 2023, par semaine', P[0].du === '2025-11-30' && P[0].au === '2025-12-06' && P[3].au === '2025-12-27' && P[4].du === '2024-11-30' && P[8].du === '2023-11-30');
  ok('4 dernières semaines de l\'an dernier (vraie baisse)', P[12].du === '2025-10-31' && P[12].au === '2025-11-27');
  ok('29 février → 28 février', A.anMoins('2028-02-29', 1) === '2027-02-28');
  const an = (annee, s, x = {}) => ({ annee, du: `${annee}-11-30`, semaines: s, avant: true, ...x });
  // (b) plus haut que (a) : la plus haute des 3 années
  let b = A.besoin({ v28: 8, annees: [an(2025, [5, 5, 5, 5]), an(2024, [7, 1, 1, 1]), an(2023, [3, 3, 3, 3])], r1: 8, couv: 7 });
  ok(`2 par semaine, mêmes semaines 5 / 7 / 3 → ${b.qte} pris sur 2024 (« ${b.phrase} »)`, b.qte === 7 && b.choix === 'annee' && b.anneeB === 2024 && /pris sur les mêmes semaines de 2024/.test(b.phrase));
  b = A.besoin({ v28: 8, annees: [an(2025, [5, 5, 5, 5]), an(2024, [7, 1, 1, 1]), an(2023, [3, 3, 3, 3])], r1: 8, couv: 21 });
  ok(`toutes les 3 semaines : 6 (rythme) contre 15 / 9 / 9 → ${b.qte} sur 2025`, b.qte === 15 && b.anneeB === 2025);
  b = A.besoin({ v28: 40, annees: [an(2025, [5, 5, 5, 5])], r1: 40, couv: 7 });
  ok(`rythme plus haut que l'an dernier → ${b.qte} (« ${b.phrase} »)`, b.qte === 10 && b.choix === 'rythme' && /rythme des 4 dernières semaines/.test(b.phrase));
  ok('le détail des années est dit', b.raisons.some(r => /2025 : <b>5<\/b>/.test(r.html)));
  // rupture : rythme d'avant, (b) gardé
  b = A.besoin({ v28: 3, annees: [an(2025, [4, 4, 4, 4])], r1: 12, couv: 7, rupture: { depuis: '20261120', silence: 5, parJour: 1 } });
  ok(`rupture : rythme d'avant (7) pris, pas les 3 vendus (« ${b.phrase} »)`, b.qte === 7 && b.choix === 'rupture' && !b.baisse && b.raisons[0].html.includes('Rupture probable depuis le 20/11/2026'));
  // vraie baisse : (b) ignoré
  b = A.besoin({ v28: 4, annees: [an(2025, [10, 10, 10, 10])], r1: 40, couv: 7 });
  ok(`vraie baisse (4 contre 40 l'an dernier) : années d'avant ignorées → ${b.qte}`, b.qte === 1 && b.baisse && /ventes en baisse/.test(b.sansB));
  // produit nouveau : (a) seul
  b = A.besoin({ v28: 12, annees: [an(2025, [0, 0, 0, 0], { avant: false })], r1: 0, couv: 7, nouveau: true });
  ok(`produit nouveau : rythme seul → ${b.qte}`, b.qte === 3 && b.qb === null && /produit nouveau/.test(b.sansB));
  b = A.besoin({ v28: 12, annees: [an(2025, [9, 9, 9, 9], { avant: false })], r1: 0, couv: 7 });
  ok('année où le produit n\'existait pas : pas prise en compte', b.qte === 3 && b.detail[0].horsHistorique);
  // date limite
  b = A.besoin({ v28: 28, annees: [], couv: 28, dluo: 15 });
  ok(`date limite 15 jours, rythme 4 semaines : ${b.qte} au plus, « à prendre plus souvent »`, b.qte === 15 && b.limite && b.raisons.some(r => /à prendre plus souvent/.test(r.html)));
  // cartons
  b = A.besoin({ v28: 120, annees: [], couv: 7, lot: 12 });
  ok(`30 → ${b.carton.texte}`, b.qte === 36 && b.carton.texte === '3 cartons de 12 (36)');
  b = A.besoin({ v28: 20, annees: [], couv: 7, lot: 12 });
  ok(`5 avec des cartons de 12 : à l'unité, dit (« ${b.carton.alerte} »)`, b.qte === 5 && /prends à l'unité/.test(b.carton.alerte));
  b = A.besoin({ v28: 100, annees: [], couv: 7, lot: 12, dluo: 8 });
  ok(`25 avec des cartons de 12 et date limite 8 jours (28 au plus) : ${b.carton.texte} (${b.carton.arrondi})`, b.qte === 24 && /dépasseraient la date limite/.test(b.carton.arrondi));
  b = A.besoin({ v28: 48, annees: [], couv: 7, lot: 12 });
  ok(`12 pile : 1 carton de 12`, b.qte === 12 && b.carton.texte === '1 carton de 12 (12)');
  b = A.besoin({ v28: null, annees: [] });
  ok('sans aucune vente lue : rien d\'inventé', b.qte === 0 && b.aucun);
  // effet d'un rythme plus long
  const E = A.effetRythme([{ qte: 10 }, { qte: 5 }], [{ qte: 40 }, { qte: 15, limite: true, dluo: 15, couv: 28 }]);
  ok(`rythme allongé : ${E.avant} → ${E.apres} unités (+${E.enPlus}), 1 produit à date limite courte`, E.enPlus === 40 && E.courts.length === 1);
  // historique du prix d'achat
  const F = [{ date: '2026-10-01', sup: 'METRO', lignes: [['X', 6, 1.2, 12]] }, { date: '2026-11-20', sup: 'METRO', lignes: [['X', 6, 1.25, 12], ['Y', 1, null]] }, { date: '2026-11-02', sup: 'PROMOCASH', lignes: [['X', 2, 1.1, 0]] }, { date: '2026-09-01', sup: 'METRO', lignes: [['X', 1, 1.0]] }];
  const h = A.historiquePrix('X', F);
  ok(`3 derniers achats, du plus récent : ${h.map(x => x.date + ' ' + x.pu).join(', ')}`, h.length === 3 && h[0].pu === 1.25 && h[2].date === '2026-10-01');
  const d = A.derniereFacture('X', F);
  ok('dernière facture où il apparaît, et lot de la plus récente', d.der.date === '2026-11-20' && d.lot === 12 && A.historiquePrix('Y', F).length === 0);
}

// ---------- 2. l'appli, avec les tickets réels ----------
const { ctx, props } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE; ctx.installer(); ctx.passage15min();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const appels = [];
await c.route('https://script.google.com/**', async r => { const body = r.request().postData(); const j = JSON.parse(body); appels.push(j); const res = ctx.doPost({ postData: { contents: body } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="reglages"]'); await p.fill('#drv-url', 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec'); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]'); await p.click('[data-action="fin-reglages"]');
await p.waitForFunction(() => document.querySelector('.ventes-carte'), null, { timeout: 180000 });
await p.evaluate(() => import('/v2/js/drive.js').then(m => m.prendreExports({ forcer: true })));
await p.evaluate(() => Promise.all([import('/v2/js/rapport.js'), import('/v2/js/abc.js'), import('/v2/js/suivi.js')]).then(([r, a, s]) => r.majRapport({ forcer: true }).then(() => s.majIndex({ forcer: true })).then(() => a.majABC({ forcer: true }))));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.waitForFunction(() => import('/v2/js/achat.js').then(m => !!m.histoAchat()), null, { timeout: 120000, polling: 1000 });
const demande = appels.find(j => j.action === 'ventes' && (j.periodes || []).some(x => x.cle === 'A1s0'));
ok(`une requête « ventes » avec les 13 périodes des années d'avant (sans changer le script)`, demande && demande.periodes.length === 13);
const H = await p.evaluate(() => import('/v2/js/achat.js').then(m => m.histoAchat()));
ok(`périodes reçues : ${Object.keys(H.periodes).join(' ')}`, Object.keys(H.periodes).length === 13);

// recoupement avec les lignes de tickets brutes (champ 4 = code-barres, 16 = quantité mesure, 19 = date)
const brut = (du, au) => {
  const q = {}, d = du.replace(/-/g, ''), a = au.replace(/-/g, '');
  for (const m of new Set([d.slice(0, 6), a.slice(0, 6)])) {
    const f = `${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`; if (!fs.existsSync(f)) continue;
    for (const l of fs.readFileSync(f, 'latin1').split(/\r?\n/)) { const c = l.split(';'); if (c.length < 23) continue; const j = c[18].slice(0, 8); if (j < d || j > a) continue; q[c[3]] = (q[c[3]] || 0) + (parseFloat(c[15]) || 0); }
  }
  return q;
};
const P1 = H.periodes.A1s0, Q1 = brut(P1.du, P1.au);
const top = Object.entries(Q1).sort((a, b) => b[1] - a[1]).slice(0, 30);
const ecartMax = Math.max(...top.map(([e, q]) => Math.abs((P1.q[e] || 0) - q)));
ok(`semaine du ${P1.du} au ${P1.au} (l'an dernier) : 30 plus vendus identiques aux lignes brutes (écart max ${ecartMax.toFixed(3)})`, ecartMax < 0.01);
const P3 = H.periodes.A3s2, Q3 = brut(P3.du, P3.au), e3 = Object.keys(Q3).sort((a, b) => Q3[b] - Q3[a])[0];
ok(`2023 aussi (${P3.du} → ${P3.au}) : ${e3} ${Q3[e3]} = ${P3.q[e3]}`, Math.abs(Q3[e3] - P3.q[e3]) < 0.01);

// un produit Metro (ou du premier fournisseur) où l'an dernier dépasse le rythme
const choisi = await p.evaluate(() => Promise.all([import('/v2/js/donnees.js'), import('/v2/js/conseil.js'), import('/v2/js/achat.js')]).then(([d, c, a]) => {
  const L = Object.values(d.etat.produits).filter(o => o.four && c.categorie(o) && a.v28De(o.e) > 4).map(o => ({ o, b: a.besoinProduit(o, { v28: a.v28De(o.e), dluo: c.dluoDe(o) }) }));
  const x = L.find(y => y.b.choix === 'annee' && !y.b.dormant && !y.b.limite) || L[0];
  const r = L.find(y => y.b.choix === 'rythme' && !y.b.dormant);
  return { e: x.o.e, lib: x.o.lib, four: x.o.four, phrase: x.b.phrase, qte: x.b.qte, choix: x.b.choix, detail: x.b.detail, nAnnee: L.filter(y => y.b.choix === 'annee').length, nRythme: L.filter(y => y.b.choix === 'rythme').length, nRupture: L.filter(y => y.b.choix === 'rupture').length, nBaisse: L.filter(y => y.b.baisse).length, nNouveau: L.filter(y => y.b.nouveau).length, rythme: r && { e: r.o.e, phrase: r.b.phrase } };
}));
console.log(`   ${choisi.nAnnee} produits pris sur une année d'avant, ${choisi.nRythme} sur le rythme, ${choisi.nRupture} en rupture, ${choisi.nBaisse} en vraie baisse, ${choisi.nNouveau} nouveaux`);
console.log(`   produit : ${choisi.lib} (${choisi.four}) · ${choisi.phrase} · ${JSON.stringify(choisi.detail.map(d => [d.annee, d.q]))}`);
ok('des produits pris sur une année d\'avant et d\'autres sur le rythme', choisi.nAnnee > 0 && choisi.nRythme > 0);
// la quantité de l'année retenue = somme brute de la première semaine
const d0 = choisi.detail.find(d => d.q != null && String(d.annee) === choisi.phrase.match(/de (\d{4})/)?.[1]);
if (d0) { const Qb = brut(d0.du, d0.au); ok(`${d0.annee} : ${d0.q} = lignes brutes ${Qb[choisi.e] || 0}`, Math.abs((Qb[choisi.e] || 0) - d0.q) < 0.01); }

// la fiche Achat
await p.click('[data-action="mode"][data-mode="achat"]');
const ouvrirFiche = async e => {
  await p.waitForSelector('#rech'); await p.fill('#rech', e); await p.waitForSelector(`#rech-res [data-e="${e}"]`); await p.click(`#rech-res [data-e="${e}"]`);
  await p.waitForSelector('.achat__qte', { timeout: 10000 });
};
await ouvrirFiche(choisi.e); await p.waitForTimeout(900);
let fiche = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
ok(`fiche Achat : « ${choisi.phrase} »`, fiche.includes(choisi.phrase));
ok('fiche : les années d\'avant, le rythme du fournisseur, les derniers prix d\'achat', /années d'avant/.test(fiche) && /Tu passes chez .* chaque semaine/.test(fiche) && fiche.includes('Derniers prix d\'achat') && fiche.includes('Pas encore de facture lue'));
const qFiche = +(await p.textContent('[data-qte]'));
ok(`quantité de la fiche ${qFiche} = ${choisi.qte}`, qFiche === choisi.qte);
await pleine(p); await p.screenshot({ path: OUT + '/1-fiche-achat.png', fullPage: true });
await p.click('[data-action="ajouter"]'); await p.waitForTimeout(300);
const ligneListe = await p.evaluate(e => import('/v2/js/donnees.js').then(d => d.etat.liste.find(l => l.e === e)), choisi.e);
ok(`« Ajouter à ma liste » : raison « ${ligneListe && ligneListe.raison} »`, ligneListe && ligneListe.raison === choisi.phrase && !!(await p.$('.toast >> text=Annuler')));

// une facture lue avec un lot de 12 et un prix unitaire → carton et historique
await p.evaluate(e => import('/v2/js/achats-lus.js').then(async m => { await m.noterAchats('test-1', { nom: 'METRO test', sup: 'METRO', date: '2026-11-20', driveId: '', lignes: [[e, 24, 0.912, 12]] }); await m.noterAchats('test-2', { nom: 'METRO test 2', sup: 'METRO', date: '2026-10-12', driveId: '', lignes: [[e, 12, 0.88, 12]] }); }), choisi.e);
await p.click('[data-action="accueil"]'); await p.click('[data-action="mode"][data-mode="achat"]');
await ouvrirFiche(choisi.e); await p.waitForTimeout(900);
fiche = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
const qCarton = +(await p.textContent('[data-qte]'));
ok(`carton de 12 lu sur la facture : ${qCarton} (multiple de 12 ou à l'unité expliqué)`, (qCarton % 12 === 0 && /carton/.test(fiche)) || /prends à l'unité/.test(fiche));
ok('historique du prix : 20/11/2026 METRO 0,912 €, puis 12/10/2026 0,88 €', /20\/11\/2026 · METRO.*0,912 €.*12\/10\/2026 · METRO.*0,88 €/.test(fiche));
await pleine(p); await p.screenshot({ path: OUT + '/2-fiche-carton.png', fullPage: true });

// le Conseil d'achat
await p.click('[data-action="accueil"]'); await p.click('[data-action="mode"][data-mode="achat"]'); await p.click('[data-action="conseil"]'); await p.waitForSelector('[data-action="cons-four"]');
ok('liste des fournisseurs avec leur rythme', (await p.textContent('.scr__corps')).includes('chaque semaine'));
await p.click(`[data-action="cons-four"][data-f="${choisi.four}"]`); await p.waitForSelector('[data-ecran="conseil"]');
let txt = (await p.textContent('[data-ecran="conseil"]')).replace(/\s+/g, ' ');
ok('rythme du fournisseur au-dessus de la liste (4 choix)', (await p.$$('[data-action="cons-rythme"]')).length === 4 && txt.includes('Tu passes chez'));
ok('chaque ligne dit quel chiffre a été pris', (await p.$$eval('.cons-ligne .ligne__detail', L => L.filter(x => /pris sur|rythme d'avant/.test(x.textContent)).length)) > 0);
const lignes = await p.$$eval('.cons-ligne', L => L.map(x => ({ e: x.querySelector('[data-e]').dataset.e, tete: x.classList.contains('cons-ligne--tete'), abc: x.querySelector('.abc')?.textContent || '', q: +x.querySelector('.cons-qte b').textContent })));
const premierNonTete = lignes.findIndex(x => !x.tete);
ok(`ruptures et rayons vides en tête (${lignes.filter(x => x.tete).length}), puis les A`, lignes.slice(0, premierNonTete < 0 ? lignes.length : premierNonTete).every(x => x.tete) && lignes.slice(premierNonTete).every((x, i, L) => i === 0 || !(x.abc === 'A' && L[i - 1].abc !== 'A')));
const qConseil = lignes.find(x => x.e === choisi.e);
ok(`même quantité dans le Conseil que sur la fiche (${qConseil && qConseil.q})`, qConseil && qConseil.q === qCarton);
const exclus = await p.$('.cons-exclus');
if (exclus) {
  const n = +(await p.textContent('.cons-exclus summary')).match(/\((\d+)\)/)[1];
  const avant = lignes.length;
  await p.click('.cons-exclus summary'); await p.click('[data-action="cons-exclus"]'); await p.waitForTimeout(300);
  const apres = (await p.$$('.cons-ligne')).length;
  ok(`dormants et « à ne plus racheter » hors du Conseil (${n}), réaffichés à la demande (${avant} → ${apres} lignes)`, apres >= avant && (await p.textContent('[data-action="cons-exclus"]')).includes('cacher'));
  await p.click('.cons-exclus summary'); await p.click('[data-action="cons-exclus"]'); await p.waitForTimeout(300);
} else ok('aucun dormant chez ce fournisseur', true);
await pleine(p); await p.screenshot({ path: OUT + '/3-conseil.png', fullPage: true });
// allonger le rythme : ce que ça change
const sommeAvant = lignes.reduce((s, x) => s + x.q, 0);
await p.click('[data-action="cons-rythme"][data-n="4"]'); await p.waitForTimeout(600);
txt = (await p.textContent('[data-ecran="conseil"]')).replace(/\s+/g, ' ');
const m = txt.match(/toutes les 4 semaines au lieu de chaque semaine : (\d+) unités par passage au lieu de (\d+) \((\d+) de plus en stock\)/);
console.log('   ', m ? m[0] : txt.slice(0, 300));
ok('rythme allongé : unités en plus et produits à date limite courte', !!m && +m[1] > +m[2] && /date limite courte|unités par passage/.test(txt));
const sommeApres = await p.$$eval('.cons-ligne .cons-qte b', L => L.reduce((s, x) => s + +x.textContent, 0));
ok(`quantités plus grandes (${sommeAvant} → ${sommeApres})`, sommeApres > sommeAvant);
const r4 = await p.evaluate(f => import('/v2/js/achat.js').then(a => a.rythmeDe(f)), choisi.four);
ok('rythme gardé (réglage partagé « rythmes »)', r4 === 4 && (await p.evaluate(() => import('/v2/js/donnees.js').then(d => d.lire('reglages', {})))).rythmes);
await pleine(p); await p.screenshot({ path: OUT + '/4-rythme-4-semaines.png', fullPage: true });
await p.click('.toast >> text=Annuler'); await p.waitForTimeout(500);
ok('« Annuler » remet chaque semaine', (await p.evaluate(f => import('/v2/js/achat.js').then(a => a.rythmeDe(f)), choisi.four)) === 1);
// « Tout ajouter » : raisons
await p.click('[data-action="cons-tout"]'); await p.waitForTimeout(500);
const raisons = await p.evaluate(() => import('/v2/js/donnees.js').then(d => d.etat.liste.map(l => l.raison)));
ok(`« Tout ajouter » : chaque ligne dit son chiffre (${raisons[1]})`, raisons.length > 1 && raisons.every(r => /pris sur|rythme/.test(r)));
// cibles et texte
const petits = await p.evaluate(() => [...document.querySelectorAll('[data-ecran="conseil"] button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 48).map(x => x.textContent.trim()));
ok(`cibles de 48 px minimum ${petits.slice(0, 3).join(' | ')}`, !petits.length);
const petitTexte = await p.evaluate(() => [...document.querySelectorAll('[data-ecran="conseil"] *')].filter(x => x.childNodes.length && [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 18 && x.offsetParent).map(x => x.textContent.trim().slice(0, 30)));
ok(`texte de 18 px minimum ${petitTexte.slice(0, 3).join(' | ')}`, !petitTexte.length);
const deborde = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
ok('pas de débordement à 375 points', !deborde);

// bandeau du Ramadan (60 jours avant)
const ban = await p.evaluate(() => import('/v2/js/achat.js').then(a => a.bandeauRamadan({ prochain: { annee: 2027 }, dans: 30 })));
ok('bandeau « Le Ramadan 2027 commence dans 30 jours » avec le lien vers l\'écran Ramadan', /Ramadan 2027 commence dans 30 jours/.test(ban) && /data-action="ramadan"/.test(ban));
ok('pas de bandeau à 70 jours', (await p.evaluate(() => import('/v2/js/achat.js').then(a => a.bandeauRamadan({ prochain: { annee: 2027 }, dans: 70 })))) === '');

// hors ligne
await c.setOffline(true);
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
await p.click('[data-action="mode"][data-mode="achat"]'); await ouvrirFiche(choisi.e); await p.waitForTimeout(700);
ok('hors ligne : la fiche Achat garde les années d\'avant', (await p.textContent('.scr__corps')).includes('années d\'avant'));
await c.setOffline(false);

ok(`aucune violation Drive (${violations.join(', ')})`, !violations.length);
ok(`aucune erreur JavaScript (${errs.slice(0, 3).join(' | ')})`, !errs.length);
await b.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
process.exit(echecs ? 1 : 0);
