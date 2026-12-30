// Lettre A/B/C/D sur les étiquettes (30/11/2026). Données FICTIVES (codes 300…, aucun produit du magasin).
// Vérifie : option décochée = pages identiques au pixel près à pagesGondole (V1) ; option cochée = pixels différents seulement
// dans les rectangles des pastilles ; produit sans classe = aucune différence ; sous chaque pastille, la planche de la V1 était
// blanche (rien n'est recouvert, prix au kilo longs et noms longs compris) ; codes-barres identiques et relus par OpenCV ;
// tri A, B, C, D puis sans lettre d'un rayon ; « Annuler » ; réglage partagé ; changement de classe → étiquette à refaire ;
// feuille légende. Usage : node outils/tests/lancer.mjs test-etiquettes-abc.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';

const OUT = '/home/claude/rendu/abc'; fs.mkdirSync(OUT, { recursive: true });
const ean = n => { const b = '300000' + String(n).padStart(6, '0'); const s = [...b].reduce((t, c, i) => t + +c * (i % 2 ? 3 : 1), 0); return b + (10 - s % 10) % 10; };
const P = [
  [1, 'POIS CHICHES GROS 1KG', 2.95, 'A', 'CONSERVES'], [2, 'HUILE DE TOURNESOL 5L', 9.5, 'A', 'HUILES'],
  [3, 'EPICES RAS EL HANOUT EXTRA FORT 20G', 2.57, 'B', 'EPICES'],          // prix au kilo : 128,50 €
  [4, 'SAFRAN PUR EN FILAMENTS 1G', 12.85, 'C', 'EPICES'],                 // prix au kilo : 12 850,00 €
  [5, 'SEMOULE DE BLE DUR MOYENNE SPECIALE COUSCOUS MAISON 5KG', 11.9, 'B', 'CONSERVES'],
  [6, 'THE VERT A LA MENTHE 250G', 3.4, 'D', 'BOISSONS'], [7, 'HARISSA DOUCE 135G', 1.2, 'C', 'CONSERVES'],
  [8, 'NOUVEAU BISCUIT 300G', 2.1, null, 'BISCUITS'],                    // pas encore classé : pas de pastille
  [9, 'LENTILLES CORAIL 500G', null, 'A', 'CONSERVES'],                   // prix à définir
  [10, 'EAU GAZEUSE 1,5L', 0.9, 'B', 'BOISSONS'], [11, 'PIMENT DOUX MOULU 50G', 1.79, 'D', 'EPICES'],
  [12, 'COUSCOUS FIN 1KG', 2.3, 'C', 'CONSERVES'], [13, 'VANILLE BOURBON EN GOUSSE 2G', 25.7, 'B', 'EPICES'] // Standard, prix au kilo : 12850,00 €
].map(([n, lib, prix, c, fam]) => ({ e: ean(n), lib, prix, dep: 'EPICERIE', ray: fam === 'EPICES' ? 'RAYON EPICES' : 'RAYON EPICERIE', fam, q: 30 * n, base: 1, c }));
const TOP = [ean(1), ean(4), ean(8)]; // modèle « Top vente » choisi
let ok = 0, ko = 0; const verif = (t, c, d = '') => { if (c) ok++; else ko++; console.log(`${c ? 'OK ' : 'KO '} ${t}${d ? ' · ' + d : ''}`); };

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'fr-FR' });
const p = await c.newPage(); const erreurs = []; p.on('pageerror', e => erreurs.push(e.message));
await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('.tuile');
const act = (a, d = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [a, d]);

// produits et classement fictifs posés sur le téléphone
await p.evaluate(async ({ P, TOP }) => {
  const d = await import('/v2/js/donnees.js'), abc = await import('/v2/js/abc.js'), et = await import('/v2/js/etiquettes.js');
  for (const o of P) { const { c, ...x } = o; d.etat.produits[o.e] = x; }
  const classes = {}; for (const o of P) if (o.c) classes[o.e] = { c: o.c, raison: 'fictif' };
  await d.ecrire('classementABC', { au: '20261129', jo: 80, classes, compte: { A: 3, B: 3, C: 3, D: 2 }, nProduits: P.length });
  await abc.chargerABC();
  await d.ecrire('etiqForce', Object.fromEntries(TOP.map(e => [e, 'top'])));
  await d.ecrire('etiqNoms', { [P[6].e]: 'HARISSA DOUCE DU CAP 135G' });
  await et.chargerEtiquettes();
  await document.fonts.load('900 40px InterE'); await document.fonts.load('700 20px InterE');
}, { P, TOP });

