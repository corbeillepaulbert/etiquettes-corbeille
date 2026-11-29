// Semaine 49, partie 8 : étude des pertes sur les fruits et légumes (estimation).
// 1. Cas construits (sans navigateur) : nature des fichiers (facture, avoir, bon de livraison ignoré), numéro, section Metro,
//    lignes d'achat Agrifresh (kilos, pièces, avoir négatif, œufs écartés) et Metro (prix au kilo, colis), unité de la caisse,
//    fiche sûre ou pas (plusieurs fiches possibles, aucune), conversion kilos → sacs, étude complète sur des chiffres connus.
// 2. L'appli sur les vraies factures (Agrifresh et Metro de septembre à novembre 2026, dans un FACTURES ACHAT simulé en
//    lecture seule, avec un doublon, un bon de livraison et un relevé à ignorer) et les vrais tickets : banane, tomate et sac
//    d'oignons recoupés avec une lecture indépendante des PDF (pdftotext) et les lignes de tickets brutes ; seconde étude sans
//    relire les PDF ; hors ligne ; tailles ; mode invité.
// Données : /home/claude/data/factures/pertes/*.pdf (copiées de FACTURES ACHAT), /home/claude/nf525-test (tickets).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { monDrive, violations, fichier } from './gas-mock.mjs';
import * as C from '../../v2/js/pertes-calcul.js';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', OUT = '/home/claude/rendu/pertes', NF = '/home/claude/nf525-test', FAC = '/home/claude/data/factures/pertes';
fs.mkdirSync(OUT, { recursive: true });
let echecs = 0;
const ok = (t, c) => { if (!c) echecs++; console.log(c ? 'OK ' : 'ÉCHEC', t); };

