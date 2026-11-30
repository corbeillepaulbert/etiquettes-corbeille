// Refait la plaquette PILOT (session 18) : v2/teaser/corbeille-teaser.pdf (A4, une page par bénéfice) et v2/teaser/corbeille-story.png (1080 × 1920).
// Données d'exemple inventées (v2/teaser/donnees-exemple.js). Captures de contrôle de chaque page dans /home/claude/rendu/plaquette/.
// Usage : node outils/tests/lancer.mjs plaquette.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const T = '/home/claude/etiquettes-corbeille/v2/teaser', OUT = '/home/claude/rendu/plaquette';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const erreurs = [];
const c = await b.newContext({ viewport: { width: 1080, height: 1527 }, deviceScaleFactor: 1, locale: 'fr-FR' });
const p = await c.newPage(); p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => m.type() === 'error' && erreurs.push(m.text()));
await p.goto('http://localhost:8766/v2/teaser/index.html'); await p.waitForSelector('body[data-pret]'); await p.evaluate(() => document.fonts.ready);
const n = await p.locator('section.page').count();
// contrôle : rien ne dépasse de sa page (titre, phrase, maquette)
const deborde = await p.evaluate(() => [...document.querySelectorAll('section.page')].map((s, i) => { const r = s.getBoundingClientRect(); const out = [...s.querySelectorAll('.entete,.tel,.ipad,.planche,.sommaire,.piliers,.trois__noms')].filter(e => { const q = e.getBoundingClientRect(); return q.bottom > r.bottom + 1 || q.top < r.top - 1; }); const ent = s.querySelector('.entete'), m = s.querySelector('.tel,.ipad,.planche,.sommaire,.piliers,.trois'); const chev = ent && m && ent.getBoundingClientRect().bottom > m.getBoundingClientRect().top - 10; return (out.length || chev) ? `page ${i + 1}${chev ? ' (titre sur la maquette)' : ''}` : ''; }).filter(Boolean));
for (let i = 0; i < n; i++) await p.locator('section.page').nth(i).screenshot({ path: `${OUT}/page-${String(i + 1).padStart(2, '0')}.png` });
await p.pdf({ path: `${T}/corbeille-teaser.pdf`, format: 'A4', scale: 210 / (1080 / 96 * 25.4), printBackground: true });
const s = await b.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, locale: 'fr-FR' }); const q = await s.newPage(); q.on('pageerror', e => erreurs.push(e.message));
await q.goto('http://localhost:8766/v2/teaser/story.html'); await q.waitForSelector('body[data-pret]'); await q.evaluate(() => document.fonts.ready);
await q.screenshot({ path: `${T}/corbeille-story.png` });
console.log(`${n} pages · PDF et story écrits · débordements :`, deborde, '· erreurs :', erreurs);
await b.close();
