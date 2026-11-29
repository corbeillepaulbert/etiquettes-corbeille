// PILOT en grand (iPad, Mac) : captures de chaque écran aux largeurs 375, 402, 414 (iPhone) et 820, 1024, 1180, 1440 (iPad, Mac).
// Usage : node outils/tests/lancer.mjs test-grand-ecran.mjs   (variable DOSSIER=avant|apres, par défaut « apres »)
// Puis : python3 outils/tests/comparer-captures.py /home/claude/rendu/grand/avant /home/claude/rendu/grand/apres  (iPhone : aucune différence)
// L'heure du navigateur est figée (29/11/2026 10 h) pour que deux passages donnent les mêmes images.
// Chiffres de ventes de l'accueil : valeurs de démonstration écrites dans la base du navigateur (pas de tickets réels dans le test).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { violations } from './gas-mock.mjs';
import { appareil as nouvelAppareil, act, HAUTEUR } from './grand-commun.mjs';
import fs from 'node:fs';
const DOSSIER = process.env.DOSSIER || 'apres';
const out = `/home/claude/rendu/grand/${DOSSIER}`; fs.mkdirSync(out, { recursive: true });
const LARGEURS = (process.env.LARGEURS || '375,402,414,820,1024,1180,1440').split(',').map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const erreurs = [];
let ok = 0, ko = 0; const verifier = (cond, quoi, detail = '') => { if (cond) { ok++; console.log('  ✔', quoi); } else { ko++; console.log('  ✘', quoi, detail); } };

const ECRANS = [
  ['accueil', p => act(p, 'accueil')],
  ['magasin', p => act(p, 'mode', { mode: 'magasin' })],
  ['fiche', async p => { await act(p, 'mode', { mode: 'magasin' }); const e = await p.evaluate(() => import('/v2/js/donnees.js').then(d => d.lire('etiqSelection', []).then(l => l[1]))); await act(p, 'ouvrir-fiche', { e }); }],
  ['achat', p => act(p, 'mode', { mode: 'achat' })],
  ['fiche-achat', async p => { await act(p, 'mode', { mode: 'achat' }); const e = await p.evaluate(() => import('/v2/js/donnees.js').then(d => d.lire('etiqSelection', []).then(l => l[2]))); await act(p, 'ouvrir-fiche', { e }); }],
  ['conseil', p => act(p, 'conseil')],
  ['conseil-four', async p => { await act(p, 'conseil'); await p.waitForTimeout(300); const f = await p.$eval('#app [data-action="cons-four"]', x => x.dataset.f).catch(() => ''); if (f) await act(p, 'cons-four', { f }); }],
  ['liste', p => act(p, 'liste')],
  ['etiquettes', p => act(p, 'etiquettes')],
  ['a-traiter', p => act(p, 'a-traiter')],
  ['messages', p => act(p, 'messages')],
  ['reglages', p => act(p, 'reglages')],
  ['inventaire', async p => { await act(p, 'mode', { mode: 'inventaire' }); await p.waitForSelector('[data-ecran="inv-preparer"], [data-ecran="inv-gerant"]'); if (await p.$('#app [data-action="inv-ouvrir"]')) { await p.click('#app [data-action="inv-ouvrir"]'); await p.waitForSelector('[data-ecran="inv-gerant"]', { timeout: 30000 }); } }],
];

for (const w of LARGEURS) {
  console.log(`\nLargeur ${w}`);
  const p = await nouvelAppareil(b, w, erreurs);
  for (const [nom, aller] of ECRANS) {
    await aller(p); await p.waitForTimeout(nom === 'etiquettes' ? 1500 : 500);
    await p.evaluate(() => document.querySelectorAll('.scr__corps,.md__liste,.md__detail').forEach(x => x.scrollTop = 0));
    await p.screenshot({ path: `${out}/${w}-${nom}.png` });
    if (w >= 700 && DOSSIER === 'apres') {
      // aucun débordement horizontal, texte de 18 px au moins, cibles de 48 px au moins
      const m = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        const deb = [...document.querySelectorAll('body *')].filter(e => vis(e) && e.getBoundingClientRect().right > W + 1 && !e.closest('.md__liste-corps,.tab-defile')).slice(0, 3).map(e => e.className || e.tagName);
        const petits = [...document.querySelectorAll('body *')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18 && !e.closest('svg,canvas,.etat,.abc')).slice(0, 3).map(e => `${e.tagName}.${e.className} ${getComputedStyle(e).fontSize} « ${e.textContent.trim().slice(0, 20)} »`);
        const cibles = [...document.querySelectorAll('button,a.btn,[data-action],input,select')].filter(e => vis(e) && !e.closest('.msg__texte') && e.tagName !== 'TR' && ((/checkbox|radio/.test(e.type) && e.closest('label') ? e.closest('label') : e).getBoundingClientRect().height < 47.5)).slice(0, 3).map(e => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().height)} px`);
        return { deb, petits, cibles };
      });
      verifier(!m.deb.length && !m.petits.length && !m.cibles.length, `${w} ${nom} : pas de débordement, texte ≥ 18 px, cibles ≥ 48 px`, JSON.stringify(m));
    }
  }
  await p.context().close();
}
await b.close();
console.log(`\n${ok} vérifications passées, ${ko} en échec.`);
console.log('violations', JSON.stringify(violations)); console.log('erreurs', JSON.stringify(erreurs));
if (ko || erreurs.length || violations.length) process.exitCode = 1;
