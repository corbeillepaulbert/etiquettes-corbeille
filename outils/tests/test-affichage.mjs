// Affichage comme sur l'iPhone (données fictives : lancer d'abord `python3 outils/tests/aide-donnees.py`).
// Sur les trois téléphones, chaque écran : aucun bouton en bleu (couleur par défaut de Safari), aucun bloc tassé dont le texte déborde,
// rien plus large que l'écran, et sur l'accueil le bouton Scanner ne recouvre rien.
// NF525=/home/claude/nf525-test ajoute les tickets réels : sans eux, le Rapport du matin et Mon objectif sont vides, donc pas vérifiés. ECRANS=rapport,objectif : ces écrans seulement.
// Usage : node outils/tests/lancer.mjs test-affichage.mjs
import { TELEPHONES, navigateur, iphone, act } from './iphone.mjs';
const ECRANS = process.env.ECRANS ? process.env.ECRANS.split(',') : ['accueil', 'mode-magasin', 'mode-achat', 'conseil', 'liste', 'ventes', 'rapport', 'etiquettes', 'a-traiter', 'messages', 'objectif', 'abc', 'panier', 'dormants', 'nouveaux', 'noms', 'prix', 'hebdo', 'crees', 'inconnus', 'ramadan', 'affiches', 'mode-inventaire', 'reglages'];
const b = await navigateur(), erreurs = [], defauts = [];
for (const qui of Object.keys(TELEPHONES)) {
  const p = await iphone(b, qui, { erreurs, echelle: 1, nf525: process.env.NF525 || '' });
  for (const n of ECRANS) {
    if (n.startsWith('mode-')) await act(p, 'mode', { mode: n.slice(5) }); else await act(p, n);
    await p.waitForTimeout(900);
    const d = await p.evaluate(() => {
      const W = innerWidth, nom = x => `${x.tagName}.${x.className} « ${x.textContent.trim().slice(0, 30)} »`;
      const vus = [...document.querySelectorAll('#app *')].filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
      const cs = x => getComputedStyle(x), out = [];
      for (const x of vus) {
        if (cs(x).color === 'rgb(0, 122, 255)') out.push('bleu ' + nom(x));
        if (x.closest('.scr__corps') && !x.closest('svg') && cs(x).overflowY === 'visible' && cs(x).display !== 'inline' && x.scrollHeight > x.clientHeight + 6) out.push('tassé ' + nom(x));
        if (x.getBoundingClientRect().right > W + 1 && !x.closest('svg,.ven-puces')) out.push('trop large ' + nom(x));
      }
      const corps = document.querySelector('.scr__corps'), scan = document.querySelector('#app [data-action="scanner"]');
      if (corps && scan && !corps.contains(scan) && scan.getBoundingClientRect().top < corps.getBoundingClientRect().bottom - 1) out.push('Scanner recouvre le contenu');
      return [...new Set(out)].slice(0, 6);
    });
    if (d.length) defauts.push(`${qui} ${n} : ${d.join(' | ')}`);
  }
  await p.context().close();
}
console.log(defauts.length ? defauts.join('\n') : `OK ${ECRANS.length} écrans sur ${Object.keys(TELEPHONES).length} téléphones : pas de bleu, rien de tassé, rien de trop large`);
console.log('erreurs', [...new Set(erreurs)]);
await b.close(); process.exit(defauts.length || erreurs.length ? 1 : 0);
