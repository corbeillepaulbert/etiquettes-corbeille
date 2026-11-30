// Fabrique les fichiers de la marque PILOT (session 18) à partir de la géométrie du logo B « Scan » (v2/marque/pilot-logo.svg) :
//  - icônes de l'appli (v2/icones/) : apple-touch-icon 180, manifeste 192 et 512, maskable 512, favicon 32 et SVG ;
//  - écrans de démarrage iOS (v2/icones/demarrage-*.png) ;
//  - fonds d'écran du téléphone Caisse, iPhone XS Max 1242 × 2688 (v2/marque/) : écran verrouillé et écran d'accueil ;
//  - coque iPhone XS Max (v2/marque/) : fichier d'impression PNG 300 dpi + PDF, repères séparés (PNG transparent, SVG, PDF) et aperçu.
// Rendu par le Chrome sans écran déjà installé (Playwright), aucun paquet à installer. Le mot « PILOT » est en Inter Display ExtraBold
// (800) dans les images : SF Pro Rounded n'existe que sur les appareils Apple ; dans l'appli, la pile --font-titre l'utilise sur iPhone.
// Usage : node outils/marque/fabriquer.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ICONES = path.join(racine, 'v2/icones'), MARQUE = path.join(racine, 'v2/marque');
// mêmes valeurs que les variables --marque-* de v2/css/tokens.css
const NUIT = '#1B1F3B', NUIT2 = '#262B52', ABRICOT = '#E9893F', BLANC = '#FFFFFF', GRIS = '#C9CCE0';
const BARRES = [[24, 6], [32, 3], [37, 5], [44, 2], [48, 6], [56, 3], [61, 5], [68, 2], [72, 5], [79, 3]];
let n = 0;
/** Le logo en SVG (viewBox 0 0 100 100). `fond` : couleur du carré ou null. Id de clipPath unique à chaque copie. */
function logo({ fond = NUIT, p = BLANC, x = 0, y = 0, taille = 100, echelle = 1 } = {}) {
  const id = 'pilot-p-' + (++n);
  const t = echelle === 1 ? '' : ` transform="translate(50 50) scale(${echelle}) translate(-50 -50)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" x="${x}" y="${y}" width="${taille}" height="${taille}">`
    + (fond ? `<rect width="100" height="100" fill="${fond}"/>` : '')
    + `<defs><clipPath id="${id}" clip-rule="evenodd"><path clip-rule="evenodd" d="M24 14 H56 A26 26 0 0 1 56 66 H42 V86 H24 Z M42 30 H55 A10 10 0 0 1 55 50 H42 Z"/></clipPath></defs>`
    + `<g${t}><g clip-path="url(#${id})" fill="${p}">${BARRES.map(([bx, w]) => `<rect x="${bx}" y="10" width="${w}" height="80"/>`).join('')}</g>`
    + `<rect x="12" y="56" width="76" height="5" rx="2.5" fill="${ABRICOT}"/></g></svg>`;
}
/** Motif discret de barres de code-barres (tiré une fois, toujours le même : graine fixe). */
function motif(l, h, { haut = 0, opacite = 1, couleur = NUIT2 } = {}) {
  let g = 7, r = () => (g = (g * 16807) % 2147483647) / 2147483647, x = 0, s = '';
  while (x < l) { const w = [4, 8, 12, 4, 16, 6][Math.floor(r() * 6)] * l / 1242, e = [6, 10, 14, 8][Math.floor(r() * 4)] * l / 1242; s += `<rect x="${x.toFixed(1)}" y="${haut}" width="${w.toFixed(1)}" height="${h - haut}"/>`; x += w + e; }
  return `<g fill="${couleur}" opacity="${opacite}">${s}</g>`;
}
const page = (l, h, corps, fond = NUIT) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${l}px;height:${h}px;overflow:hidden;background:${fond ?? 'transparent'}}svg{display:block}text{font-family:"Inter Display","Inter",sans-serif}</style></head><body>${corps}</body></html>`;

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function png(fichier, l, h, html, { transparent = false } = {}) {
  const c = await b.newContext({ viewport: { width: l, height: h }, deviceScaleFactor: 1 }); const p = await c.newPage();
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: fichier, omitBackground: transparent }); await c.close(); console.log('écrit', path.relative(racine, fichier), `${l}×${h}`);
}
async function pdf(fichier, lmm, hmm, html) {
  const c = await b.newContext(); const p = await c.newPage(); await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: fichier, width: lmm + 'mm', height: hmm + 'mm', printBackground: true, pageRanges: '1' }); await c.close(); console.log('écrit', path.relative(racine, fichier), `${lmm} × ${hmm} mm`);
}

// ---------- icônes ----------
const carre = (t, echelle = 0.84) => page(t, t, logo({ taille: t, echelle }));
for (const [f, t] of [['icone-180.png', 180], ['icone-192.png', 192], ['icone-512.png', 512], ['favicon-32.png', 32]]) await png(path.join(ICONES, f), t, t, carre(t, t < 64 ? 1 : 0.84)); // favicon : le logo plein cadre, pour rester lisible à 32 px
// maskable : tout le dessin dans le cercle central de 80 % (Android découpe en cercle, en goutte ou en carré arrondi)
await png(path.join(ICONES, 'icone-512-maskable.png'), 512, 512, carre(512, 0.72));
n = 0; fs.writeFileSync(path.join(ICONES, 'favicon.svg'), logo().replace('<svg ', '<svg width="32" height="32" ').replace(/ x="0" y="0" width="100" height="100"/, ''));
console.log('écrit v2/icones/favicon.svg');

// ---------- écrans de démarrage iOS : fond Nuit, logo centré, « PILOT » dessous ----------
const DEMARRAGE = [['demarrage-1125x2436.png', 1125, 2436], ['demarrage-1080x2340.png', 1080, 2340], ['demarrage-1206x2622.png', 1206, 2622], ['demarrage-1242x2688.png', 1242, 2688]];
for (const [f, l, h] of DEMARRAGE) {
  const t = Math.round(l * 0.36), x = (l - t) / 2, y = h / 2 - t * 0.62;
  await png(path.join(ICONES, f), l, h, page(l, h, `<svg width="${l}" height="${h}" viewBox="0 0 ${l} ${h}">${logo({ fond: null, x, y, taille: t })}
    <text x="${l / 2}" y="${y + t + l * 0.11}" text-anchor="middle" font-weight="800" font-size="${Math.round(l * 0.085)}" letter-spacing="${Math.round(l * 0.008)}" fill="${BLANC}">PILOT</text></svg>`));
}

// ---------- fonds d'écran iPhone XS Max (1242 × 2688) ----------
// Repères (pixels) : heure et date de l'écran verrouillé dans le quart du haut (0 → 672) ; boutons lampe et appareil photo
// et barre du bas sous 2380 ; sur l'écran d'accueil, le dock occupe le bas à partir d'environ 2300.
const L = 1242, H = 2688;
function fond(variante) {
  const verrou = variante === 'verrouille';
  const t = verrou ? 520 : 400, x = (L - t) / 2, y = verrou ? 1180 : 1300;
  return `<svg width="${L}" height="${H}" viewBox="0 0 ${L} ${H}">
    <defs><linearGradient id="dg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NUIT}"/><stop offset=".62" stop-color="${NUIT}"/><stop offset="1" stop-color="#151831"/></linearGradient>
    <linearGradient id="mg" gradientUnits="userSpaceOnUse" x1="0" y1="${verrou ? 1900 : 1980}" x2="0" y2="${H}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></linearGradient>
    <mask id="mm"><rect width="${L}" height="${H}" fill="url(#mg)"/></mask></defs>
    <rect width="${L}" height="${H}" fill="url(#dg)"/>
    <g mask="url(#mm)">${motif(L, H, { haut: verrou ? 1900 : 1980, opacite: verrou ? .9 : .7 })}</g>
    ${logo({ fond: null, x, y, taille: t })}
    <text x="${L / 2}" y="${y + t + 120}" text-anchor="middle" font-weight="800" font-size="${verrou ? 112 : 92}" letter-spacing="10" fill="${BLANC}">PILOT</text>
    ${verrou ? `<text x="${L / 2}" y="${y + t + 200}" text-anchor="middle" font-weight="500" font-size="50" fill="${GRIS}">La Corbeille Paul Bert</text>` : ''}
  </svg>`;
}
await png(path.join(MARQUE, 'fond-xsmax-verrouille.png'), L, H, page(L, H, fond('verrouille')));
await png(path.join(MARQUE, 'fond-xsmax-accueil.png'), L, H, page(L, H, fond('accueil')));

// ---------- coque iPhone XS Max ----------
// Gabarit standard : coque 79 × 161 mm, coins arrondis (rayon 9 mm), fond perdu 3 mm de chaque côté → document 85 × 167 mm.
// Zone de l'appareil photo à laisser libre : en haut à gauche, 25 × 40 mm, à 4 mm des bords de la coque, coins arrondis de 7 mm.
// Dessin vu de dos (comme la coque posée devant soi) : l'appareil photo est donc en haut à gauche.
const FP = 3, CL = 79, CH = 161, DL = CL + 2 * FP, DH = CH + 2 * FP, RAYON = 9, PHOTO = { x: 4, y: 4, l: 25, h: 40, r: 7 };
function coque({ art = true, reperes = false } = {}) {
  const t = 56, lx = FP + (CL - t) / 2, ly = FP + 58; // logo de 52 mm, sous la zone photo, centré sur la coque
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${DL}mm" height="${DH}mm" viewBox="0 0 ${DL} ${DH}">
  ${art ? `<g id="dessin">
    <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NUIT}"/><stop offset=".7" stop-color="${NUIT}"/><stop offset="1" stop-color="#151831"/></linearGradient>
    <linearGradient id="cm" gradientUnits="userSpaceOnUse" x1="0" y1="128" x2="0" y2="${DH}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient><mask id="cmm"><rect width="${DL}" height="${DH}" fill="url(#cm)"/></mask></defs>
    <rect width="${DL}" height="${DH}" fill="url(#cg)"/>
    <g mask="url(#cmm)">${motif(DL, DH, { haut: 128, opacite: .8 })}</g>
    ${logo({ fond: null, x: lx, y: ly, taille: t })}
    <text x="${DL / 2}" y="${FP + CH - 12}" text-anchor="middle" font-weight="700" font-size="4.2" letter-spacing=".35" fill="${BLANC}">PILOT · La Corbeille Paul Bert</text>
  </g>` : ''}
  ${reperes ? `<g id="reperes" fill="none" stroke-width=".3">
    <rect x=".15" y=".15" width="${DL - .3}" height="${DH - .3}" stroke="#00A0E0" stroke-dasharray="1.5 1"/>
    <rect x="${FP}" y="${FP}" width="${CL}" height="${CH}" rx="${RAYON}" stroke="#E5007E"/>
    <rect x="${FP + PHOTO.x}" y="${FP + PHOTO.y}" width="${PHOTO.l}" height="${PHOTO.h}" rx="${PHOTO.r}" stroke="#E5007E" stroke-dasharray="1 .8"/>
    <g fill="#E5007E" stroke="none" font-family="Inter, sans-serif" font-size="2.2">
      <text x="${FP + 2}" y="${DH - 1}">fond perdu 3 mm (bleu)</text><text x="${FP + PHOTO.x + 2}" y="${FP + PHOTO.y + PHOTO.h + 3.5}">appareil photo : laisser libre</text>
      <text x="${DL - FP - 2}" y="${FP + CH - 3}" text-anchor="end">coque 79 × 161 mm</text></g></g>` : ''}
</svg>`;
}
const PX = mm => Math.round(mm / 25.4 * 300);
const pageCoque = (svg, fond = NUIT) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:${DL}mm ${DH}mm;margin:0}html,body{margin:0;background:${fond ?? 'transparent'}}svg{display:block;width:${DL}mm;height:${DH}mm}text{font-family:"Inter Display","Inter",sans-serif}</style></head><body>${svg}</body></html>`;
// PNG à 300 dpi : la page fait DL × DH mm, rendue avec le facteur qui donne 300 points par pouce
async function pngCoque(fichier, svg, transparent = false) {
  const w = Math.round(DL / 25.4 * 96), h = Math.round(DH / 25.4 * 96), f = 300 / 96;
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: f }); const p = await c.newPage();
  await p.setContent(pageCoque(svg, transparent ? null : NUIT)); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: fichier, omitBackground: transparent, clip: { x: 0, y: 0, width: DL / 25.4 * 96, height: DH / 25.4 * 96 } }); await c.close();
  // 300 dpi écrits dans le fichier (pHYs), pour que l'imprimeur lise la bonne taille
  execFileSync('convert', [fichier, '-resize', `${PX(DL)}x${PX(DH)}!`, '-units', 'PixelsPerInch', '-density', '300', fichier]);
  console.log('écrit', path.relative(racine, fichier), execFileSync('identify', ['-format', '%w×%h px, %x × %y', fichier]).toString());
}
await pngCoque(path.join(MARQUE, 'coque-xsmax-impression.png'), coque());
await pngCoque(path.join(MARQUE, 'coque-xsmax-reperes.png'), coque({ art: false, reperes: true }), true);
await pngCoque(path.join(MARQUE, 'coque-xsmax-apercu.png'), coque({ reperes: true }));
await pdf(path.join(MARQUE, 'coque-xsmax-impression.pdf'), DL, DH, pageCoque(coque()));
await pdf(path.join(MARQUE, 'coque-xsmax-reperes.pdf'), DL, DH, pageCoque(coque({ art: false, reperes: true }), '#fff'));
fs.writeFileSync(path.join(MARQUE, 'coque-xsmax-reperes.svg'), coque({ art: false, reperes: true }));
console.log('attendu :', PX(DL), '×', PX(DH), 'px à 300 dpi');
await b.close();