// ---------- 1. cas construits ----------
{
  ok('nature : facture, avoir, bon de livraison / relevé / proforma ignorés', C.nature('2026-11-27_AGRIFRESH_FACTURE_Votre_facture_N_110576.pdf') === 'facture' && C.nature('2026-10-21_AGRIFRESH_AVOIR_Votre_facture_d_avoir_N_109202.pdf') === 'avoir'
    && C.nature('2026-11-26_AGRIFRESH_BL_Bon_de_livraison___132186.pdf') === '' && C.nature('2026-10-07_AGRIFRESH_RELEVE_CORBEILLE.pdf') === '' && C.nature('2026-06-03_AGRIFRESH_PROFORMA_19383.pdf') === '');
  ok('numéro : Agrifresh, duplicata, Metro', C.numero('2026-11-27_AGRIFRESH_FACTURE_Votre_facture_N_110576_-_X.pdf') === '110576' && C.numero('2025-01-03_AGRIFRESH_FACTURE_Votre_duplicata_de_facture_N_84303_-_X.pdf') === '84303'
    && C.numero('2026-11-14_ENVOYE PAR MOI_FACTURE_2026-11-13_METRO_FACTURE_0-0-052-0052-059195.pdf') === '0-0-052-0052-059195');
  const texte = 'A 1,00 1 1 1,00 B\n*** EPICERIE Total: 1,00\n20264048 0264044 RAISIN ITALIA C1 ITALIE 11,140 1 2 22,28 B\nPRIX AU KG OU AU LITRE: 2,228\n3439 0001 SALADE ICEBERG 0,900 1 6 5,40 B\n*** FRUITS ET LEGUMES Total: 27,68\n3606 BAN 18K X 23,220 1 2 46,44 B\n*** TRAITEUR Total: 46,44';
  const fl = C.lignesFruitsMetro(texte);
  ok(`section Metro : ${fl.length} lignes de fruits et légumes, la banane du rayon traiteur exclue`, fl.length === 3 && !fl.some(l => /BAN 18K/.test(l)));
  const cle = d => /RAISIN/.test(d) ? 'raisin' : /\bBAN\b|BANANE/.test(d) ? 'banane' : /OIGNON.*5 ?KG|SAC.*OIGNON/.test(d) ? 'oignon_jaune_sac5' : /SALADE/.test(d) ? 'salade' : /TOMATE|\bTOM\b/.test(d) ? 'tomate' : '';
  const m = C.lignesAchat({ sup: 'METRO', lines: [
    { des: 'RAISIN ITALIA C1 ITALIE', mt: 22.28, pu: 11.14, cands: [{ pu: 11.14 }, { pu: 2.228, kg: true }] },
    { des: 'SALADE ICEBERG', mt: 5.4, pu: 0.9 }, { des: 'BAN 18K X', mt: 46.44, pu: 23.22 }] }, texte, { cle });
  ok(`Metro : raisin 10 kg (22,28 € ÷ 2,228 €/kg), salade en 6 colis, banane hors section (${JSON.stringify(m.map(x => [x.des.slice(0, 6), x.q, x.u]))})`, m.length === 2 && m[0].q === 10 && m[0].u === 'kg' && m[1].u === 'colis' && m[1].q === 6);
  const ag = C.lignesAchat({ sup: 'AGRIFRESH', lines: [
    { des: 'BANANE DOLE DOLE', raw: 1.5, uv: 'k', mt: 29.1, e: 'BAN', fl: true }, { des: 'OEUFS FILME S', raw: 3.65, uv: 'p', mt: 146, fl: false },
    { des: 'AIL PELE 1 KG CARTON NOIR', raw: 7.8, uv: 'p', mt: 46.8, fl: true }] }, '', { cle });
  ok(`Agrifresh : banane 19,4 kg, ail 6 pièces, œufs écartés`, ag.length === 2 && ag[0].q === 19.4 && ag[0].u === 'kg' && ag[1].q === 6 && ag[1].u === 'p');
  const av = C.lignesAchat({ sup: 'AGRIFRESH', lines: [{ des: 'BANANE DEL MONTE', raw: 1.5, uv: 'k', mt: 27.75, fl: true }] }, '', { avoir: true, cle });
  ok('avoir : quantité et montant négatifs (−18,5 kg, −27,75 €)', av[0].q === -18.5 && av[0].mt === -27.75);
  const P = {
    BAN: { e: 'BAN', lib: 'BANANE', dep: 'FRUITS ET LEG. TAUX REDUIT' }, OIG: { e: 'OIG', lib: 'SAC 5KG OIGNON', dep: 'FRUITS ET LEG. TAUX REDUIT' },
    RB: { e: 'RB', lib: 'RAISIN BLANC', dep: 'FRUITS ET LEG. TAUX REDUIT' }, RN: { e: 'RN', lib: 'RAISIN NOIR', dep: 'FRUITS ET LEG. TAUX REDUIT' },
    CAJ: { e: 'CAJ', lib: 'NOIX DE CAJOU SEAU', dep: 'FRUITS ET LEG. TAUX REDUIT' }, DIV: { e: 'DIV', lib: 'FRUITS DIVERS AU KILO', dep: 'DIVERS 5,5 %' },
    SAL: { e: 'SAL', lib: 'SALADE ICEBERG', dep: 'FRUITS ET LEG. TAUX REDUIT' }, '2000000001012': { e: '2000000001012', lib: 'TOMATE', dep: 'FRUITS ET LEG. TAUX REDUIT' }
  };
  ok('fruits et légumes frais : sans les secs (cajou) ni les touches « divers »', C.estFLFrais(P.BAN) && !C.estFLFrais(P.CAJ) && !C.estFLFrais(P.DIV));
  ok('unité de la caisse : kilo (quantités décimales), sac de 5 kg, pièce, code 2… sans vente = kilo', C.uniteFiche(P.BAN, [1.234, 2]).u === 'kg' && C.uniteFiche(P.OIG, [1, 2]).u === 'sac' && C.uniteFiche(P.OIG, [1]).kg === 5 && C.uniteFiche(P.SAL, [1, 3]).u === 'p' && C.uniteFiche(P['2000000001012'], []).u === 'kg');
  const vendus = new Set(['BAN', 'RB', 'RN']);
  ok('fiche : celle du moteur si même produit', C.ficheDe({ cle: 'banane', e: 'BAN' }, P, vendus, cle).e === 'BAN');
  ok('fiche : la seule fiche de ce produit (Metro, sans code-barres connu)', C.ficheDe({ cle: 'banane', e: '' }, P, vendus, cle).e === 'BAN');
  const amb = C.ficheDe({ cle: 'raisin', e: '' }, P, vendus, cle);
  ok(`fiche : raisin blanc ou noir → rien de deviné (${amb.raison} : ${amb.cands})`, !amb.e && amb.raison === 'plusieurs fiches possibles' && amb.cands.length === 2);
  ok('fiche : nom non reconnu → rien', !C.ficheDe({ cle: '', e: 'BAN' }, P, vendus, cle).e);
  ok('fiche du moteur d\'un autre produit → pas prise', C.ficheDe({ cle: 'banane', e: 'RB' }, P, vendus, cle).e === 'BAN');
  ok('conversion : kilos → sacs de 5 kg ; pièces ↔ kilos refusé', C.convertir({ q: 75, u: 'kg' }, { u: 'sac', kg: 5 }) === 15 && C.convertir({ q: 6, u: 'p' }, { u: 'kg' }) === null && C.convertir({ q: 6, u: 'colis' }, { u: 'p' }) === null);
  // étude : 12 semaines finissant le vendredi 27/11/2026 → du lundi 07/09
  const per = C.periode('2026-11-27');
  ok(`période : ${per.du} → ${per.au} (12 semaines du lundi)`, per.du === '20260907' && per.au === '20261127');
  const jours = { '20260908': { BAN: [10.5, 23.1], OIG: [3, 13.5], DIV: [2.5, 7], CAJ: [1, 20], RB: [2.25, 7.8], RN: [1, 4.5] }, '20260915': { BAN: [9.5, 20.9], OIG: [9, 40.5] }, '20260901': { BAN: [100, 220] } };
  const factures = [
    { date: '2026-09-07', sup: 'AGRIFRESH', lignes: [{ des: 'BANANE', cle: 'banane', e: 'BAN', q: 30, u: 'kg', mt: 45 }, { des: 'OIGNON JAUNE 5 KG', cle: 'oignon_jaune_sac5', e: 'OIG', q: 75, u: 'kg', mt: 56.25 }, { des: 'RAISIN ITALIA', cle: 'raisin', e: '', q: 10, u: 'kg', mt: 22.28 }] },
    { date: '2026-09-14', sup: 'AGRIFRESH', avoir: true, lignes: [{ des: 'BANANE', cle: 'banane', e: 'BAN', q: -5, u: 'kg', mt: -7.5 }] },
    { date: '2026-09-15', sup: 'METRO', lignes: [{ des: 'SALADE ICEBERG', cle: 'salade', e: '', q: 6, u: 'colis', mt: 5.4 }] },
    { date: '2026-08-30', sup: 'AGRIFRESH', lignes: [{ des: 'BANANE', cle: 'banane', e: 'BAN', q: 500, u: 'kg', mt: 750 }] }
  ];
  const R = C.etude({ factures, jours, P, cle, au: '2026-11-27' });
  const b = R.produits.find(p => p.e === 'BAN'), o = R.produits.find(p => p.e === 'OIG');
  ok(`banane : acheté 25 kg (30 − avoir 5), vendu 20 kg, perte 5 kg = 7,50 € (${b.achete}, ${b.vendu}, ${b.perte}, ${b.perteEur} €, ${b.pct} %)`, b.achete === 25 && b.vendu === 20 && b.perte === 5 && b.perteEur === 7.5 && b.pct === 20);
  ok(`sac d'oignons : 75 kg = 15 sacs, 12 vendus, perte 3 sacs = 11,25 € (${o.achete}, ${o.vendu}, ${o.perteEur} €)`, o.unite === 'sac' && o.achete === 15 && o.vendu === 12 && o.perteEur === 11.25);
  ok('avant la période (30/08, 01/09) : ni achat ni vente comptés', b.achatEur === 37.5);
  ok(`raisin sans fiche sûre, salade en colis : listés à part (${R.sansFiche.length}, ${R.pasComparable.length})`, R.sansFiche.length === 1 && R.sansFiche[0].des === 'RAISIN ITALIA' && R.pasComparable.length === 1 && R.horsEtude.sansFiche === 22.28);
  ok(`vendus sans achat : raisins blanc et noir ; touches divers : 7 € et 2,5 kg ; cajou hors étude`, R.sansAchat.length === 2 && R.sansAchat[0].e === 'RB' && R.divers.ca === 7 && R.divers.kg === 2.5 && !R.produits.some(p => p.e === 'CAJ'));
  { const R2 = C.etude({ factures: [...factures, { date: '2026-09-20', sup: 'AGRIFRESH', lignes: [{ des: 'SALADE', cle: 'salade', e: 'SAL', q: 10, u: 'p', mt: 8 }] }], jours: { ...jours, '20260921': { SAL: [1, 2.4] } }, P, cle, au: '2026-11-27' });
    ok(`salade achetée 10, vendue 1 sous sa fiche (90 %) : « à vérifier », hors totaux (${R2.peuVendu.map(p => p.e)}, ${R2.totaux.peuVenduEur} €)`, R2.peuVendu.length === 1 && R2.peuVendu[0].e === 'SAL' && R2.totaux.perteEur === 18.75 && R2.totaux.peuVenduEur === 7.2); }
  ok(`total : achats 93,75 €, perte 18,75 € (20 %) ; top 2 : oignons puis banane`, R.totaux.achatEur === 93.75 && R.totaux.perteEur === 18.75 && R.totaux.pct === 20 && R.top.map(p => p.e).join() === 'OIG,BAN');
  ok(`semaine 1 : achats 101,25 €, vendu 10,5 kg × 1,5 + 3 × 3,75 → perte 74,25 € ; semaine 2 : avoir, perte négative`, R.semaines[0].achatEur === 101.25 && R.semaines[0].perteEur === 74.25 && R.semaines[1].perteEur < 0 && R.semaines.length === 12 && !R.semaines[10].partielle && R.semaines[11].partielle);
}

