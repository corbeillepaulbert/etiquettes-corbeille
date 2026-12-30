// « Créés en caisse » (30/12/2026), sur les vraies données du magasin (hors du dépôt, voir LISEZMOI) : listes de produits du 11/11, 17/11 et
// 29/11/2026, tickets jusqu'au 28/12, index des premières ventes. 49 produits créés en caisse attendus (47 vendus, 2 jamais vendus), et pas les
// 6 fruits et légumes importés par PILOT ; même liste sur un téléphone neuf ; traitement, « Annuler », import relu par openpyxl, liste suivante, hors ligne.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations, fichier } from './gas-mock.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import * as C from '../../v2/js/crees-calcul.js';

const D = '/home/claude/data/', OUT = '/home/claude/rendu/crees'; fs.mkdirSync(OUT, { recursive: true });
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
let echecs = 0; const ok = (n, c, d = '') => { console.log((c ? 'OK  ' : 'ÉCHEC ') + n + (c || !d ? '' : ` → ${d}`)); if (!c) { echecs++; process.exitCode = 1; } };
const py = (code, ...a) => execFileSync('python3', ['-I', '-c', code, ...a], { maxBuffer: 1e8 }).toString();
const LIRE = "import openpyxl,json,sys\nR=list(openpyxl.load_workbook(sys.argv[1]).worksheets[0].iter_rows(values_only=True))\nprint(json.dumps(R,default=str))";
const codesDe = f => JSON.parse(py(LIRE, f)).slice(1).map(r => String(r[1] ?? '').trim()).filter(Boolean);
const INDEX = JSON.parse(fs.readFileSync(D + 'index-produits.json', 'utf8'));
const listes = { '2026-11-11': codesDe(D + 'produits-1111.xlsx'), '2026-11-17': codesDe(D + 'produits-1711.xlsx'), '2026-11-29': codesDe(D + 'produits-2911.xlsx') };
// Dépôt public : aucun produit du magasin n'est écrit ici. Les cas à vérifier sont choisis dans les données, d'après leurs propriétés.
const lignesDe = f => JSON.parse(py(LIRE, f)).slice(1).filter(r => r[1]);
const FICHES = new Map(lignesDe(D + 'produits-2911.xlsx').map(r => [C.cleCode(r[1]), { e: String(r[1]).trim(), lib: String(r[3] ?? '').trim(), dep: r[6], prix: +r[25] || null, base: 1 }]));