// ---------- 1. pixels ----------
const R = await p.evaluate(async ({ P, TOP }) => {
  const m = await import('/v2/js/moteur/etiquettes.js'), x = await import('/v2/js/etiquettes-abc.js'), abc = await import('/v2/js/abc.js');
  m.configurer({ noms: { [P[6].e]: 'HARISSA DOUCE DU CAP 135G' }, force: Object.fromEntries(TOP.map(e => [e, 'top'])), seuil: 365, jours: 365 });
  const L = P.map(({ c, ...o }) => o), lettre = o => abc.classeDe(o.e);
  const px = pg => pg.c.getContext('2d').getImageData(0, 0, pg.c.width, pg.c.height).data;
  const h = async d => [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].slice(0, 8).map(v => v.toString(16).padStart(2, '0')).join('');
  const v1 = await m.pagesGondole(L, ''), off = await x.pagesEtiquettes(L, ''), on = await x.pagesEtiquettes(L, '', lettre);
  const sansClasse = await x.pagesEtiquettes(L, '', () => null);
  const W = v1[0].c.width, H = v1[0].c.height, a = px(v1[0]), bOff = px(off[0]), bOn = px(on[0]), bSans = px(sansClasse[0]);
  const rects = L.map((o, j) => ({ j, e: o.e, l: lettre(o), m: m.modelOf(o), r: x.rectPastille(j, m.modelOf(o)) }));
  const dedans = (X, Y, marge = 1) => rects.some(({ l, r }) => l && X >= Math.floor(r.x) - marge && X < Math.ceil(r.x + r.w) + marge && Y >= Math.floor(r.y) - marge && Y < Math.ceil(r.y + r.h) + marge);
  let diffOff = 0, diffSans = 0, diffDehors = 0, diffDedans = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = (u, k) => u[k] !== a[k] || u[k + 1] !== a[k + 1] || u[k + 2] !== a[k + 2];
    if (d(bOff, i)) diffOff++; if (d(bSans, i)) diffSans++;
    if (d(bOn, i)) { const X = (i / 4) % W, Y = Math.floor(i / 4 / W); if (dedans(X, Y)) diffDedans++; else diffDehors++; }
  }
  // sous chaque pastille (et 1 px autour), la planche de la V1 est blanche : rien n'est recouvert
  const recouvert = rects.filter(({ l }) => l).map(({ j, e, r }) => { let n = 0; for (let Y = Math.floor(r.y) - 1; Y < Math.ceil(r.y + r.h) + 1; Y++) for (let X = Math.floor(r.x) - 1; X < Math.ceil(r.x + r.w) + 1; X++) { const k = (Y * W + X) * 4; if (a[k] < 250 || a[k + 1] < 250 || a[k + 2] < 250) n++; } return { j, e, n }; }).filter(z => z.n);
  // la pastille est bien noire au centre, la lettre blanche quelque part
  const noir = rects.filter(({ l }) => l).every(({ r }) => { let n = 0, bl = 0; for (let Y = Math.ceil(r.y) + 2; Y < r.y + r.h - 2; Y++) for (let X = Math.ceil(r.x) + 2; X < r.x + r.w - 2; X++) { const k = (Y * W + X) * 4; if (bOn[k] < 40) n++; else if (bOn[k] > 220) bl++; } return n > 200 && bl > 30; });
  // zones des codes-barres : identiques à la V1 sur la planche avec lettres
  const sc = 66 * m.PXMM / 529;
  const zoneCode = (j, mod) => { const col = j % 3, row = Math.floor(j / 3), ox = (6 + col * 66) * m.PXMM, oy = (8.5 + row * 35) * m.PXMM; return mod === 'top' ? { x: ox + 54 * sc, y: oy + 214 * sc, w: 400 * sc, h: 64 * sc } : { x: ox + 277 * sc, y: oy + 208 * sc, w: 234 * sc, h: 58 * sc }; };
  let codeDiff = 0; for (const { j, m: mod } of rects) { const z = zoneCode(j, mod); for (let Y = Math.ceil(z.y); Y < z.y + z.h; Y++) for (let X = Math.ceil(z.x); X < z.x + z.w; X++) { const k = (Y * W + X) * 4; if (bOn[k] !== a[k]) codeDiff++; } }
  // images pour OpenCV et pour le contrôle visuel
  const im = pg => pg.c.toDataURL('image/png');
  return { h1: await h(a), hOff: await h(bOff), diffOff, diffSans, diffDehors, diffDedans, recouvert, noir, codeDiff, W, H, n: v1.length === off.length && v1.length === on.length,
    zones: rects.map(({ j, e, m: mod }) => ({ e, ...zoneCode(j, mod) })), pngOn: im(on[0]), pngV1: im(v1[0]) };
}, { P, TOP });
verif('option décochée : mêmes pages que pagesGondole', R.n && R.h1 === R.hOff && R.diffOff === 0, `empreinte ${R.hOff}`);
verif('produit sans classe (tous sans lettre) : aucune différence', R.diffSans === 0);
verif('option cochée : différences seulement dans les pastilles', R.diffDehors === 0 && R.diffDedans > 0, `${R.diffDedans} pixels dans les pastilles, ${R.diffDehors} dehors`);
verif('rien de la planche V1 sous les pastilles (prix au kilo longs, noms longs)', R.recouvert.length === 0, JSON.stringify(R.recouvert));
verif('pastille noire, lettre blanche', R.noir);
verif('codes-barres identiques à la V1 avec la lettre', R.codeDiff === 0);
fs.writeFileSync(`${OUT}/planche-lettres.png`, Buffer.from(R.pngOn.split(',')[1], 'base64'));
fs.writeFileSync(`${OUT}/planche-v1.png`, Buffer.from(R.pngV1.split(',')[1], 'base64'));
// lecture des codes-barres par OpenCV, étiquette par étiquette (comme une douchette)
const lire = png => JSON.parse(execFileSync('python3', ['-c', `
import cv2, json, sys
im = cv2.imread('${png}', cv2.IMREAD_GRAYSCALE); d = cv2.barcode.BarcodeDetector(); out = []
for z in json.loads(sys.argv[1]):
    x, y, w, h = int(z['x']) - 30, int(z['y']) - 20, int(z['w']) + 60, int(z['h']) + 40
    lu = ''
    for s in (0.7, 0.6, 0.8, 0.5, 0.9, 1.0, 0.4):  # plusieurs distances, comme une douchette
        c = cv2.resize(im[y:y+h, x:x+w], None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        c = cv2.copyMakeBorder(c, 60, 60, 60, 60, cv2.BORDER_CONSTANT, value=255)
        r = d.detectAndDecode(c)[0]
        if r: lu = r; break
    out.append(lu)
print(json.dumps(out))`, JSON.stringify(R.zones)]).toString());
const lusV1 = lire(`${OUT}/planche-v1.png`), lus = lire(`${OUT}/planche-lettres.png`);
const bons = R.zones.filter((z, i) => lus[i] === z.e).length, bonsV1 = R.zones.filter((z, i) => lusV1[i] === z.e).length;
verif('codes-barres relus par OpenCV, autant qu’avec la planche V1', bons === bonsV1 && bons >= R.zones.length - 1 && lus.every((x, i) => !x || x === R.zones[i].e), `${bons}/${R.zones.length} (V1 : ${bonsV1})`);
// ---------- 2. écran Étiquettes : réglage, rayon trié, légende, à refaire ----------
await act('etiquettes'); await p.waitForSelector('[data-action="etiq-lettre"]');
verif('réglage coché par défaut', await p.isChecked('[data-action="etiq-lettre"]'));
await p.screenshot({ path: `${OUT}/ecran-1.png`, fullPage: true });
await p.click('[data-action="etiq-rayon"]'); await p.waitForSelector('[data-action="etiq-rayon-choisir"]');
await p.screenshot({ path: `${OUT}/ecran-2-rayons.png`, fullPage: true });
await p.click('[data-action="etiq-rayon-choisir"][data-k="ray:RAYON EPICERIE"]'); await p.waitForSelector('[data-action="etiq-rayon-preparer"]');
const comptes = await p.$$eval('.abc-leg b', x => x.map(y => y.textContent));
const attendu = { A: 0, B: 0, C: 0, D: 0, sans: 0 }; for (const o of P.filter(o => o.ray === 'RAYON EPICERIE')) attendu[o.c || 'sans']++;
verif('nombre de produits par lettre affiché avant de lancer', comptes.join('|') === `${attendu.A} produits|${attendu.B} produits|${attendu.C} produits|${attendu.D} produits|${attendu.sans} sans lettre`.replace(/\b1 produits/g, '1 produit').replace(/\b0 produits/g, '0 produit'), comptes.join(' · '));
await p.screenshot({ path: `${OUT}/ecran-3-compte.png`, fullPage: true });
await p.evaluate(async () => { const et = await import('/v2/js/etiquettes.js'); window.__avant = et.surPlanche(); });
await p.click('[data-action="etiq-rayon-preparer"]'); await p.waitForSelector('.toast');
const ordre = await p.evaluate(async () => { const et = await import('/v2/js/etiquettes.js'), abc = await import('/v2/js/abc.js'); return et.surPlanche().map(e => abc.classeDe(e) || '-').join(''); });
verif('rayon trié A, B, C, D puis sans lettre', ordre === [...ordre].sort((x, y) => 'ABCD-'.indexOf(x) - 'ABCD-'.indexOf(y)).join('') && ordre.length === P.filter(o => o.ray === 'RAYON EPICERIE').length, ordre);
const garde = await p.evaluate(async e => { const d = await import('/v2/js/donnees.js'); return [await d.lire('etiqForce', {}), await d.lire('etiqNoms', {})]; }, P[6].e);
verif('choix gardés (Top vente, nom modifié)', TOP.every(e => garde[0][e] === 'top') && garde[1][P[6].e] === 'HARISSA DOUCE DU CAP 135G');
const lignes = await p.$$eval('#app .ligne--tap .ligne__titre', x => x.map(y => y.textContent.trim()));
verif('liste de la planche avec la lettre devant le nom', /^A /.test(lignes[0]), lignes[0]);
await p.screenshot({ path: `${OUT}/ecran-4-planche.png`, fullPage: true });
await p.click('.toast .btn'); await p.waitForTimeout(300);
verif('« Annuler » remet la planche d’avant', await p.evaluate(async () => { const et = await import('/v2/js/etiquettes.js'); return JSON.stringify(et.surPlanche()) === JSON.stringify(window.__avant); }));
// on remet le rayon pour la suite
await act('etiq-rayon'); await p.click('[data-action="etiq-rayon-choisir"][data-k="ray:RAYON EPICERIE"]'); await p.click('[data-action="etiq-rayon-preparer"]'); await p.waitForTimeout(300);
await p.evaluate(() => document.querySelectorAll('.toast-zone').forEach(x => x.remove()));