// ---------- 2. l'appli sur les vraies factures ----------
const { ctx, props, factures } = monDrive({ nf525: NF }); props.CLE_APPLI = CLE;
const an = factures._d[0];
// dossier 2026/METRO du Drive simulé (lecture seule) : on y range toutes les factures de l'étude
const metro = an._d.find(d => d.getName() === 'METRO');
metro._f.length = 0; // les deux faux PDF du Drive simulé
const PDF = fs.readdirSync(FAC).filter(f => /\.pdf$/.test(f)).sort();
let iM = 0; const nomsMetro = [];
for (const f of PDF) {
  const c = fs.readFileSync(`${FAC}/${f}`), d = f.slice(0, 10);
  if (/METRO/.test(f)) { const n = `0-0-052-0052-${String(40000 + ++iM).padStart(6, '0')}`; const nom = `2026-11-14_ENVOYE PAR MOI_FACTURE_${d}_METRO_FACTURE_${n}.pdf`; nomsMetro.push(nom); metro._f.push(fichier(nom, c, { ro: true })); }
  else { const n = f.match(/_(\d+)\.pdf$/)[1], k = /AVOIR/.test(f) ? 'AVOIR_Votre_facture_d_avoir' : 'FACTURE_Votre_facture'; metro._f.push(fichier(`${d}_AGRIFRESH_${k}_N_${n}_-_CORBEILLE_PAUL_BERT.pdf`, c, { ro: true })); }
}
// à ignorer : le bon de livraison (déjà dans la facture), un relevé, et la même facture Metro rangée deux fois
const bl = fs.readFileSync(`${FAC}/${PDF.find(f => /AGRIFRESH_FACTURE_110576/.test(f))}`);
metro._f.push(fichier('2026-11-26_AGRIFRESH_BL_Bon_de_livraison___132186_-_CORBEILLE_PAUL_BERT.pdf', bl, { ro: true }));
metro._f.push(fichier('2026-10-07_AGRIFRESH_RELEVE_CORBEILLE.pdf', bl, { ro: true }));
metro._f.push(fichier(nomsMetro.at(-1).replace('ENVOYE PAR MOI_FACTURE_', 'COPIE_'), fs.readFileSync(`${FAC}/${PDF.filter(f => /METRO/.test(f)).at(-1)}`), { ro: true }));
ctx.installer(); ctx.passage15min(); ctx.preparerJours(600000, true);