// ---------- 1. calcul seul ----------
const reg = ds => ds.reduce((R, d) => C.ajouterListe(R, { d, nom: 'liste ' + d, codes: listes[d] }), C.registreVide());
const cles = L => L.map(x => x.k).sort().join(' '), jm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const tout = reg(Object.keys(listes)), L49 = C.detecter({ registre: tout, index: INDEX.index, fiche: k => FICHES.get(k) || null });
const iso = j => `${j.slice(0, 4)}-${j.slice(4, 6)}-${j.slice(6)}`, nus = L => L.map(x => ({ ...x, o: null, e: null }));
ok(`49 produits trouvés (${L49.length})`, L49.length === 49);
ok('47 vendus et 2 jamais vendus', L49.filter(x => !x.premiere).length === 2 && L49.filter(x => x.premiere).length === 47);
const FL = Object.entries(INDEX.index).filter(([e, x]) => iso(x[0]) >= C.DEBUT && /^2000000/.test(e) && !listes['2026-11-11'].includes(e)).map(([e]) => e);
ok(`les ${FL.length} fruits et légumes importés par PILOT n'y sont pas`, FL.length === 6 && !L49.some(x => FL.includes(x.k)));
ok('l\'ordre d\'arrivée des listes ne change rien', cles(C.detecter({ registre: reg(['2026-11-29', '2026-11-11', '2026-11-17']), index: INDEX.index })) === cles(L49) && JSON.stringify(reg(['2026-11-29', '2026-11-11', '2026-11-17'])) === JSON.stringify(tout));
ok('deux téléphones qui ont lu des listes différentes : même registre après fusion', JSON.stringify(C.fusionRegistre(reg(['2026-11-11', '2026-11-29']), reg(['2026-11-17']))) === JSON.stringify(tout));
const de = k => L49.find(x => x.k === k);
const dans = (k, d) => listes[d].some(e => C.cleCode(e) === k), neuf29 = L49.filter(x => !dans(x.k, '2026-11-17') && dans(x.k, '2026-11-29')), tickets = L49.filter(x => !dans(x.k, '2026-11-29'));
const exacts = neuf29.filter(x => x.premiere && x.premiere <= '2026-11-29'), tard = neuf29.filter(x => x.premiere > '2026-11-29');
ok(`date exacte : ${exacts.length} vendus avant la liste du 29/11, absents de celle du 17/11`, exacts.length > 5 && exacts.every(x => C.texteDate(x) === `Créé le ${jm(x.premiere)}`));
ok(`fourchette : ${tard.length} vendus en décembre mais déjà dans la liste du 29/11`, tard.length > 5 && tard.every(x => C.texteDate(x) === 'Créé entre le 17/11 et le 29/11'));
ok('fourchette : jamais vendus', L49.filter(x => !x.premiere).every(x => C.texteDate(x) === 'Créé entre le 17/11 et le 29/11'));
ok(`ticket seulement (${tickets.length}) : créé le jour de la première vente`, tickets.length === 17 && tickets.every(x => C.texteDate(x) === `Créé le ${jm(x.premiere)}`));
const auj = C.detecter({ registre: reg(['2026-11-17']), index: INDEX.index });
console.log(`   avec la seule liste du 17/11 (le Drive au 30/12) : ${auj.length} produits`);
ok('avec la seule liste du 17/11 : rien de faux (tous parmi les 49)', auj.length > 0 && auj.every(x => de(x.k)));
const partielle = C.ajouterListe(tout, { d: '2026-12-20', nom: 'rayon seul', codes: listes['2026-11-29'].slice(0, 200) });
ok('une liste incomplète déposée : la détection ne bouge pas', JSON.stringify(nus(C.detecter({ registre: partielle, index: INDEX.index }))) === JSON.stringify(nus(L49)));
const seule = C.ajouterListe(C.ajouterListe(C.registreVide(), { d: '2026-11-16', nom: 'rayon', codes: listes['2026-11-11'].slice(0, 200) }), { d: '2026-11-17', nom: 'tout', codes: listes['2026-11-17'] });
ok('une liste incomplète avant la première complète : pas 3 500 fausses créations', C.detecter({ registre: seule, index: INDEX.index }).length === auj.length);
const dates = [['PRODUITS STOREPOS 17_11_26.xlsx', '2026-11-17'], ['tous les produits 29 11 26.xlsx', '2026-11-29'], ['08-11-2026_20-46_export_catalogue.xlsx', '2026-11-08'], ['produits 2026-12-30.xlsx', '2026-12-30'], ['produits.xlsx', '2026-12-02'], ['tous 45 13 26.xlsx', '2026-12-02'], ['tous 30 12 27.xlsx', '2026-12-02']];
for (const [n, d] of dates) ok(`date de « ${n} » : ${d}`, C.dateListe(n, n.startsWith('produits.') || n.startsWith('tous 4') || n.startsWith('tous 30') ? '2026-12-02T10:00:00' : '2026-12-31T10:00:00') === d);
ok('doublons : fautes de frappe oui, contenances différentes non', C.nomsProches('LESIVE LIQIDE', 'LESIVE LIQUIDE') && C.nomsProches('POIS CHICHE', 'POIS  CHICHE') && !C.nomsProches('JUS POMME 1L', 'JUS POMME 2L') && !C.nomsProches('CAFE', 'CAFÉ'));
ok('noms : « T », « 1 », vide', C.etatNom('T') === 'illisible' && C.etatNom('1') === 'illisible' && C.etatNom(' ') === 'vide' && C.etatNom('CAFE') === 'court' && !C.etatNom('POIS CHICHES'));

// les rôles : un produit pour chaque situation
const avecFiche = L49.filter(x => x.o), dbls = C.doublons(avecFiche, {});
const NIG = [...exacts].filter(x => C.etatNom(x.o.lib) === 'court' && x.o.prix && !dbls.has(x.k) && C.voisines(x.k, Object.fromEntries([...FICHES.values()].map(o => [o.e, o])), 1, new Set(L49.map(y => y.k))).length)[0].k; // un seul mot, fiche voisine connue
const SUC = avecFiche.find(x => dbls.has(x.k) && !C.etatNom(x.o.lib)).k, SUC2 = dbls.get(SUC)[0].e; // doublon probable
const UN = avecFiche.find(x => C.etatNom(x.o.lib) === 'illisible').k;                               // nom d'un caractère
const SLIM = avecFiche.find(x => !C.etatNom(x.o.lib) && /\d ?(L|G|KG|CL)\b/.test(x.o.lib) && x.o.prix).k; // nom déjà correct
const brut = {}, nomTicket = {}; for (const m of ['202611', '202612']) for (const l of new TextDecoder('windows-1252').decode(fs.readFileSync(`/home/claude/nf525-test/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`)).split(/\r?\n/)) { const x = l.split(';'); if (x.length < 23 || x[18].slice(0, 8) < '20261115') continue; const k = C.cleCode(x[3]); (brut[k] = brut[k] || [0, 0]); brut[k][0] += +x[15]; brut[k][1] += +x[14]; nomTicket[k] = x[5].trim(); }
const T5 = tickets.find(x => nomTicket[x.k] && nomTicket[x.k].length === 1).k, VIDE = tickets.find(x => !nomTicket[x.k]).k, fr2 = n => n.toFixed(2).replace('.', ','), moyen = k => brut[k][1] / brut[k][0];
const depart = k => FICHES.get(k);

