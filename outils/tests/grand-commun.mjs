// Outils communs aux tests « grand écran » : un appareil relié au faux Drive, avec le même état de départ partout.
import { monDrive } from './gas-mock.mjs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test';
const URL_EXEC = 'https://script.google.com/macros/s/AKfycbTEST_abc-123/exec';
export const HAUTEUR = { 375: 812, 402: 874, 414: 896, 820: 1180, 1024: 1366, 1180: 820, 1440: 900 };
/** Clique une action de l'appli, comme le ferait un bouton (même chemin que la navigation latérale). */
export const act = (p, action, data = {}) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.hidden = true; x.dataset.action = a; Object.assign(x.dataset, d); document.getElementById('app').appendChild(x); x.click(); x.remove(); }, [action, data]);

export async function appareil(b, w, erreurs = []) {
  const { ctx, props } = monDrive(); props.CLE_APPLI = CLE; ctx.installer(); // un Drive neuf par appareil
  const telephone = w < 700;
  const c = await b.newContext({ viewport: { width: w, height: HAUTEUR[w] || 900 }, deviceScaleFactor: 1, isMobile: telephone, hasTouch: w < 1400, acceptDownloads: true });
  await c.clock.setFixedTime(new Date('2026-11-29T10:00:00'));
  await c.route('https://script.google.com/**', async r => { const res = ctx.doPost({ postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: res.texte }); });
  await c.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"status":0}' }));
  const p = await c.newPage(); p.on('pageerror', e => erreurs.push(`${w}: ${e.message}`));
  await p.goto('http://localhost:8766/v2/'); await p.waitForSelector('[data-action="reglages"]');
  await act(p, 'reglages'); await p.fill('#drv-url', URL_EXEC); await p.fill('#drv-cle', CLE); await p.click('#app [data-action="relier"]');
  await p.waitForSelector('[data-action="delier"]'); await p.click('#app [data-action="app-nom"][data-n="Moi"]'); await act(p, 'fin-reglages');
  await p.waitForFunction(() => import('/v2/js/donnees.js').then(d => Object.values(d.etat.produits).filter(o => (o.q || 0) >= 100).length > 50), null, { timeout: 120000, polling: 1000 });
  await p.waitForTimeout(1500);
  // état de départ identique partout : planche, liste d'achat, deux messages, chiffres de démonstration
  await p.evaluate(async () => {
    const d = await import('/v2/js/donnees.js');
    const choisir = () => Object.values(d.etat.produits).filter(o => o.base && o.prix > 0 && /^[3-9]\d{12}$/.test(o.e) && !/FRUIT|LEG/i.test(o.dep || '')).filter(o => (o.q || 0) >= 100).sort((a, b) => a.e.localeCompare(b.e));
    let P = choisir(); for (let i = 0; i < 60 && P.length < 6; i++) { await new Promise(r => setTimeout(r, 1000)); P = choisir(); } // les ventes arrivent après les produits
    if (!P.length) throw new Error("aucun produit : " + Object.keys(d.etat.produits).length + " " + document.body.textContent.slice(0, 300));
    const six = P.slice(0, 6);
    await d.ecrire('etiqSelection', six.map(o => o.e));
    await d.ecrire('liste', six.slice(0, 4).map((o, i) => ({ e: o.e, lib: o.lib, qte: 6 + i * 3, raison: `conseil 7 j · ${20 + i * 7} vendus en 4 sem.`, date: '2026-11-28T18:00:00.000Z' })));
    await d.ecrire('listeAEnvoyer', true);
    await d.ecrire('messages', { m1: { de: 'p-papa', deNom: 'Papa', a: 'magasin', t: '2026-11-29T08:12:00.000Z', texte: 'Le frigo du fond fait du bruit, à regarder.' }, m2: { de: 'p-papa', deNom: 'Papa', a: 'magasin', t: '2026-11-29T09:40:00.000Z', texte: 'Plus de pois chiches en rayon.', e: six[0].e, lib: six[0].lib } });
    const jours = []; for (let i = 400; i >= 2; i--) { const x = new Date(Date.UTC(2026, 10, 29) - i * 864e5); const k = x.toISOString().slice(0, 10).replace(/-/g, ''); const ca = 900 + (x.getUTCDay() === 6 ? 400 : 0) + (i % 7) * 25; jours.push([k, ca, ca * 0.3, ca * 0.65, ca * 0.05, Math.round(ca / 14)]); }
    await d.ecrire('caJours', jours); await d.ecrire('ventesNF', { au: '2026-11-27', moisAPreparer: 0 });
  });
  await p.reload(); await p.waitForFunction(() => /produits/.test(document.body.textContent), null, { timeout: 120000 }); await p.waitForTimeout(3000);
  return p;
}

