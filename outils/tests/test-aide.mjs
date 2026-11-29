// Test de bout en bout de l'Aide en 4 langues (session 15). Données fictives (outils/tests/aide-donnees.py), Drive simulé.
// Vérifie : fichiers de textes complets (aucune clé manquante, mêmes étapes et mêmes noms de boutons qu'en français, chaque nom
// de bouton existe vraiment dans PILOT), chaque capture existe ; dans l'appli : bouton « ? » partout (Caisse comprise), chaque
// fiche s'ouvre dans les 4 langues, sens de lecture droite à gauche en arabe et en persan (mise en page miroir), langue gardée
// par téléphone et par personne, « Signaler une erreur de traduction » (message au responsable, « Annuler »), « Découvrir PILOT
// en 1 minute » (proposé une fois, rejouable), texte de 18 px et cibles de 48 px, aucun débordement, à 375, 402, 414 et 1024 px.
// Usage : python3 outils/tests/aide-donnees.py && node outils/tests/lancer.mjs test-aide.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive, violations } from './gas-mock.mjs';
import fs from 'node:fs'; import path from 'node:path';

const RACINE = '/home/claude/etiquettes-corbeille', AIDE = RACINE + '/v2/aide', OUT = '/home/claude/rendu/aide';
fs.mkdirSync(OUT, { recursive: true });
let justes = 0, fausses = 0;
const verifier = (ok, txt, detail = '') => { if (ok) justes++; else fausses++; console.log(`  ${ok ? '✔' : '✘'} ${txt}${!ok && detail ? ' — ' + detail : ''}`); };
const LANGUES = ['fr', 'ar', 'fa', 'en'];