// réglage décoché : partagé (réglages communs), « Annuler », aperçu sans lettre
await p.click('[data-action="etiq-lettre"]'); await p.waitForSelector('.toast');
const reg = await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); return (await d.lire('reglages', {})).lettreABC; });
verif('décocher : réglage enregistré (champ partagé lettreABC)', reg === false && !(await p.isChecked('[data-action="etiq-lettre"]')));
const partage = fs.readFileSync(new URL('../../v2/js/partages.js', import.meta.url), 'utf8');
verif('lettreABC dans les réglages communs de la synchronisation', /champs: \[[^\]]*'lettreABC'/.test(partage));
await p.click('.toast .btn'); await p.waitForTimeout(300);
verif('« Annuler » recoche la lettre', await p.isChecked('[data-action="etiq-lettre"]'));
await p.evaluate(() => document.querySelectorAll('.toast-zone').forEach(x => x.remove()));

// PDF avec lettres : l'impression retient la lettre ; puis la classe change → à refaire
await p.click('[data-action="etiq-pdf"]'); await p.waitForSelector('[data-action="etiq-enregistrer"]', { timeout: 60000 });
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-action="etiq-enregistrer"]')]);
await dl.saveAs(`${OUT}/planche.pdf`);
const imp = await p.evaluate(async e => { const d = await import('/v2/js/donnees.js'); return (await d.lire('etiqImprime', {}))[e]; }, ean(5));
verif('impression : lettre retenue', imp && imp.lettre === 'B', JSON.stringify(imp));
await p.evaluate(async e => {
  const d = await import('/v2/js/donnees.js'), abc = await import('/v2/js/abc.js');
  const x = await d.lire('classementABC'); x.classes[e].c = 'A'; await d.ecrire('classementABC', x); await abc.chargerABC();
}, ean(5));
const R2 = await p.evaluate(async () => (await import('/v2/js/refaire.js')).aRefaire().map(x => [x.e, x.why]));
verif('classe changée (B → A) : étiquette à refaire', R2.length === 1 && R2[0][0] === ean(5) && R2[0][1] === 'Classement passé de B à A', JSON.stringify(R2));
await act('etiquettes'); await p.waitForSelector('[data-action="etiq-refaire-voir"]');
await p.click('[data-action="etiq-refaire-voir"]'); await p.waitForSelector('#app .ligne__detail');
verif('« À refaire » affiche la raison', (await p.textContent('#app .scr__corps')).includes('Classement passé de B à A'));
await p.screenshot({ path: `${OUT}/ecran-5-refaire.png`, fullPage: true });
// option décochée : la classe ne compte plus
await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); d.etat.reglages.lettreABC = false; });
verif('option décochée : plus d’étiquette à refaire pour la lettre', await p.evaluate(async () => (await import('/v2/js/refaire.js')).aRefaire().length === 0));
await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); d.etat.reglages.lettreABC = true; });