// lecture indépendante : pdftotext + lignes de tickets brutes
const per = C.periode(ctx.caJours().at(-1)[0]);
const txt = f => execFileSync('pdftotext', ['-layout', `${FAC}/${f}`, '-'], { encoding: 'utf8' });
const num = s => parseFloat(String(s).replace(',', '.'));
function acheteKg(reAgri, reMetro) {
  let kg = 0;
  for (const f of PDF) {
    const t = txt(f);
    if (/AGRIFRESH/.test(f)) {
      const dm = t.match(/Date\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/), d = `${dm[3]}${dm[2]}${dm[1]}`; if (d < per.du || d > per.au) continue;
      for (const l of t.split('\n')) { if (!reAgri.test(l)) continue; const m = l.match(/\sk\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+\d\s*$/); if (m) kg += Math.abs(num(m[2]) / num(m[1])) * (num(m[2]) < 0 || /AVOIR/.test(f) ? -1 : 1); }
    } else {
      const d = f.slice(0, 10).replace(/-/g, ''); if (d < per.du || d > per.au) continue;
      const L = t.split('\n'); let tampon = [];
      for (let i = 0; i < L.length; i++) {
        if (/^\s*\*\*\*/.test(L[i])) { if (/FRUITS ET LEGUMES/.test(L[i])) for (const j of tampon) { if (!reMetro.test(L[j])) continue; const mt = L[j].match(/(\d+,\d{2})\s+[AB]\s*(P)?\s*$/), pk = (L[j + 1] || '').match(/PRIX AU KG OU AU LITRE:\s*(\d+,\d+)/); if (mt && pk) kg += num(mt[1]) / num(pk[1]); } tampon = []; continue; }
        tampon.push(i);
      }
    }
  }
  return kg;
}
const lignes = m => new TextDecoder('windows-1252').decode(fs.readFileSync(`${NF}/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`)).split(/\r?\n/);
function vendu(e) { let q = 0; for (const m of ['202609', '202610', '202611']) for (const l of lignes(m)) { const c = l.split(';'); if (c.length < 20 || c[3] !== e) continue; const j = c[18].slice(0, 8); if (j >= per.du && j <= per.au) q += parseFloat(c[15]); } return q; }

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
const pleine = () => p.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('app'), ...document.querySelectorAll('.scr, .scr__corps')]) if (e) { e.style.height = 'auto'; e.style.maxHeight = 'none'; e.style.overflow = 'visible'; } document.querySelectorAll('details').forEach(d => d.open = true); });
const allerMagasin = async () => { await p.evaluate(() => document.querySelector('[data-action="accueil"]')?.click()); await p.waitForSelector('.tuile'); await p.evaluate(() => document.querySelector('[data-mode="magasin"]').click()); await p.waitForSelector('[data-action="pertes"]'); };