// ---------- 1. les fichiers ----------
console.log('1. Fichiers de l\'Aide');
const S = JSON.parse(fs.readFileSync(AIDE + '/fiches.json', 'utf8'));
const TX = Object.fromEntries(LANGUES.map(l => [l, JSON.parse(fs.readFileSync(`${AIDE}/${l}.json`, 'utf8'))]));
const boutons = t => [...String(t).matchAll(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g)].map(m => m[1]).sort();
const ecrans = t => [...String(t).matchAll(/\{\{([^|}]+)(?:\|([^}]+))?\}\}/g)].map(m => m[1]);
const source = fs.readdirSync(RACINE + '/v2/js').filter(f => f.endsWith('.js') && f !== 'aide.js').map(f => fs.readFileSync(RACINE + '/v2/js/' + f, 'utf8')).join('\n') + fs.readFileSync(RACINE + '/v2/js/moteur/scan.js', 'utf8');
const DYNAMIQUES = { 'Mettre les 2 sur la planche': /Mettre \$\{hors > 1 \? `les \$\{hors\}`/, 'Aide': /b\.innerHTML = '<span aria-hidden="true">\?<\/span>Aide'/ }; // libellés calculés
const existe = n => DYNAMIQUES[n] ? DYNAMIQUES[n].test(source + fs.readFileSync(RACINE + '/v2/js/aide.js', 'utf8')) : source.includes(n.replace(/'/g, "\\'")) || source.includes(n);
for (const l of LANGUES) {
  const t = TX[l], manque = [];
  for (const k of Object.keys(TX.fr.ui)) if (!t.ui || !t.ui[k]) manque.push('ui.' + k);
  for (const f of S.fiches) {
    const x = t.fiches[f.id]; if (!x) { manque.push(f.id); continue; }
    for (const k of ['titre', 'reussi']) if (!x[k]) manque.push(`${f.id}.${k}`);
    if (!Array.isArray(x.etapes) || x.etapes.length !== f.captures.length) manque.push(`${f.id}.etapes (${x.etapes && x.etapes.length} pour ${f.captures.length} captures)`);
    if (!!x.astuce !== !!TX.fr.fiches[f.id].astuce) manque.push(`${f.id}.astuce`);
    if (l !== 'fr') {
      const champs = [['titre', x.titre, TX.fr.fiches[f.id].titre], ['reussi', x.reussi, TX.fr.fiches[f.id].reussi], ['astuce', x.astuce, TX.fr.fiches[f.id].astuce], ...x.etapes.map((e, i) => [`étape ${i + 1}`, e, TX.fr.fiches[f.id].etapes[i]])];
      for (const [c, a, b] of champs) if (JSON.stringify(boutons(a)) !== JSON.stringify(boutons(b))) manque.push(`${f.id} ${c} : boutons ${boutons(a)} ≠ ${boutons(b)}`);
      for (const [c, a] of champs) if (/\[\[[^|\]]+\]\]/.test(a || '')) manque.push(`${f.id} ${c} : bouton sans traduction`);
    }
  }
  if (!Array.isArray(t.decouverte) || t.decouverte.length !== S.decouverte.length) manque.push('decouverte');
  verifier(!manque.length, `${l} : aucune clé de traduction manquante (${Object.keys(t.ui).length} textes d'écran, ${S.fiches.length} fiches, mêmes boutons qu'en français)`, manque.slice(0, 5).join(' | '));
  verifier((l === 'ar' || l === 'fa') ? t.dir === 'rtl' : t.dir === 'ltr', `${l} : sens de lecture ${t.dir}`);
}
const tousBoutons = [...new Set(Object.values(TX.fr.fiches).flatMap(f => [f.titre, f.reussi, f.astuce, ...f.etapes].flatMap(boutons)).concat(TX.fr.decouverte.flatMap(d => boutons(d.texte))))];
const inventes = tousBoutons.filter(n => !existe(n));
verifier(!inventes.length, `les ${tousBoutons.length} noms de boutons cités existent dans PILOT (aucune fonction inventée)`, inventes.join(', '));
const captures = [...new Set([...S.fiches.flatMap(f => f.captures), ...S.decouverte])];
const absentes = captures.filter(c => { try { const b = fs.readFileSync(`${AIDE}/captures/${c}`); return !(b[0] === 0xff && b[1] === 0xd8 && b.readUInt16BE(0) && b.length > 5000); } catch (x) { return true; } });
verifier(!absentes.length, `les ${captures.length} captures existent (JPEG)`, absentes.join(', '));
const enTrop = fs.readdirSync(AIDE + '/captures').filter(f => !captures.includes(f));
verifier(!enTrop.length, 'aucune capture inutile dans v2/aide/captures', enTrop.join(', '));
const taille = fs.readdirSync(AIDE + '/captures').reduce((t, f) => t + fs.statSync(`${AIDE}/captures/${f}`).size, 0);
verifier(taille < 6e6, `captures : ${(taille / 1e6).toFixed(1)} Mo au total (gardées sur le téléphone pour le hors-ligne)`);
const sw = fs.readFileSync(RACINE + '/v2/sw.js', 'utf8');
verifier(['js/aide.js', 'css/aide.css', 'aide/fiches.json', ...LANGUES.map(l => `aide/${l}.json`)].every(x => sw.includes(`'${x}'`)) && /aide\/captures\//.test(sw), 'le service worker garde l\'Aide et ses captures pour le hors-ligne');

// ---------- 2. dans l'appli ----------
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
const { ctx, props } = monDrive({ produits: '/home/claude/data/aide/produits.xlsx', ventes: '/home/claude/data/aide/ventes.xlsx' });
props.CLE_APPLI = CLE; ctx.installer();
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const erreurs = [];
const HAUT = { 375: 812, 402: 874, 414: 896, 1024: 1366 };
async function telephone(w, relier = true, nom = 'Caisse') {
  const c = await b.newContext({ viewport: { width: w, height: HAUT[w] }, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: true });
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, body: '{}' }));
  const p = await c.newPage(); p.on('pageerror', e => { if (!/lecteur de codes-barres pas encore installé/.test(e.message)) erreurs.push(`${w}: ${e.message}`); });
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('#app .scr');
  if (relier) {
    await act(p, 'reglages'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('#app [data-action="relier"]');
    await p.waitForSelector('[data-action="delier"]'); await p.click(`#app [data-action="app-nom"][data-n="${nom}"]`);
    await p.waitForFunction(() => import('/v2/js/donnees.js').then(d => Object.keys(d.etat.produits).length >= 24), null, { timeout: 120000, polling: 500 });
    await act(p, 'fin-reglages'); await p.waitForSelector('.acc-qui');
  }
  return { c, p };
}
const act = (p, action, data = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [action, data]);
const pause = (p, ms = 300) => p.waitForTimeout(ms);
const mesures = p => p.evaluate(() => {
  const z = document.querySelector('.aide-plein'), petits = [], cibles = [];
  for (const e of z.querySelectorAll('*')) { if ([...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18) petits.push(e.className || e.tagName); }
  for (const e of z.querySelectorAll('button, a, textarea')) { const r = e.getBoundingClientRect(); if (r.width && (r.height < 47.5 || r.width < 47.5)) cibles.push(`${e.className || e.tagName} ${Math.round(r.width)}×${Math.round(r.height)}`); }
  const deb = [...z.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName);
  return { petits: [...new Set(petits)], cibles: [...new Set(cibles)], deb: [...new Set(deb)].slice(0, 5), scrollX: document.documentElement.scrollWidth > innerWidth };
});

console.log('\n2. Téléphone Caisse (414) : bouton « ? », fiches dans les 4 langues');
const T = await telephone(414), p = T.p;
await p.fill; // (rien)
await act(p, 'reglages'); await p.fill('#pers-nom', 'Karim'); await p.selectOption('#pers-role', 'responsable'); await p.click('#app [data-action="pers-ajouter"]'); await pause(p);
await p.fill('#cs-nom', 'Ahmed'); await p.fill('#cs-pin', '1234'); await p.click('#app [data-action="caisse-ajouter"]'); await pause(p);
await p.fill('#cs-resp', '9999'); await p.click('#app [data-action="caisse-resp"]'); await pause(p);
await act(p, 'fin-reglages'); await p.waitForSelector('.acc-qui'); await pause(p, 800);
verifier(!!(await p.$('[data-aide-carte]')), 'accueil d\'un téléphone sans prénom choisi : « Découvrir PILOT en 1 minute » proposé');
verifier(!!(await p.$('#app .aide-rond[data-action="aide"]')), 'accueil : bouton « Aide » (à côté de « Bonjour », ou à côté du prénom quand « N à traiter » prend la place)');
const ecransVus = {};
for (const [a, d, nom] of [['mode', { mode: 'magasin' }, 'magasin'], ['ouvrir-fiche', { e: '3000000000014' }, 'fiche'], ['etiquettes', {}, 'etiquettes'], ['messages', {}, 'messages'], ['qui', {}, 'qui'], ['rup-liste', {}, 'ruptures'], ['inconnus', {}, 'inconnus']]) {
  await act(p, a, d); await pause(p, 400); ecransVus[nom] = !!(await p.$('#app .mode [data-action="aide"]'));
}
verifier(Object.values(ecransVus).every(Boolean), 'bouton « ? » dans la barre du haut de chaque écran (Magasin, fiche, étiquettes, messages, qui, rayons vides, inconnus)', JSON.stringify(ecransVus));
// « Pour cet écran » : depuis une fiche produit
await act(p, 'ouvrir-fiche', { e: '3000000000014' }); await p.waitForSelector('.grand-prix'); await p.click('#app .mode [data-action="aide"]'); await p.waitForSelector('.aide-plein');
await pause(p, 300);
const pourEcran = await p.evaluate(() => { const h = document.querySelector('.aide-sous-titre'); return h && /Pour cet écran/.test(h.textContent) ? [...h.nextElementSibling.querySelectorAll('[data-aide="fiche"]')].map(y => y.dataset.id) : []; });
verifier(pourEcran.includes('prix') && pourEcran.includes('rayon-vide'), `depuis une fiche produit, « Pour cet écran » propose ${pourEcran.join(', ')}`);
const ouvertes = {}, sens = {}, miroir = {}, images = {}, brut = {};
for (const l of LANGUES) {
  await p.click(`.aide-langue[data-l="${l}"]`); await pause(p, 300);
  sens[l] = await p.$eval('.aide-boite', e => e.getAttribute('dir'));
  if (l === 'fr') { const noms = await p.$$eval('.aide-langue', x => x.map(y => y.textContent.trim()).join(' | ')); verifier(noms === 'Français | العربية | فارسی / دری | English', `choix de la langue en haut de l'Aide : ${noms}`); }
  for (const f of S.fiches) {
    await p.click(`[data-aide="fiche"][data-id="${f.id}"]`); await p.waitForSelector('.aide-etape');
    await p.$$eval('.aide-capture', x => x.forEach(i => { i.loading = 'eager'; })); // les captures se chargent d'habitude au défilement
    await p.waitForFunction(() => [...document.querySelectorAll('.aide-capture')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => { });
    const r = await p.evaluate(() => {
      const etapes = [...document.querySelectorAll('.aide-etape')], img = [...document.querySelectorAll('.aide-capture')];
      const n = document.querySelector('.aide-num').getBoundingClientRect(), t = document.querySelector('.aide-etape__texte > span:last-child').getBoundingClientRect();
      const bt = [...document.querySelectorAll('.aide-bouton')].every(x => x.getAttribute('dir') === 'ltr' && x.lang === 'fr');
      return { etapes: etapes.length, img: img.filter(i => i.naturalWidth > 0).length, numADroite: n.left > t.left, titre: document.querySelector('.aide-titre').textContent, bt, crochets: /\[\[|\]\]|\{\{|\}\}|undefined/.test(document.querySelector('.aide-corps').textContent) };
    });
    ouvertes[`${l}/${f.id}`] = r.etapes === f.captures.length && !r.crochets && r.bt;
    images[`${l}/${f.id}`] = r.img === f.captures.length;
    miroir[`${l}/${f.id}`] = (l === 'ar' || l === 'fa') ? r.numADroite : !r.numADroite;
    if (f.id === 'prix') { await p.evaluate(() => { document.querySelector('[data-aide-corps]').scrollTop = 0; }); await p.screenshot({ path: `${OUT}/414-${l}-prix.png` }); brut[l] = r.titre; }
    await p.click('[data-aide="liste"]'); await pause(p, 100);
  }
}
const ko = o => Object.entries(o).filter(([, v]) => !v).map(([k]) => k);
verifier(!ko(ouvertes).length, `les ${S.fiches.length} fiches s'ouvrent dans les 4 langues (toutes les étapes, aucun code de traduction visible, boutons en français)`, ko(ouvertes).join(', '));
verifier(!ko(images).length, 'chaque étape montre sa capture d\'écran', ko(images).join(', '));
verifier(sens.ar === 'rtl' && sens.fa === 'rtl' && sens.fr === 'ltr' && sens.en === 'ltr', `sens de lecture : ${JSON.stringify(sens)}`);
verifier(!ko(miroir).length, 'mise en page miroir : en arabe et en persan, le numéro d\'étape est à droite du texte', ko(miroir).join(', '));
console.log('    titres de « Changer un prix de vente » :', JSON.stringify(brut));
const chiffres = await (async () => { await p.click('.aide-langue[data-l="fa"]'); await p.click('[data-aide="fiche"][data-id="prix"]'); await p.waitForSelector('.aide-num'); return p.$$eval('.aide-num', x => x.map(y => y.textContent).join(' ')); })();
verifier(chiffres === '۱ ۲ ۳ ۴', `persan : étapes numérotées en chiffres persans (${chiffres}) ; prix et codes restent comme à l'écran`);
// polices : chaque lettre arabe et persane dessinée (aucun carré vide) : la largeur rendue n'est pas celle du caractère de remplacement
const tofu = await p.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d'); const police = getComputedStyle(document.querySelector('.aide-boite')).fontFamily; c.font = `18px ${police}`;
  const vide = c.measureText('￿').width, lettres = [...new Set(document.querySelector('.aide-corps').textContent.replace(/[\s\u0000-ɏ -⁯«»()\[\]]/g, ''))];
  return lettres.filter(ch => Math.abs(c.measureText(ch).width - vide) < 0.01 && c.measureText(ch).width > 0).join('');
});
verifier(!tofu, 'persan : toutes les lettres ont un dessin dans la police (aucun carré vide)', tofu);
const m414 = await mesures(p);
verifier(!m414.petits.length && !m414.cibles.length && !m414.deb.length && !m414.scrollX, '414 : texte de 18 px, cibles de 48 px, aucun débordement (fiche en persan)', JSON.stringify(m414));

console.log('\n3. Langue gardée, par téléphone et par personne');
await p.click('.aide-langue[data-l="ar"]'); await p.click('[data-aide="fermer"]'); await pause(p);
verifier(!(await p.$('.aide-plein')), '« Fermer » : l\'écran d\'avant est là, intact');
await p.click('#app .mode [data-action="aide"]'); await p.waitForSelector('.aide-boite');
verifier(await p.$eval('.aide-boite', e => e.lang) === 'ar', 'rouverte : toujours en arabe');
await p.reload(); await p.waitForSelector('#app .scr'); await act(p, 'aide'); await p.waitForSelector('.aide-boite');
verifier(await p.$eval('.aide-boite', e => e.lang) === 'ar', 'après avoir relancé l\'appli : toujours en arabe (gardé sur ce téléphone)');
await p.click('[data-aide="fermer"]');
await act(p, 'qui'); await p.click('[data-action="qui-choisir"]:has-text("Ahmed")'); await p.fill('#qui-pin', '1234'); await p.click('[data-action="qui-pin"]'); await p.waitForSelector('.acc-qui');
await act(p, 'aide'); await p.waitForSelector('.aide-boite'); await p.click('.aide-langue[data-l="fa"]'); await pause(p, 400); await p.click('[data-aide="fermer"]');
const langueAhmed = await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); const P = await d.lire('personnes', {}); return Object.values(P).find(x => x.prenom === 'Ahmed')?.langue; });
verifier(langueAhmed === 'fa', `Ahmed choisit le persan : rangé avec Ahmed (personnes partagées entre les téléphones) : ${langueAhmed}`);
await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); await d.ecrire('aideLangue', 'en'); }); await p.reload(); await p.waitForSelector('.acc-qui');
await act(p, 'aide'); await p.waitForSelector('.aide-boite');
verifier(await p.$eval('.aide-boite', e => e.lang) === 'fa', 'quand Ahmed tient le téléphone, l\'Aide s\'ouvre dans sa langue (même si le téléphone était en anglais)');
await p.click('[data-aide="fermer"]');
const T2 = await telephone(402, true, 'Papa'), p2 = T2.p; // un autre téléphone reçoit la langue d'Ahmed avec les personnes
await p2.waitForFunction(() => import('/v2/js/donnees.js').then(async d => Object.values(await d.lire('personnes', {})).some(x => x.prenom === 'Ahmed' && x.langue === 'fa')), null, { timeout: 40000, polling: 1000 }).then(() => verifier(true, 'le téléphone « Papa » reçoit la langue d\'Ahmed (synchronisée avec les personnes)')).catch(() => verifier(false, 'le téléphone « Papa » reçoit la langue d\'Ahmed'));
await T2.c.close();

