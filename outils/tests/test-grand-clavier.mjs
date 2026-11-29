// PILOT en grand, ce qui ne se voit pas sur une capture : navigation latérale, recherche et code-barres collé, tri des colonnes,
// clavier du Mac (/ Échap ↑ ↓ Entrée), impression de la planche (mêmes pixels que la V1, A4 sans marge ni mise à l'échelle),
// navigation compacte de l'iPad portrait, et aucune navigation latérale sur iPhone.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { violations } from './gas-mock.mjs';
import { appareil, act } from './grand-commun.mjs';
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const out = '/home/claude/rendu/grand'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const erreurs = [];
let ok = 0, ko = 0; const verifier = (cond, quoi, detail = '') => { if (cond) { ok++; console.log('  ✔', quoi); } else { ko++; console.log('  ✘', quoi, detail); } };
const texte = (p, s) => p.$eval(s, x => x.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');

console.log('\n1. Mac (1440) : navigation latérale');
const M = await appareil(b, 1440, erreurs);
verifier(await M.$eval('.nav-lat', x => getComputedStyle(x).display === 'flex'), 'navigation latérale visible');
verifier(!(await M.$('#app .tuile--magasin')), "pas de tuiles Magasin / Achat à l'accueil (le tableau de bord les remplace)");
const panneaux = await M.$$eval('.tb-panneau__titre', e => e.map(x => x.textContent.trim()));
verifier(['Chiffres clés', 'Rapport du matin', 'Messages', "Ma liste d'achat"].every(t => panneaux.some(x => x.startsWith(t))), 'tableau de bord : chiffres clés, rapport, messages, liste d\'achat', JSON.stringify(panneaux));
verifier(/Ventes à jour au/.test(await texte(M, '.tb-chiffres')), '« Ventes à jour au … » dans les chiffres clés');
const y = await M.$$eval('.tb > .tb-panneau', e => e.slice(0, 3).map(x => Math.round(x.getBoundingClientRect().top)));
verifier(new Set(y).size === 1, 'chiffres, rapport et messages côte à côte (3 colonnes)', JSON.stringify(y));
await M.click('.nav-lat [data-nav*="etiquettes"]'); await M.waitForSelector('.cote__droite canvas[data-planche]');
verifier(await M.$eval('.nav-lat [aria-current="page"]', x => x.textContent.trim()) === 'Étiquettes', 'clic dans la navigation : Étiquettes ouvert et marqué');
const g = await M.$eval('.cote__gauche', x => x.getBoundingClientRect()), d = await M.$eval('.cote__droite', x => x.getBoundingClientRect());
verifier(d.left > g.right - 1 && Math.abs(d.top - g.top) < 2, 'étiquettes : liste à gauche, planche à droite');

console.log('\n2. Recherche toujours visible, code-barres tapé ou collé');
const e1 = await M.evaluate(() => import('/v2/js/donnees.js').then(d => d.lire('etiqSelection', []).then(l => l[0])));
await M.keyboard.press('Escape'); await M.click('body'); await M.keyboard.press('/');
verifier(await M.evaluate(() => document.activeElement.id) === 'nav-rech', '« / » met le curseur dans la recherche');
await M.keyboard.insertText(e1); await M.keyboard.press('Enter');
await M.waitForSelector('.md__detail #fiche-pv', { timeout: 10000 });
verifier(await M.$eval('.md tr[aria-selected="true"]', x => x.dataset.e).catch(() => '') === e1, 'code-barres collé + Entrée : fiche ouverte à droite de la liste');
verifier(!!(await M.$('.md__liste')) && !!(await M.$('.md__detail .carte')), 'maître-détail : liste à gauche, fiche à droite');
await M.fill('#nav-rech', 'evian');
await M.waitForFunction(() => document.querySelector('#md-rech')?.value === 'evian');
const noms = await M.$$eval('.md tbody tr', e => e.map(x => x.querySelector('b').textContent));
verifier(noms.length > 0 && noms.every(n => /evian/i.test(n)), 'recherche par nom : la liste se filtre en direct', JSON.stringify(noms.slice(0, 4)));

console.log('\n3. Colonnes triables');
await M.fill('#nav-rech', ''); await M.fill('#md-rech', ''); await M.dispatchEvent('#md-rech', 'input');
const prix = () => M.$$eval('.md tbody tr', e => e.slice(0, 30).map(x => x.children[1].textContent));
await M.click('[data-md-tri="prix"]'); const p1 = await prix();
const n1 = p1.map(x => parseFloat(x.replace(',', '.'))).filter(x => !isNaN(x));
verifier(n1.length > 5 && n1.every((x, i) => !i || n1[i - 1] >= x), 'clic sur « Prix » : du plus cher au moins cher', p1.slice(0, 5).join(' '));
await M.click('[data-md-tri="prix"]'); const n2 = (await prix()).map(x => parseFloat(x.replace(',', '.'))).filter(x => !isNaN(x));
verifier(n2.every((x, i) => !i || n2[i - 1] <= x), 'second clic : ordre inverse');
await M.click('[data-md-tri="lib"]');
const l1 = await M.$$eval('.md tbody tr b', e => e.slice(0, 20).map(x => x.textContent));
verifier(l1.every((x, i) => !i || l1[i - 1].localeCompare(x, 'fr') <= 0), 'clic sur « Produit » : ordre alphabétique', l1.slice(0, 3).join(' / '));
await act(M, 'liste'); await M.waitForSelector('.tab-triable'); await M.waitForTimeout(2500); // la synchronisation redessine la liste : le tri doit rester
const q = () => M.$$eval('.tab-triable tbody tr', e => e.map(x => +x.children[2].dataset.v));
await M.click('.tab-triable th[data-col="2"] button'); const q1 = await q();
await M.click('.tab-triable th[data-col="2"] button'); await M.evaluate(() => document.querySelector('[data-action="liste"]') || 0); await act(M, 'liste'); const q2 = await q();
verifier(q1.join() === [...q1].sort((a, c) => a - c).join() && q2.join() === [...q1].reverse().join(), 'liste d\'achat : tri par quantité dans les deux sens, gardé quand l\'écran se redessine', `${q1} / ${q2}`);
verifier((await M.$$eval('.tab-triable thead th', e => e.map(x => x.textContent.replace(/[▲▼]/g, '').trim()))).slice(0, 4).join('|') === 'Produit|Fournisseur|Quantité|Pourquoi', 'liste d\'achat : produit, fournisseur, quantité, pourquoi');

console.log('\n4. Clavier : flèches, Entrée, Échap');
await act(M, 'mode', { mode: 'magasin' }); await M.waitForSelector('.md tbody tr');
await M.focus('#md-rech'); await M.keyboard.press('ArrowDown'); await M.keyboard.press('ArrowDown');
const choisi = await M.evaluate(() => document.activeElement.dataset.e);
const deuxieme = await M.$$eval('.md tbody tr', e => e[1].dataset.e);
verifier(choisi === deuxieme, '↓ ↓ depuis la recherche : deuxième ligne choisie');
await M.keyboard.press('Enter'); await M.waitForSelector('.md__detail #fiche-pv');
verifier(await M.$eval('.md tr[aria-selected="true"]', x => x.dataset.e) === deuxieme, 'Entrée : sa fiche s\'ouvre à droite');
verifier(await M.evaluate(() => document.activeElement.dataset?.e) === deuxieme, 'la ligne garde le curseur après l\'ouverture');
await M.keyboard.press('ArrowDown'); await M.keyboard.press('Enter'); await M.waitForTimeout(200);
const troisieme = await M.$$eval('.md tbody tr', e => e[2].dataset.e);
verifier(await M.$eval('.md tr[aria-selected="true"]', x => x.dataset.e) === troisieme, '↓ puis Entrée : la fiche suivante');
await M.keyboard.press('Escape'); await M.waitForTimeout(200);
verifier(!(await M.$('.md tr[aria-selected="true"]')) && !!(await M.$('.md')), 'Échap : la fiche se ferme, la liste reste');
await M.keyboard.press('Escape'); await M.waitForTimeout(200);
verifier(!!(await M.$('.tb-ecran')), 'Échap encore : retour au tableau de bord');
// une feuille de saisie (nom d'étiquette) se ferme avec Échap
await act(M, 'etiquettes'); await M.waitForSelector('[data-action="etiq-modifier"]'); await M.click('[data-action="etiq-modifier"]');
await M.waitForSelector('.feuille-saisie'); const f = await M.$eval('.toast-zone', x => x.getBoundingClientRect());
verifier(Math.abs((f.left + f.width / 2) - 720) < 4 && f.width <= 560, 'feuille de saisie en fenêtre au centre', JSON.stringify(f));
await M.click('body', { position: { x: 700, y: 10 } }).catch(() => { }); await M.keyboard.press('Escape');
verifier(!(await M.$('.feuille-saisie')), 'Échap ferme la feuille');
verifier(await M.evaluate(() => { const s = getSelection(); s.selectAllChildren(document.querySelector('.cote__gauche .ligne--tap .ligne__titre')); return s.toString().length > 0 && getComputedStyle(document.querySelector('#app')).userSelect !== 'none'; }), 'le texte se sélectionne (copier un nom, un code)');

console.log('\n5. Impression de la planche depuis le Mac');
await act(M, 'etiquettes'); await M.waitForSelector('[data-action="etiq-imprimer"]');
await M.evaluate(() => { window.__imprime = 0; window.print = () => { window.__imprime++; }; });
await M.click('[data-action="etiq-imprimer"]'); await M.waitForFunction(() => window.__imprime === 1);
const imp = await M.evaluate(async () => {
  const ims = [...document.querySelectorAll('#impression .impression__page')];
  const out = [];
  for (const im of ims) { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const h = await crypto.subtle.digest('SHA-256', x.getImageData(0, 0, c.width, c.height).data); out.push([c.width, c.height, [...new Uint8Array(h)].slice(0, 8).map(v => v.toString(16).padStart(2, '0')).join('')]); }
  // référence : les pages du moteur (identiques à la V1, test-identique.mjs), pour la même planche
  const m = await import('/v2/js/moteur/etiquettes.js'), d = await import('/v2/js/donnees.js');
  const l = (await d.lire('etiqSelection', [])).map(e => d.etat.produits[e]);
  const ref = [];
  for (const p of await m.pagesGondole(l, '')) { const h = await crypto.subtle.digest('SHA-256', p.c.getContext('2d').getImageData(0, 0, p.c.width, p.c.height).data); ref.push([p.c.width, p.c.height, [...new Uint8Array(h)].slice(0, 8).map(v => v.toString(16).padStart(2, '0')).join('')]); }
  return { out, ref, page: document.getElementById('impression-page')?.textContent };
});
verifier(imp.out.length === 1 && JSON.stringify(imp.out) === JSON.stringify(imp.ref), 'les pages imprimées sont exactement les pixels du moteur de la V1 (2520 × 3564)', JSON.stringify(imp));
verifier(/size:A4 portrait;margin:0/.test(imp.page || ''), '@page : A4, marge 0');
await M.emulateMedia({ media: 'print' });
const pos = await M.evaluate(() => { const r = document.querySelector('#impression .impression__page').getBoundingClientRect(); const vis = [...document.body.children].filter(x => x.id !== 'impression' && getComputedStyle(x).display !== 'none').map(x => x.id || x.className); return { x: r.left, y: r.top, w: r.width, h: r.height, vis }; });
verifier(Math.abs(pos.x) < 0.01 && Math.abs(pos.y) < 0.01 && Math.abs(pos.w - 210 / 25.4 * 96) < 0.05 && Math.abs(pos.h - 297 / 25.4 * 96) < 0.05 && !pos.vis.length, 'à l\'impression : la page seule, en haut à gauche, 210 × 297 mm (aucune mise à l\'échelle)', JSON.stringify(pos));
// rendu de la page imprimée à 12 px/mm, comparé aux pixels du moteur
await M.evaluate(() => { window.__png = document.querySelector('#impression .impression__page').src; });
fs.writeFileSync(out + '/impression-ref.png', Buffer.from((await M.evaluate(() => window.__png)).split(',')[1], 'base64'));
const pdf = await M.pdf({ preferCSSPageSize: true, printBackground: true });
fs.writeFileSync(out + '/impression-mac.pdf', pdf);
const info = execSync(`pdfinfo ${out}/impression-mac.pdf`).toString();
verifier(/Pages:\s+1\b/.test(info) && /Page size:\s+59[45]\.\d+ x 841\.\d+ pts \(A4\)/.test(info), 'PDF d\'impression : 1 page A4', info.match(/Pages.*|Page size.*/g)?.join(' · '));
// l'image posée dans le PDF : sa taille en pixels, sa résolution (12 px/mm = 305 ppi : aucune mise à l'échelle), sans compression avec perte, et ses pixels
const liste = execSync(`pdfimages -list ${out}/impression-mac.pdf`).toString().trim().split('\n').slice(2).map(l => l.trim().split(/\s+/));
execSync(`pdfimages -png ${out}/impression-mac.pdf ${out}/impression-extrait`);
const memes = execSync(`python3 -c "
from PIL import Image, ImageChops
a=Image.open('${out}/impression-ref.png').convert('RGB'); b=Image.open('${out}/impression-extrait-000.png').convert('RGB')
print(a.size==b.size and ImageChops.difference(a,b).getbbox() is None)
"`).toString().trim();
verifier(liste.length === 1 && liste[0][3] === '2520' && liste[0][4] === '3564' && liste[0][12] === '305' && liste[0][13] === '305' && liste[0][8] !== 'jpeg', 'dans le PDF d\'impression : une image de 2520 × 3564 à 305 ppi (12 px/mm, échelle 100 %), sans compression avec perte', JSON.stringify(liste));
verifier(memes === 'True', 'pixels de l\'image imprimée identiques à ceux du moteur (donc à la V1)', memes);
await M.emulateMedia({ media: 'screen' });
verifier((await M.evaluate(() => import('/v2/js/donnees.js').then(d => d.lire('etiqHistorique', [])))).length >= 1, 'la planche imprimée entre dans l\'historique (étiquettes à refaire mises à jour)');

console.log('\n6. iPad portrait (820) : navigation compacte');
const I = await appareil(b, 820, erreurs);
verifier(await I.$eval('.nav-lat', x => Math.round(x.getBoundingClientRect().width)) === 96, 'navigation compacte de 96 px');
await I.click('.nav-lat__rech'); await I.waitForSelector('#md-rech'); await I.waitForTimeout(150);
verifier(await I.evaluate(() => document.activeElement.id) === 'md-rech', 'la loupe ouvre la liste des produits, curseur dans la recherche');
const cibles = await I.$$eval('.nav-lat__item', e => Math.min(...e.map(x => x.getBoundingClientRect().height)));
verifier(cibles >= 48, 'boutons de navigation de 48 px au moins (tactile)', cibles);

console.log('\n7. iPhone (375) : rien de tout ça');
const T = await appareil(b, 375, erreurs);
verifier(await T.$eval('.nav-lat', x => getComputedStyle(x).display === 'none') && !(await T.evaluate(() => document.documentElement.classList.contains('grand'))), 'pas de navigation latérale ni de classe « grand »');
verifier(!!(await T.$('#app .tuile--magasin')), 'accueil avec ses tuiles, comme avant');
await act(T, 'etiquettes'); await T.waitForSelector('[data-action="etiq-pdf"]');
verifier(!(await T.$('[data-action="etiq-imprimer"]')), 'étiquettes : « Créer le PDF » comme avant, pas de bouton Imprimer');
await T.setViewportSize({ width: 812, height: 375 }); await T.waitForTimeout(300);
verifier(!(await T.evaluate(() => document.documentElement.classList.contains('grand'))), 'iPhone couché (812 × 375) : toujours la mise en page iPhone');

await b.close();
console.log(`\n${ok} vérifications passées, ${ko} en échec.`);
console.log('violations', JSON.stringify(violations)); console.log('erreurs', JSON.stringify(erreurs));
if (ko || erreurs.length || violations.length) process.exitCode = 1;
