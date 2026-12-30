// Captures « comme sur un iPhone » : ce que Chrome ne montre pas tout seul.
// 1. Safari écrit le texte des boutons en bleu quand la feuille de style ne dit rien : même règle ici, à la plus basse priorité.
// 2. Encoche et barre du bas : vraies marges de sécurité de chaque téléphone.
// 3. Clavier : non simulé (à essayer sur un vrai iPhone).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { monDrive } from './gas-mock.mjs';
export const TELEPHONES = {
  papa: { nom: 'Papa', width: 375, height: 812, top: 50, bottom: 34 },
  moi: { nom: 'Moi', width: 402, height: 874, top: 62, bottom: 34 },
  caisse: { nom: 'Caisse', width: 414, height: 896, top: 44, bottom: 34 }
};
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test', URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
export const act = (p, action, data = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [action, data]);
export const navigateur = () => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--font-render-hinting=none'] });
export async function iphone(b, qui, { heure = '2026-12-30T09:00:00', nf525 = '', erreurs = [], echelle = 2 } = {}) {
  const T = TELEPHONES[qui], { ctx, props } = monDrive(nf525 ? { nf525 } : {}); props.CLE_APPLI = CLE; ctx.installer();
  if (nf525) for (let i = 0; i < 6; i++) ctx.preparerJours(600000);
  const c = await b.newContext({ viewport: { width: T.width, height: T.height }, deviceScaleFactor: echelle, isMobile: true, hasTouch: true, acceptDownloads: true });
  await c.clock.setFixedTime(new Date(heure));
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"status":0}' }));
  await c.addInitScript(() => { const f = () => { const s = document.createElement('style'); s.textContent = '@layer safari{button,select,input,textarea{color:#007aff}}'; document.head.prepend(s); }; document.head ? f() : document.addEventListener('DOMContentLoaded', f); });
  const p = await c.newPage(); p.on('pageerror', e => erreurs.push(`${qui}: ${e.message}`));
  const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: T.top, topMax: T.top, bottom: T.bottom, bottomMax: T.bottom } });
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('[data-action="reglages"]');
  await act(p, 'reglages'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('#app [data-action="relier"]');
  await p.waitForSelector('[data-action="delier"]'); await p.click(`#app [data-action="app-nom"][data-n="${T.nom}"]`); await p.waitForFunction(n => import('/v2/js/qui.js').then(q => q.nomAppareil() === n && document.querySelector('#nom-app')?.value === n), T.nom); await act(p, 'fin-reglages');
  await p.waitForFunction(() => import('/v2/js/donnees.js').then(d => Object.keys(d.etat.produits).length > 100), null, { timeout: 180000, polling: 1000 });
  await p.waitForTimeout(6000); await p.reload(); await p.waitForTimeout(5000);
  p.telephone = T; return p;
}