// feuille légende
await act('etiquettes'); await p.waitForSelector('[data-action="etiq-legende"]');
await p.click('[data-action="etiq-legende"]'); await p.waitForFunction(() => /Où placer le produit » prête/.test(document.querySelector('#app').textContent), null, { timeout: 30000 }).catch(() => {}); // le PDF d'avant peut encore être affiché
verif('feuille légende prête', (await p.textContent('#app')).includes('Où placer le produit » prête'));
const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-action="etiq-enregistrer"]')]);
await dl2.saveAs(`${OUT}/legende.pdf`);
const leg = await p.evaluate(async () => { const x = await import('/v2/js/etiquettes-abc.js'); const pg = x.pageLegende(); return [pg.c.width, pg.c.height, pg.c.toDataURL('image/png')]; });
fs.writeFileSync(`${OUT}/legende.png`, Buffer.from(leg[2].split(',')[1], 'base64'));
verif('légende A4 aux mêmes pixels par mm que la planche', leg[0] === 2520 && leg[1] === 3564);

// texte de 18 px, cibles de 48 px sur l'écran Étiquettes
await act('etiquettes'); await p.waitForSelector('[data-action="etiq-lettre"]');
const petits = await p.evaluate(() => [...document.querySelectorAll('.etiq-lettre *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.textContent.slice(0, 30)));
const cibles = await p.evaluate(() => [...document.querySelectorAll('.etiq-lettre button, .etiq-lettre label')].filter(e => e.getBoundingClientRect().height < 48).map(e => e.textContent.slice(0, 30)));
verif('texte ≥ 18 px, cibles ≥ 48 px', !petits.length && !cibles.length, JSON.stringify([petits, cibles]));
const deborde = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
verif('pas de débordement à 375 px', !deborde);

verif('aucune erreur JavaScript', !erreurs.length, erreurs.join(' | '));
await b.close();
console.log(`\n${ok} OK, ${ko} KO`);
if (ko) process.exitCode = 1;