await allerMagasin();
ok('mode Magasin : ligne « Pertes fruits et légumes »', /Pertes fruits et légumes/.test(await p.textContent('[data-action="pertes"]')));
await p.click('[data-action="pertes"]'); await p.waitForSelector('[data-ecran="pertes"]');
ok('avant l\'étude : explication et « Lancer l\'étude », marqué « estimation »', /Lancer l'étude/.test(await p.textContent('.scr__bas')) && /estimation/.test(await p.textContent('.per-badge')));
await p.screenshot({ path: OUT + '-1-avant.png' });
let t0 = Date.now(), nF0 = appels.filter(a => a === 'facture').length;
await p.click('[data-action="per-lancer"]');
await p.waitForSelector('[data-per-prog]'); await p.waitForTimeout(1500);
console.log('   pendant :', (await p.textContent('[data-per-prog]')).trim());
await p.waitForSelector('.per-table', { timeout: 600000 });
const duree = Date.now() - t0, nPdf = appels.filter(a => a === 'facture').length - nF0;
const R = await p.evaluate(() => import('/v2/js/donnees.js').then(m => m.lire('pertesFL')));
const T = (await p.textContent('.scr__corps')).replace(/\s+/g, ' ');
console.log('   ', T.slice(0, 900));
// les fichiers nommés avant le début de la période (moins 4 jours de marge) ne sont pas demandés au Drive
const debut = C.decaler(per.du, -4), dansListe = f => f.slice(0, 10).replace(/-/g, '') >= debut;
const nAgri = PDF.filter(f => /AGRIFRESH/.test(f) && dansListe(f)).length, nMet = PDF.filter(f => /METRO/.test(f) && dansListe(f)).length;
ok(`${nPdf} PDF lus en ${Math.round(duree / 1000)} s : ${nAgri + nMet} factures, sans le bon de livraison, le relevé ni le doublon Metro`, nPdf === nAgri + nMet);
ok(`période ${R.du} → ${R.au} : ${R.factures.n} factures dans la période (${JSON.stringify(R.factures.fournisseurs)}), ${R.factures.avoirs} avoir`, R.du === per.du && R.au === per.au && R.factures.avoirs === 1 && R.factures.fournisseurs.AGRIFRESH >= 15 && R.factures.fournisseurs.METRO >= 10);
const recoupe = (e, nomP, reA, reM) => {
  const x = R.produits.find(q => q.e === e); if (!x) { ok(`${nomP} : rapproché`, false); return; }
  const kgA = acheteKg(reA, reM), q = vendu(e), div = x.unite === 'sac' ? x.kgSac : 1;
  ok(`${nomP} : acheté ${x.achete} ${x.unite} = ${Math.round(kgA * 10) / 10} kg lus par pdftotext${div > 1 ? ` ÷ ${div}` : ''}`, Math.abs(x.achete - kgA / div) < 0.6);
  ok(`${nomP} : vendu ${x.vendu} = ${Math.round(q * 10) / 10} dans les lignes de tickets brutes`, Math.abs(x.vendu - q) < 0.15);
  ok(`${nomP} : perte ${x.perte} × ${x.pa} € = ${x.perteEur} € (${x.pct} %)`, Math.abs(x.perteEur - x.perte * x.pa) < 1);
};
recoupe('2000000000923', 'banane', /^\s*BANANE/, /\sBAN\s/);
recoupe('2000000001012', 'tomate', /^\s*TOMATE/, /\sTOM\s/);
recoupe('3580281510070', 'sac de 5 kg d\'oignons', /^\s*OIGNON JAUNE 5 ?KG/, /OIGNON.*5 ?KG/);
ok(`top 10 : ${R.top.length} produits, du plus cher au moins cher`, R.top.length >= 3 && R.top.every((x, i) => !i || x.perteEur <= R.top[i - 1].perteEur));
ok(`total = somme des produits comparables (${R.totaux.perteEur} €), sans les « à vérifier » (${R.totaux.peuVenduEur} €) ni les « vendu plus qu'acheté »`, Math.abs(R.totaux.perteEur - R.produits.filter(x => x.groupe === 'ok').reduce((t, x) => t + (x.perteEur || 0), 0)) < 1 && R.produits.filter(x => x.groupe === 'peuVendu').every(x => x.pct > C.SEUILS.peuVendu));
console.log('   à vérifier :', R.peuVendu.map(x => `${x.lib} ${x.achete}/${x.vendu}${x.unite} ${x.achatEur}€`).join(' | '));
ok(`semaines : 12, total des semaines = total (${R.semaines.reduce((t, s) => t + s.perteEur, 0).toFixed(2)})`, R.semaines.length === 12 && Math.abs(R.semaines.reduce((t, s) => t + s.perteEur, 0) - R.totaux.perteEur) < 1);
ok(`rien de deviné : ${R.sansFiche.length} lignes sans fiche sûre, ${R.pasComparable.length} pas comparables, hors totaux`, Array.isArray(R.sansFiche) && R.produits.every(x => x.unite));
console.log("   top :", R.top.map(x => `${x.lib} ${x.achete}/${x.vendu}${x.unite} perte ${x.perte} = ${x.perteEur}€ (${x.pct} %)`).join(' | '));
console.log('   sans fiche :', R.sansFiche.slice(0, 12).map(l => `${l.des} (${l.raison})`).join(' | '));
console.log('   pas comparables :', R.pasComparable.slice(0, 8).map(l => `${l.des} ${l.u}→${l.uFiche}`).join(' | '));
console.log('   vendu plus qu\'acheté :', R.plusVendu.map(x => `${x.lib} ${x.achete}/${x.vendu}`).join(' | '));
console.log('   vendus sans achat :', R.sansAchat.slice(0, 8).map(x => `${x.lib} ${x.ca}€`).join(' | '), '| divers', JSON.stringify(R.divers));
ok('écran : bandeau « Estimation », semaine par semaine, top 10, listes à part', /Estimation\./.test(T) && /Semaine par semaine/.test(T) && /Les 10 plus grosses pertes/.test(T) && /Touches « divers »/.test(T));
const a = await petits(), tc = await cibles();
ok(`texte de 18 px minimum ${a.slice(0, 3).join(' ')}`, !a.length); ok(`cibles de 48 px minimum ${tc.slice(0, 3).join(' | ')}`, !tc.length);
await p.screenshot({ path: OUT + '-2-haut.png' }); await pleine(); await p.screenshot({ path: OUT + '-3-tout.png', fullPage: true });
// seconde étude : rien n'est relu
const n1 = appels.filter(x => x === 'facture').length;
await allerMagasin(); ok(`ligne du mode Magasin : « ${(await p.textContent('[data-action="pertes"] .ligne__detail')).trim()} »`, /estimés sur 12 semaines/.test(await p.textContent('[data-action="pertes"] .ligne__detail')));
await p.click('[data-action="pertes"]'); await p.click('[data-action="per-lancer"]'); await p.waitForSelector('.per-table', { timeout: 120000 });
ok(`seconde étude : aucun PDF relu (${appels.filter(x => x === 'facture').length - n1})`, appels.filter(x => x === 'facture').length === n1);
// hors ligne
await c.setOffline(true); await p.reload(); await p.waitForSelector('.tuile');
await allerMagasin(); await p.click('[data-action="pertes"]'); await p.waitForSelector('.per-table');
ok('hors ligne : la dernière étude reste lisible, « Refaire l\'étude » grisé', await p.$eval('[data-action="per-lancer"]', x => x.disabled));
await c.setOffline(false);
ok('mode invité : pertes refusées', /\|pertes\|per-\.\*/.test(fs.readFileSync('v2/js/app.js', 'utf8')));
ok('service worker : pertes.js et pertes-calcul.js en cache', /js\/pertes\.js/.test(fs.readFileSync('v2/sw.js', 'utf8')) && /js\/pertes-calcul\.js/.test(fs.readFileSync('v2/sw.js', 'utf8')));
console.log('violations :', violations, '| erreurs :', errs);
if (violations.length || errs.length) echecs++;
console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON');
await b.close();
