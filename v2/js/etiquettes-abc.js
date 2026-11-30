// Lettre du classement A/B/C/D sur les étiquettes (demande du gérant du 30/11/2026, maquette validée).
// Le moteur (moteur/etiquettes.js, repris de la V1) n'est PAS modifié : option désactivée, on appelle pagesGondole tel quel.
// Option active : mêmes pages, mêmes positions, mêmes appels labelStd / labelTop / modelOf, puis la pastille par-dessus.
// Seuls les pixels des pastilles diffèrent de la planche de la V1 ; un produit sans classe n'a pas de pastille (rien d'inventé).
import { labelStd, labelTop, modelOf, pagesGondole, PXMM, F } from './moteur/etiquettes.js';

/** Dessin validé, dans le repère de l'étiquette (529 × 280) : carré noir 40 × 40, coins de 7, lettre blanche InterE 900 30 px. */
export const PASTILLE = { cote: 40, rayon: 7, std: { x: 470, y: 164 }, top: { x: 470, y: 224 } };
export const LETTRES = ['A', 'B', 'C', 'D'];

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/** Pastille à la position (X, Y) du repère courant. */
export function pastilleEn(ctx, lettre, X, Y) {
  ctx.save();
  ctx.fillStyle = '#000'; rr(ctx, X, Y, PASTILLE.cote, PASTILLE.cote, PASTILLE.rayon); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = F(900, 30); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(lettre, X + 20, Y + 20 + 11);
  ctx.restore();
}
/** Pastille d'une étiquette déjà dessinée (modèle « std » ou « top »). Sans lettre connue : rien. */
export function dessinerPastille(ctx, lettre, modele) {
  if (!LETTRES.includes(lettre)) return;
  const p = modele === 'top' ? PASTILLE.top : PASTILLE.std;
  pastilleEn(ctx, lettre, p.x, p.y);
}

// Mêmes traits de coupe et même page que le moteur (copies exactes : ces deux fonctions ne sont pas exportées par la V1).
function cutDash(ctx, x, y, w, h) { ctx.save(); ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.restore(); }
function newPage(wmm, hmm) { const c = document.createElement('canvas'); c.width = Math.round(wmm * PXMM); c.height = Math.round(hmm * PXMM); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return { c, x }; }

/**
 * Pages A4 de la planche. lettreDe(o) → « A » … « D » ou null ; lettreDe absent (option décochée) = pagesGondole de la V1 tel quel.
 * Positions : 3 × 8, (6 + col × 66) mm, (8,5 + rang × 35) mm, échelle 66 × PXMM / 529.
 */
export async function pagesEtiquettes(list, force, lettreDe) {
  if (typeof lettreDe !== 'function') return pagesGondole(list, force);
  const pages = []; const sc = 66 * PXMM / 529;
  for (let i = 0; i < list.length; i += 24) {
    const { c, x } = newPage(210, 297);
    list.slice(i, i + 24).forEach((o, j) => {
      const col = j % 3, row = Math.floor(j / 3), m = force || modelOf(o);
      x.save(); x.translate((6 + col * 66) * PXMM, (8.5 + row * 35) * PXMM); x.scale(sc, sc);
      (m === 'top' ? labelTop : labelStd)(x, o); cutDash(x, 0, 0, 529, 280);
      dessinerPastille(x, lettreDe(o), m);
      x.restore();
    });
    pages.push({ c, w: 210, h: 297 });
  }
  return pages;
}

/** Rectangle (en pixels de la page) de la pastille de la j-ième étiquette d'une page : pour les tests et les contrôles. */
export function rectPastille(j, modele) {
  const sc = 66 * PXMM / 529, col = j % 3, row = Math.floor(j / 3), p = modele === 'top' ? PASTILLE.top : PASTILLE.std;
  const x0 = (6 + col * 66) * PXMM + p.x * sc, y0 = (8.5 + row * 35) * PXMM + p.y * sc, d = PASTILLE.cote * sc;
  return { x: x0, y: y0, w: d, h: d };
}

// ---------- feuille légende A4 (à afficher en réserve) ----------
export const PLACES = [
  { l: 'B', ou: 'Tout en haut', quoi: 'Bonnes ventes' },
  { l: 'A', ou: 'En face des yeux', quoi: 'Indispensables : jamais en rupture' },
  { l: 'C', ou: 'Tout en bas', quoi: 'Petites ventes' },
  { l: 'D', ou: 'À sortir du rayon', quoi: 'Aucune vente depuis 90 jours' }
];
/** Une page A4 (mêmes pixels par mm que la planche) : « Où placer le produit dans le rayon ». */
export function pageLegende() {
  const { c, x } = newPage(210, 297), W = c.width, mm = PXMM;
  const centre = (t, y, f) => { x.font = f; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; x.fillText(t, W / 2, y); };
  centre('OÙ PLACER LE PRODUIT', 34 * mm, F(900, 118));
  centre('DANS LE RAYON', 47 * mm, F(900, 118));
  centre('Regarde la lettre noire sur l’étiquette.', 60 * mm, F(700, 64));
  // les trois étages du rayon, puis le D à part
  const k = 6.5, cote = PASTILLE.cote * k, x0 = 22 * mm, xt = x0 + cote + 14 * mm;
  const etage = (i, p, y) => {
    x.save(); x.translate(x0, y); x.scale(k, k); pastilleEn(x, p.l, 0, 0); x.restore();
    x.fillStyle = '#000'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = F(900, 112); x.fillText(p.ou.toUpperCase(), xt, y + cote * 0.46);
    x.font = F(700, 66); x.fillText(p.quoi, xt, y + cote * 0.86);
  };
  const H = 48 * mm, y1 = 70 * mm;
  PLACES.slice(0, 3).forEach((p, i) => {
    const y = y1 + i * H; etage(i, p, y);
    x.fillStyle = '#8a8a8a'; x.fillRect(12 * mm, y + cote + 6 * mm, W - 24 * mm, 2.2 * mm); // la planche du rayon
  });
  const yd = y1 + 3 * H + 6 * mm;
  x.save(); x.strokeStyle = '#000'; x.lineWidth = 0.8 * mm; x.setLineDash([3 * mm, 2 * mm]); x.strokeRect(12 * mm, yd - 6 * mm, W - 24 * mm, cote + 12 * mm); x.restore();
  etage(3, PLACES[3], yd);
  x.fillStyle = '#000'; x.textAlign = 'left'; x.font = F(700, 58);
  const notes = ['Pas de lettre : produit nouveau ou pas encore classé, le laisser où il est.',
    'La lettre est en haut à droite de l’étiquette (en bas à droite sur « Top vente »).'];
  notes.forEach((t, i) => x.fillText(t, 12 * mm, 262 * mm + i * 10 * mm, W - 24 * mm));
  return { c, w: 210, h: 297 };
}