console.log('\n4. « Signaler une erreur de traduction »');
await act(p, 'aide'); await p.waitForSelector('.aide-boite'); await p.click('.aide-langue[data-l="ar"]'); await p.click('[data-aide="fiche"][data-id="prix"]');
verifier((await p.textContent('.aide-relire')).includes('Traduction à faire relire'), 'la traduction porte « Traduction à faire relire »');
await p.click('[data-aide="signaler"]'); await p.fill('#aide-erreur', 'الخطوة 3 غير واضحة'); await p.click('[data-aide="envoyer-erreur"]'); await p.waitForSelector('.toast');
const msgs = async () => p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); const M = await d.lire('messages', {}), P = await d.lire('personnes', {}); return Object.values(M).filter(x => /Erreur de traduction/.test(x.texte)).map(x => ({ a: P[x.a]?.prenom || x.a, de: x.deNom, texte: x.texte })); });
const m1 = await msgs();
verifier(m1.length === 1 && m1[0].a === 'Karim' && m1[0].de === 'Ahmed' && /\(arabe\) · fiche « Changer un prix de vente » : الخطوة 3/.test(m1[0].texte), `message envoyé au responsable : ${JSON.stringify(m1[0])}`);
verifier(/Karim/.test(await p.textContent('.toast')) && !!(await p.$('.toast .btn')), `bandeau « ${(await p.textContent('.toast')).trim()} »`);
await p.click('.toast .btn'); await pause(p, 400);
verifier((await msgs()).length === 0, '« Annuler » : le message est retiré');
await p.screenshot({ path: `${OUT}/414-ar-signaler.png` });
await p.click('[data-aide="fermer"]');