// ---------- 2. l'appli ----------
const drive = monDrive({ nf525: '/home/claude/nf525-test', produits: D + 'produits-1711.xlsx', ventes: D + 'ventes-vide.xlsx' }), { ctx, props, appli, metro } = drive;
props.CLE_APPLI = CLE; ctx.installer(); ctx.preparerTout(6e5);
const V2 = appli._d.find(d => d.getName() === 'APPLI V2'), EXP = appli._d.find(d => d.getName() === 'EXPORTS STOREPOS');
V2.getFilesByName('index-produits.json').next().setContent(JSON.stringify(INDEX)); // l'index complet, depuis juillet 2022
EXP._f.length = 0;
const poser = (nom, f, jour) => EXP._f.push(fichier(nom, fs.readFileSync(f), { ro: true, cree: new Date(jour + 'T12:15:00') }));
poser('tous les produits 11 11 26.xlsx', D + 'produits-1111.xlsx', '2026-11-11'); poser('PRODUITS STOREPOS 17_11_26.xlsx', D + 'produits-1711.xlsx', '2026-11-17'); poser('tous les produits 29 11 26.xlsx', D + 'produits-2911.xlsx', '2026-11-29');
const FACTURE = D + 'factures/metro-2026-08-15.pdf', avecFacture = fs.existsSync(FACTURE); // une vraie facture Metro, facultative (LISEZMOI)
if (avecFacture) { metro._f.length = 0; metro._f.push(fichier('2026-12-12_METRO_FACTURE_1.pdf', fs.readFileSync(FACTURE), { ro: true })); }
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errs = [];
async function telephone(nom, w, h) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => { const nig = r.request().url().includes(NIG); return r.fulfill({ status: nig ? 200 : 404, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(nig ? { status: 1, product: { product_name_fr: 'Autre exemple', brands: 'Exemple', quantity: '100 g' } } : { status: 0 }) }); });
  await c.addInitScript(() => { const f = () => { const s = document.createElement('style'); s.textContent = '@layer safari{button,select,input,textarea{color:#007aff}}'; document.head.prepend(s); }; document.head ? f() : document.addEventListener('DOMContentLoaded', f); }); // Safari écrit les boutons en bleu si rien n'est dit (iphone.mjs)
  const p = await c.newPage(); p.ctx = c; p.on('pageerror', e => errs.push(`${nom} : ${e.message}`)); p.on('console', m => { if (/\[V2\/Crees\]/.test(m.text())) console.log('   ' + nom + ' ' + m.text()); });
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
  await p.click('[data-action="reglages"]'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('[data-action="relier"]'); await p.waitForSelector('[data-action="delier"]');
  await p.fill('#nom-app', nom); await p.click('[data-action="fin-reglages"]');
  await p.waitForFunction(() => import('/v2/js/crees.js').then(m => m.infoListes().pret && m.ventesDe({ k: 'x' })), null, { timeout: 180000, polling: 700 });
  await p.evaluate(() => import('/v2/js/donnees.js').then(d => d.ecrire('decouverteVue', true)));
  await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.toast-zone').forEach(x => x.remove()));
  return p;
}
const act = (p, a, d = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [a, d]);
const etatCrees = p => p.evaluate(() => Promise.all([import('/v2/js/crees.js'), import('/v2/js/crees-calcul.js')]).then(([m, c]) => { const g = m.listeCrees(), f = x => `${x.k}|${x.e}|${c.texteDate(x)}|${x.o ? x.o.lib : '-'}`; return { tous: g.tous.map(f), faire: g.faire.map(x => x.k), prets: g.prets.map(x => x.k), traites: g.traites.map(x => x.k), ecartes: g.ecartes.map(x => x.k) }; }));
const sync = p => p.evaluate(async () => { const s = await import('/v2/js/synchro.js'); for (let i = 0; i < 20; i++) { const r = await s.synchroniser(); if (r.ok) break; await new Promise(z => setTimeout(z, 300)); } await (await import('/v2/js/crees.js')).synchroniserStatuts(); });
const texte = async (p, s = '.scr__corps') => (await p.textContent(s)).replace(/\s+/g, ' ').trim();
const annuler = async p => { await p.click('.toast button'); await p.waitForTimeout(500); };
const controleTailles = (p, ecran) => p.evaluate(e => {
  const z = document.querySelector(`[data-ecran="${e}"]`), vis = x => x.offsetParent && getComputedStyle(x).visibility !== 'hidden';
  return { petits: [...z.querySelectorAll('.scr__corps *, .scr__bas *')].filter(x => vis(x) && [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 18).map(x => x.className + ':' + x.textContent.slice(0, 20)),
    cibles: [...z.querySelectorAll('button, select, input:not([type=checkbox]), summary, label.msg-case')].filter(x => vis(x) && x.getBoundingClientRect().height < 47.5).map(x => x.textContent.trim().slice(0, 30) + ' ' + Math.round(x.getBoundingClientRect().height)),
    bleu: [...z.querySelectorAll('*')].filter(x => vis(x) && getComputedStyle(x).color === 'rgb(0, 122, 255)').map(x => x.className), tasse: [...z.querySelectorAll('.scr__corps *')].filter(x => vis(x) && !x.closest('svg') && getComputedStyle(x).display !== 'inline' && getComputedStyle(x).overflowY === 'visible' && x.scrollHeight > x.clientHeight + 6).map(x => x.className + ':' + x.textContent.slice(0, 20)),
    deborde: [...z.querySelectorAll('.scr__corps *, .scr__bas *')].filter(x => vis(x) && x.getBoundingClientRect().right > innerWidth + 1).map(x => x.className + ':' + x.textContent.slice(0, 20)) };
}, ecran);
const tailles = async (p, ecran, n) => { const t = await controleTailles(p, ecran); ok(`${n} : 18 px, 48 px, rien en bleu, de tassé ou qui déborde`, !t.bleu.length && !t.tasse.length && !t.petits.length && !t.cibles.length && !t.deborde.length, JSON.stringify(t).slice(0, 400)); };

const A = await telephone('Moi', 402, 874);
const e1 = await etatCrees(A);
ok(`l'appli trouve les 49 (${e1.faire.length} à traiter)`, e1.faire.length === 49 && [...e1.faire].sort().join(' ') === cles(L49));
await act(A, 'accueil'); await A.waitForSelector('.cre-resume');
ok(`accueil : « ${await texte(A, '.cre-resume .ligne__titre')} »`, /^49 produits créés en caisse$/.test(await texte(A, '.cre-resume .ligne__titre')));
await A.screenshot({ path: OUT + '/accueil-402.png' });
const N = await telephone('Papa', 375, 812), e2 = await etatCrees(N);
ok('téléphone neuf : exactement la même liste, mêmes dates, mêmes noms', JSON.stringify(e2.tous) === JSON.stringify(e1.tous));
await act(N, 'rapport'); await N.waitForSelector('[data-ecran="rapport"]');
ok('rapport du matin : la ligne « créés en caisse »', !!(await N.$('[data-ecran="rapport"] .cre-resume')));

await A.click('.cre-resume'); await A.waitForSelector('[data-ecran="crees"]');
let t = await texte(A);
ok('noms tapés en caisse affichés tels quels', L49.slice(0, 30).filter(x => x.o && x.o.lib).every(x => t.includes(x.o.lib.replace(/\s+/g, ' '))));
ok(`bandeau : ${/Dépose une liste[^?]*pas encore\./.exec(t)?.[0]}`, /Dépose une liste de produits récente pour compléter ces fiches\. La dernière est du 29\/11\/2026\. 17 produits n'y sont pas encore\./.test(t));
const carteDe = (p, k) => p.$eval(`.cre-carte[data-k="${k}"]`, e => e.textContent.replace(/\s+/g, ' ').trim());
await act(A, 'cre-plus'); await A.waitForTimeout(300);
ok('doublon probable signalé, avec le code de l\'autre', new RegExp(`Doublon possible.*Ressemble à .*\\(${SUC2}\\)`).test(await carteDe(A, SUC)), await carteDe(A, SUC));
// quantité et CA recoupés avec les lignes de tickets brutes
const ventesApp = await A.evaluate(() => import('/v2/js/crees.js').then(m => m.listeCrees().tous.map(x => [x.k, m.ventesDe(x)])));
ok('vendus et CA de chaque produit = lignes de tickets brutes', ventesApp.every(([k, v]) => Math.abs(v.q - (brut[k] || [0])[0]) < 0.01 && Math.abs(v.ca - (brut[k] || [0, 0])[1]) < 0.02));
console.log('   ' + await carteDe(A, UN)); console.log('   ' + await carteDe(A, T5));
ok('nom d\'un seul caractère mis en évidence', /Nom illisible/.test(await carteDe(A, UN)) && !!(await A.$(`.cre-carte--fort[data-k="${UN}"]`)));
ok('fiche vue seulement dans les tickets : nom pas inventé, montant payé et non « prix »', /Nom pas encore reçu/.test(await carteDe(A, T5)) && (await carteDe(A, T5)).includes(`payé ${fr2(moyen(T5))}`));
await tailles(A, 'crees', 'liste, 402 points');
await A.evaluate(() => { document.querySelector('.scr__corps').scrollTop = 0; }); await A.screenshot({ path: OUT + '/liste-402.png' });
await A.evaluate(k => document.querySelector(`.cre-carte[data-k="${k}"]`).scrollIntoView({ block: 'center' }), UN); await A.screenshot({ path: OUT + '/liste-402-bas.png' });
await act(A, 'accueil'); await A.waitForSelector('.tuile'); ok('déjà vus : la ligne reste, sans « nouveau »', /^49 produits créés en caisse$/.test(await texte(A, '.cre-resume .ligne__titre')));

// ---------- 3. traiter ----------
if (avecFacture) {
  await A.evaluate(() => import('/v2/js/drive.js').then(m => m.rafraichirMaintenant())); await A.evaluate(() => { }); await A.reload(); await A.waitForSelector('.cre-resume'); await A.waitForTimeout(2500);
  await act(A, 'crees'); await A.waitForSelector('[data-action="cre-factures"]'); await A.click('[data-action="cre-factures"]'); await A.waitForSelector('.toast', { timeout: 60000 });
  const lus = await A.evaluate(() => import('/v2/js/donnees.js').then(m => m.lire('codesFactures', {}))), n = Object.keys(lus).length;
  console.log('   ' + await texte(A, '.toast') + ` · ${n} codes lus`, JSON.stringify(Object.entries(lus).slice(0, 2)));
  ok('« Chercher les prix d\'achat » : la facture Metro est lue une fois, ses codes sont gardés', n >= 5 && Object.values(lus).every(x => x.des && x.sup === 'METRO') && !(await A.$('[data-action="cre-factures"]')), JSON.stringify([n, Object.values(lus).filter(x => !x.des || x.sup !== 'METRO'), await A.$eval('[data-action="cre-factures"]', e => e.textContent).catch(() => 'bouton parti')]));
}
await A.evaluate(k => import('/v2/js/achats-lus.js').then(m => m.retenirCodes({ sup: 'METRO', date: '2026-12-12', lines: [{ code: k, des: 'PRODUIT EXEMPLE 100G', pu: 0.10 }] })), NIG);
await act(A, 'crees'); await A.waitForSelector('[data-ecran="crees"]'); await act(A, 'cre-ouvrir', { k: NIG }); await A.waitForSelector('#cre-nom');
await A.waitForFunction(() => /OpenFoodFacts/.test(document.querySelector('[data-cre-props]').textContent) && !/Je cherche/.test(document.querySelector('[data-cre-props]').textContent));
const props1 = await A.$$eval('.cre-prop', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim())); console.log('   propositions :', props1.join(' | '));
ok('propositions de nom : facture, OpenFoodFacts, fiche voisine', /^Facture METRO du 12\/12/.test(props1[0]) && props1.some(x => /^OpenFoodFacts/.test(x)) && props1.some(x => /^Fiche voisine/.test(x)));
ok('fournisseur et prix d\'achat proposés depuis la facture', await A.inputValue('#cre-four') === 'METRO' && await A.isChecked('#cre-pa') && /0,10/.test(await texte(A)));
ok('département de la caisse et TVA', await A.inputValue('#cre-dep') === depart(NIG).dep && /TVA 5,5 %/.test(await texte(A)));
await tailles(A, 'cree-fiche', 'traiter, 402 points'); await A.screenshot({ path: OUT + '/traiter-402.png' }); await A.screenshot({ path: OUT + '/traiter-402-entier.png' });
await A.click('.cre-prop >> nth=0'); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast'); 
ok('« Enregistrer et passer au suivant » : un autre produit est ouvert', !(await texte(A, '.cre-tete')).includes(NIG) && (await etatCrees(A)).prets.join() === NIG);
await annuler(A); ok('« Annuler » : le produit revient à traiter, sa saisie est gardée', (await etatCrees(A)).prets.length === 0 && (await texte(A, '.cre-tete')).includes(NIG) && await A.inputValue('#cre-nom') === 'PRODUIT EXEMPLE 100G');
await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast');
// changement de département (TVA 20 %) et de prix
await act(A, 'cre-ouvrir', { k: UN }); await A.waitForSelector('#cre-nom'); await A.fill('#cre-nom', '1'); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.bandeau--erreur');
ok('nom d\'un caractère refusé', /vrai nom/.test(await texte(A, '.bandeau--erreur')));
await A.fill('#cre-nom', 'briquet decor'); await A.selectOption('#cre-dep', 'BAZAR TAUX NORMAL'); await A.fill('#cre-prix', '1,80'); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast');
// fiche vue seulement dans les tickets : complétée, mais bloquée
await act(A, 'cre-ouvrir', { k: T5 }); await A.waitForSelector('#cre-nom'); ok('avertissement : pas encore dans la liste de produits', /n'est pas encore dans la liste de produits du 29\/11\/2026/.test(await texte(A)));
await A.fill('#cre-nom', 'THE VERT 500G'); await A.screenshot({ path: OUT + '/traiter-bloque-402.png' }); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast');
// une fiche sans rien à changer, et un produit écarté
await act(A, 'cre-ouvrir', { k: SLIM }); await A.waitForSelector('#cre-nom'); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast');
ok('rien à changer : rangé dans Traités sans import', (await etatCrees(A)).traites.join() === SLIM);
await act(A, 'cre-ouvrir', { k: SUC }); await A.waitForSelector('#cre-nom'); await A.click('[data-action="cre-ecarter"]'); await A.waitForSelector('.toast'); ok('« Ce n\'est pas une création de caisse »', (await etatCrees(A)).ecartes.join() === SUC);
await annuler(A); ok('« Annuler » l\'écart', (await etatCrees(A)).ecartes.length === 0);
await A.click('[data-action="cre-ecarter"]'); await A.waitForTimeout(400);
await act(A, 'crees'); await A.waitForSelector('.cre-prets'); t = await texte(A, '.cre-prets'); console.log('   ' + t);
ok('liste : 3 complétés, 2 prêts, 1 bloqué et pourquoi', /3 produits complétés/.test(t) && /2 prêts/.test(t) && /Bloqué : sa fiche n'est pas encore/.test(t));

// ---------- 4. fichier d'import ----------
const avantFiche = await A.evaluate(e => import('/v2/js/donnees.js').then(d => d.etat.produits[e]), NIG);
await A.click('[data-action="fac-fichiers"]'); await A.waitForSelector('[data-action="fac-creer-import"]'); console.log('   ' + (await texte(A)).slice(0, 420));
await A.screenshot({ path: OUT + '/fichier-402.png' });
await A.click('[data-action="fac-creer-import"]'); await A.waitForSelector('[data-action="fac-partager"]');
await annuler(A); ok('« Annuler » le fichier : tout revient en attente', (await etatCrees(A)).prets.length === 3 && (await A.evaluate(e => import('/v2/js/donnees.js').then(d => d.etat.produits[e].lib), NIG)) === avantFiche.lib);
await A.click('[data-action="fac-creer-import"]'); await A.waitForSelector('[data-action="fac-partager"]');
await A.evaluate(() => { navigator.canShare = () => false; });
const [dl] = await Promise.all([A.waitForEvent('download'), A.click('[data-action="fac-partager"]')]); await dl.saveAs(OUT + '/import.xlsx');
const X = JSON.parse(py(LIRE, OUT + '/import.xlsx')), lig = Object.fromEntries(X.slice(1).map(r => [r[0], r]));
console.log('   ' + X.slice(1).map(r => r.map(v => v ?? '').join(';')).join('\n   '));
ok('import : 25 colonnes, 2 lignes, codes en texte', X[0].length === 25 && X.length === 3 && Object.keys(lig).sort().join() === [NIG, UN].sort().join() && X.slice(1).every(r => typeof r[0] === 'string'));
ok('contrôle EAN = 1, stock vide, département, TVA et famille présents', X.slice(1).every(r => r[1] === 1 && r[12] == null && r[4] > 0 && r[11] > 0 && r[5] === 9999));
ok('fiche complétée : nom, METRO = 3, achat 0,10 de la facture, vente de la caisse', lig[NIG][3] === 'PRODUIT EXEMPLE 100G' && lig[NIG][13] === 3 && lig[NIG][9] === 0.1 && lig[NIG][10] === avantFiche.prix && lig[NIG][4] === 11 && lig[NIG][11] === 1);
ok('nom d\'un caractère : BAZAR TAUX NORMAL (34), TVA 2, vente 1,80, prix d\'achat laissé vide', lig[UN][3] === 'BRIQUET DECOR' && lig[UN][4] === 34 && lig[UN][11] === 2 && lig[UN][10] === 1.8 && lig[UN][9] == null);
ok('ligne bloquée absente du fichier', !lig[T5] && !Object.keys(lig).some(e => e.includes(T5)));
const e3 = await etatCrees(A);
ok('après l\'import : Traités', [NIG, SLIM, UN].every(k => e3.traites.includes(k)) && e3.prets.join() === T5);
await act(A, 'etiq-refaire-voir'); t = await texte(A); ok('étiquettes dans « À refaire », au nouveau nom', /PRODUIT EXEMPLE 100 ?G ?Fiche créée en caisse, complétée/i.test(t), t.slice(0, 300) + ' … ' + t.slice(t.indexOf('PRODUIT'), t.indexOf('PRODUIT') + 80));
await act(A, 'crees'); await act(A, 'cre-vue', { v: 'faits' }); await A.waitForTimeout(300); await A.screenshot({ path: OUT + '/traites-402.png' });

// ---------- 5. l'autre téléphone ----------
await sync(A); await A.waitForTimeout(1200); await sync(N); const e4 = await etatCrees(N);
ok('statuts partagés : mêmes listes sur l\'autre téléphone', JSON.stringify([e4.faire, e4.prets, e4.traites, e4.ecartes]) === JSON.stringify([e3.faire, e3.prets, e3.traites, e3.ecartes]));
ok('l\'autre téléphone a déjà le nouveau nom pour les étiquettes', (await N.evaluate(e => import('/v2/js/donnees.js').then(d => d.etat.produits[e].lib), NIG)) === 'PRODUIT EXEMPLE 100G');
await act(N, 'crees'); await N.waitForSelector('[data-ecran="crees"]'); await tailles(N, 'crees', 'liste, 375 points'); await N.screenshot({ path: OUT + '/liste-375.png' });
await act(N, 'cre-ouvrir', { k: SUC2.replace(/^0+/, '') }); await N.waitForSelector('#cre-nom'); await N.waitForTimeout(700); await tailles(N, 'cree-fiche', 'traiter, 375 points'); await N.screenshot({ path: OUT + '/traiter-375.png' });
await N.evaluate(() => { document.querySelector('.scr__corps').scrollTop = 9999; }); await N.screenshot({ path: OUT + '/traiter-375-bas.png' });

// ---------- 6. fiches créées par PILOT, puis une nouvelle liste déposée ----------
const PIL = '3000000000984', NEUF = '3000000000991';
await A.evaluate(async c => { const m = await import('/v2/js/crees.js'); await m.noterCreesParPilot([c]); }, PIL); await A.waitForTimeout(1500);
py(`import openpyxl,json,sys
src,dst,idx,lignes,pil,neuf=sys.argv[1:7]
w=openpyxl.load_workbook(src); s=w.active; vus={str(r[1].value).strip() for r in s.iter_rows(min_row=2)}
noms={}
for f in lignes.split('|'):
    for l in open(f,encoding='cp1252'):
        c=l.split(';')
        if len(c)>=23: noms[c[3]]=(c[5],float(c[10])/max(1,float(c[6]) or 1))
mod=[c.value for c in s[2]]
def aj(e,lib,p):
    r=[None]*len(mod); r[0]=1; r[1]=e; r[3]=lib or None; r[4]=1; r[5]=5.5; r[6]='EPICERIE TAUX REDUIT'; r[7]='CREATION CAISSE'; r[25]=p; s.append(r)
for e in json.loads(idx):
    if e not in vus: aj(e,*noms[e])
aj(pil,'FICHE CREEE PAR PILOT 1L',0.6); aj(neuf,'FICHE FRAICHE 33CL',1.2)
w.save(dst)`, D + 'produits-2911.xlsx', D + 'produits-3012-test.xlsx', JSON.stringify(L49.filter(x => !x.listee).map(x => x.e)), ['202611', '202612'].map(m => `/home/claude/nf525-test/LIGNES_PAR_MOIS/LIGNES_TICKETS_${m}.txt`).join('|'), PIL, NEUF);
poser('tous les produits 30 12 26.xlsx', D + 'produits-3012-test.xlsx', '2026-12-30');
for (const p of [A, N]) { await p.evaluate(async () => { const d = await import('/v2/js/drive.js'); await d.prendreExports(); await (await import('/v2/js/crees.js')).majCrees(); }); await sync(p); }
const e5 = await etatCrees(A), e6 = await etatCrees(N);
ok('nouvelle liste : rien de traité ou d\'écarté ne revient', [NIG, SLIM, UN].every(k => e5.traites.includes(k)) && e5.ecartes.join() === SUC);
ok('nouvelle liste : ceux à traiter sont toujours là, plus la création fraîche', e3.faire.every(k => e5.faire.includes(k)) && e5.faire.length === e3.faire.length + 1 && e5.faire.includes(NEUF), `${e5.faire.length} / ${e3.faire.length}`);
ok('fiche créée par PILOT : pas dans la liste', !e5.tous.some(x => x.startsWith(PIL)));
ok('même liste sur les deux téléphones', JSON.stringify(e5) === JSON.stringify(e6), JSON.stringify([e5.tous.filter(x => !e6.tous.includes(x)), e6.tous.filter(x => !e5.tous.includes(x))]));
ok('la création fraîche a une fourchette', e5.tous.some(x => x.startsWith(NEUF) && /entre le 29\/11 et le 30\/12/.test(x)));
await act(A, 'crees'); await A.waitForSelector('[data-ecran="crees"]'); t = await texte(A);
ok('plus de bandeau, « 1 nouveau » sur l\'accueil', !/Dépose une liste/.test(t));
await act(A, 'cre-plus'); await A.waitForTimeout(200); const vide = await carteDe(A, VIDE); ok(`fiche sans nom : « ${vide.slice(0, 60)}… »`, /^Sans nom/.test(vide) && vide.includes(fr2(moyen(VIDE))));
await act(A, 'fac-fichiers'); await A.waitForSelector('[data-action="fac-creer-import"]'); ok('la ligne bloquée est débloquée par la liste', /Thé Vert 500 g/i.test(await texte(A)) && !/bloquée/.test(await texte(A)));
await act(A, 'cre-ouvrir', { k: VIDE }); await A.waitForSelector('#cre-nom'); await A.fill('#cre-nom', 'PETIT GATEAU 40G'); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast');
await act(A, 'fac-fichiers'); await A.click('[data-action="fac-creer-import"]'); await A.waitForSelector('[data-action="fac-partager"]');
const [d2] = await Promise.all([A.waitForEvent('download'), A.click('[data-action="fac-partager"]')]); await d2.saveAs(OUT + '/import2.xlsx');
const Y = JSON.parse(py(LIRE, OUT + '/import2.xlsx')); ok('second fichier : la fiche sans nom et la fiche débloquée', Y.length === 3 && Y.some(r => C.cleCode(r[0]) === VIDE && r[3] === 'PETIT GATEAU 40G' && r[1] === 1 && Math.abs(r[10] - moyen(VIDE)) < 0.01) && Y.some(r => r[0] === T5 && r[4] === 11 && Math.abs(r[10] - moyen(T5)) < 0.01));

// ---------- 7. hors ligne ----------
await A.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready); await A.waitForTimeout(1500);
const avantHL = await etatCrees(A); await A.ctx.setOffline(true); await A.reload(); await A.waitForSelector('.tuile', { timeout: 30000 });
ok('hors ligne, appli relancée : même liste', JSON.stringify(await etatCrees(A)) === JSON.stringify(avantHL));
await act(A, 'crees'); await A.waitForSelector('.cre-carte'); const k0 = avantHL.faire[3]; await act(A, 'cre-ouvrir', { k: k0 }); await A.waitForSelector('#cre-nom'); await A.fill('#cre-nom', 'TEST HORS LIGNE 100G'); await A.click('[data-action="cre-enregistrer"]'); await A.waitForSelector('.toast');
await act(A, 'cre-ouvrir', { k: avantHL.faire[5] }); await A.waitForSelector('#cre-nom'); await A.click('[data-action="cre-ecarter"]'); await A.waitForTimeout(400);
ok('hors ligne : compléter et écarter marchent', (await etatCrees(A)).prets.includes(k0) && (await etatCrees(A)).ecartes.includes(avantHL.faire[5]));
await A.ctx.setOffline(false); await sync(A); await sync(N); const e7 = await etatCrees(N);
ok('retour du réseau : l\'autre téléphone reçoit', e7.prets.includes(k0) && e7.ecartes.includes(avantHL.faire[5]));

// ---------- 8. second onglet, liste ancienne choisie à la main, 414 points ----------
await act(N, 'accueil'); await N.evaluate(() => import('/v2/js/inconnus.js').then(m => m.noterInconnu('4006381333931', 'magasin'))); await act(N, 'inconnus'); await N.waitForSelector('.inc-carte');
ok('second onglet « Pas encore en caisse » : le code scanné y est', /4006381333931/.test(await texte(N)) && (await N.$$('.cre-onglets .at-on')).length === 2); await N.screenshot({ path: OUT + '/onglet-inconnus-375.png' });
const Q = await telephone('Caisse', 414, 896), e8 = await etatCrees(Q);
ok('troisième téléphone, neuf : même liste', JSON.stringify(e8) === JSON.stringify(e7));
const lib0 = await Q.evaluate(e => import('/v2/js/donnees.js').then(d => [d.etat.produits[e].lib, d.dateBase()]), NIG);
await act(Q, 'donnees'); await Q.setInputFiles('[data-fichiers]', { name: 'tous les produits 15 11 26.xlsx', mimeType: 'application/octet-stream', buffer: fs.readFileSync(D + 'produits-1511.xlsx') }); await Q.waitForSelector('.toast', { timeout: 60000 });
ok(`liste plus ancienne choisie à la main : « ${await texte(Q, '.toast')} »`, /plus ancienne, gardée pour comparer/.test(await texte(Q, '.toast')) && JSON.stringify(await Q.evaluate(e => import('/v2/js/donnees.js').then(d => [d.etat.produits[e].lib, d.dateBase()]), NIG)) === JSON.stringify(lib0));
ok('elle ne fait rien disparaître', (await etatCrees(Q)).tous.length === e8.tous.length);
await act(Q, 'accueil'); await Q.waitForSelector('.cre-resume'); await Q.screenshot({ path: OUT + '/accueil-414.png' });
await act(Q, 'crees'); await Q.waitForSelector('[data-ecran="crees"]'); await tailles(Q, 'crees', 'liste, 414 points'); await Q.screenshot({ path: OUT + '/liste-414.png' });
await act(Q, 'cre-ouvrir', { k: exacts.find(x => x.o && x.k !== NIG && !dbls.has(x.k)).k }); await Q.waitForSelector('#cre-nom'); await Q.waitForTimeout(600); await tailles(Q, 'cree-fiche', 'traiter, 414 points'); await Q.screenshot({ path: OUT + '/traiter-414.png' });

ok('aucune écriture interdite dans le Drive', !violations.length, JSON.stringify(violations)); ok('aucune erreur JavaScript', !errs.length, JSON.stringify(errs));
console.log(echecs ? `${echecs} ÉCHEC(S)` : 'TOUT EST BON'); await b.close();