console.log('\n5. « Découvrir PILOT en 1 minute »');
await act(p, 'qui'); await p.click('[data-action="qui-personne"]'); await p.waitForSelector('.acc-qui'); // personne choisie : la carte ne revient pas une fois vue, mais ici pas encore vue
await p.evaluate(async () => { const d = await import('/v2/js/donnees.js'); await d.ecrire('decouverteVue', false); await d.ecrire('aideLangue', 'fr'); }); await p.reload(); await p.waitForSelector('[data-aide-carte]');
await p.screenshot({ path: `${OUT}/414-decouverte-carte.png` });
await p.click('[data-action="aide-decouvrir"]'); await p.waitForSelector('.aide-points');
const titres = [];
for (let i = 0; i < 3; i++) { titres.push(await p.textContent('.aide-titre')); await p.screenshot({ path: `${OUT}/414-decouverte-${i + 1}.png` }); await p.click(i < 2 ? '[data-aide="suivant"]' : '[data-aide="fin-decouverte"]'); await pause(p, 250); }
verifier(titres.join(',') === 'Scanner,Étiquettes,Prix' && !(await p.$('.aide-plein')) && !(await p.$('[data-aide-carte]')), `3 écrans (${titres.join(', ')}), puis retour à l'accueil sans la carte`);
await p.reload(); await p.waitForSelector('.acc-qui'); await pause(p, 500);
verifier(!(await p.$('[data-aide-carte]')), 'relancée : la carte n\'est plus proposée');
await act(p, 'aide'); await p.waitForSelector('[data-aide="decouvrir"]'); await p.click('[data-aide="decouvrir"]'); await p.waitForSelector('.aide-points');
verifier(true, 'rejouable depuis l\'Aide');
await p.click('[data-aide="fin-decouverte"]'); await pause(p);
await p.click('[data-aide="fermer"]').catch(() => { });

console.log('\n6. Mode caisse : bouton « ? » et fiches de la caisse');
await act(p, 'reglages'); await p.click('#app [data-action="caisse-activer"]'); await p.waitForSelector('[data-action="caisse-scanner"]');
verifier(!!(await p.$('#app .mode [data-action="aide"]')), 'écran Caisse : bouton « ? »');
await p.click('#app .mode [data-action="aide"]'); await p.waitForSelector('.aide-ligne');
const fichesCaisse = await p.$$eval('[data-aide="fiche"]', x => x.map(y => y.dataset.id));
verifier(fichesCaisse.includes('scanner') && fichesCaisse.includes('inconnu') && !fichesCaisse.includes('messages') && !fichesCaisse.includes('planche'), `en mode caisse, seulement ce que l'écran Caisse sait faire : ${fichesCaisse.join(', ')}`);
await p.screenshot({ path: `${OUT}/414-caisse-aide.png` });
await p.click('[data-aide="fermer"]');

console.log('\n7. Largeurs 375, 402 et grand écran');
for (const w of [375, 402, 414, 1024]) {
  const X = await telephone(w, w !== 375), q = X.p;
  await q.evaluate(async () => { const d = await import('/v2/js/donnees.js'); await d.ecrire('decouverteVue', true); }); await q.reload(); await q.waitForSelector('#app .scr'); await pause(q, 1200);
  await q.screenshot({ path: `${OUT}/${w}-accueil.png` });
  await act(q, 'aide'); await q.waitForSelector('.aide-ligne');
  for (const l of LANGUES) {
    await q.click(`.aide-langue[data-l="${l}"]`); await pause(q, 200);
    const m = await mesures(q);
    verifier(!m.petits.length && !m.cibles.length && !m.deb.length && !m.scrollX, `${w} px, ${l} : liste des fiches, 18 px / 48 px, aucun débordement`, JSON.stringify(m));
    if (l === 'fr' || l === 'fa') await q.screenshot({ path: `${OUT}/${w}-${l}-liste.png` });
    await q.click('[data-aide="fiche"][data-id="messages"]'); await q.waitForSelector('.aide-etape'); await pause(q, 300);
    const n = await mesures(q);
    verifier(!n.petits.length && !n.cibles.length && !n.deb.length && !n.scrollX, `${w} px, ${l} : fiche « messages », 18 px / 48 px, aucun débordement`, JSON.stringify(n));
    if (l === 'ar' || w === 1024) await q.screenshot({ path: `${OUT}/${w}-${l}-messages.png` });
    await q.click('[data-aide="liste"]');
  }
  if (w === 1024) { await q.keyboard.press('Escape'); await pause(q); verifier(!(await q.$('.aide-plein')), 'grand écran : Échap ferme l\'Aide'); verifier(!!(await q.$('.nav-lat [data-nav*="aide"]')), 'grand écran : « Aide » dans la navigation latérale'); }
  await X.c.close();
}

console.log(`\nRésultat : ${justes} vérifications justes, ${fausses} fausses`);
console.log('violations', JSON.stringify(violations), '| erreurs', JSON.stringify(erreurs));
await b.close();
if (fausses) process.exitCode = 1;
