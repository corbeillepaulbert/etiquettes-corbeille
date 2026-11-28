// QR code (norme ISO 18004), écrit ici pour marcher hors ligne : mode octets, correction M, versions 1 à 10.
// Sert aux feuilles des sous-zones (lot 7) : le QR ne contient qu'une adresse du site avec l'identifiant de la sous-zone,
// jamais la clé ni l'adresse /exec. Algorithme classique (Nayuki, domaine public dans son principe).
const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // codes de correction par bloc, versions 1 à 10
const BLOCS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];           // nombre de blocs

const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; };
function diviseur(deg) {
  const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
  for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = mul(root, 2); }
  return r;
}
function reste(data, div) {
  const r = new Array(div.length).fill(0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); }
  return r;
}
const modulesBruts = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const motsDonnees = v => Math.floor(modulesBruts(v) / 8) - ECC_M[v] * BLOCS_M[v];
function alignements(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, taille = v * 4 + 17, pas = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6];
  for (let p = taille - 7; r.length < n; p -= pas) r.splice(1, 0, p);
  return r;
}

/** Matrice du QR (tableau de lignes de booléens, vrai = noir) pour le texte donné. */
export function qrMatrice(texte) {
  const octets = [...new TextEncoder().encode(texte)];
  let v = 1; while (v <= 10 && 4 + (v < 10 ? 8 : 16) + 8 * octets.length > motsDonnees(v) * 8) v++;
  if (v > 10) throw new Error('texte trop long pour le QR');
  // données : mode octets, longueur, octets, fin, remplissage
  const bits = [], ajoute = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  ajoute(4, 4); ajoute(octets.length, v < 10 ? 8 : 16); octets.forEach(b => ajoute(b, 8));
  const cap = motsDonnees(v) * 8;
  ajoute(0, Math.min(4, cap - bits.length)); ajoute(0, (8 - bits.length % 8) % 8);
  for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) ajoute(p, 8);
  const donnees = []; for (let i = 0; i < bits.length; i += 8) donnees.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // blocs, correction et entrelacement
  const nb = BLOCS_M[v], ecc = ECC_M[v], bruts = Math.floor(modulesBruts(v) / 8), courts = nb - bruts % nb, lCourt = Math.floor(bruts / nb);
  const div = diviseur(ecc), blocs = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = donnees.slice(k, k + lCourt - ecc + (i < courts ? 0 : 1)); k += d.length;
    const b = d.concat(reste(d, div)); if (i < courts) b.splice(lCourt - ecc, 0, -1); blocs.push(b);
  }
  const mots = [];
  for (let i = 0; i < blocs[0].length; i++) blocs.forEach(b => { if (b[i] !== -1) mots.push(b[i]); });
  // motifs fixes
  const t = v * 4 + 17, M = [...Array(t)].map(() => Array(t).fill(false)), F = [...Array(t)].map(() => Array(t).fill(false));
  const fixe = (x, y, noir) => { M[y][x] = noir; F[y][x] = true; };
  for (let i = 0; i < t; i++) { fixe(6, i, i % 2 === 0); fixe(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [t - 4, 3], [3, t - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < t && y >= 0 && y < t) fixe(x, y, d !== 2 && d !== 4);
  }
  const al = alignements(v), n = al.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fixe(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const format = masque => {
    const d = (0 << 3) | masque; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) fixe(8, i, bit(i));
    fixe(8, 7, bit(6)); fixe(8, 8, bit(7)); fixe(7, 8, bit(8));
    for (let i = 9; i < 15; i++) fixe(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) fixe(t - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) fixe(8, t - 15 + i, bit(i));
    fixe(8, t - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const noir = ((b >>> i) & 1) === 1, a = t - 11 + i % 3, c = Math.floor(i / 3); fixe(a, c, noir); fixe(c, a, noir); }
  }
  // placement des mots en zigzag
  let k = 0;
  for (let droite = t - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let vert = 0; vert < t; vert++) for (let j = 0; j < 2; j++) {
      const x = droite - j, monte = ((droite + 1) & 2) === 0, y = monte ? t - 1 - vert : vert;
      if (!F[y][x] && k < mots.length * 8) { M[y][x] = ((mots[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
    }
  }
  // masque : le moins pénalisant
  const regle = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const appliquer = m => { for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (!F[y][x] && regle[m](x, y)) M[y][x] = !M[y][x]; };
  const penalite = () => {
    let p = 0, noirs = 0;
    for (let y = 0; y < t; y++) for (const sens of [0, 1]) {
      let run = 1;
      for (let x = 1; x <= t; x++) {
        const a = x < t ? (sens ? M[x][y] : M[y][x]) : null, b = sens ? M[x - 1][y] : M[y][x - 1];
        if (a === b) run++; else { if (run >= 5) p += run - 2; run = 1; }
      }
    }
    for (let y = 0; y < t - 1; y++) for (let x = 0; x < t - 1; x++) if (M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3;
    for (const l of M) for (const c of l) if (c) noirs++;
    return p + Math.floor(Math.abs(noirs * 20 - t * t * 10) / (t * t)) * 10;
  };
  let meilleur = 0, min = Infinity;
  for (let m = 0; m < 8; m++) { appliquer(m); format(m); const p = penalite(); if (p < min) { min = p; meilleur = m; } appliquer(m); }
  appliquer(meilleur); format(meilleur);
  return M;
}

/** Dessine le QR (avec sa marge blanche de 4 modules) dans le contexte 2D, carré de `cote` pixels à (x, y). */
export function dessinerQr(ctx, texte, x, y, cote) {
  const M = qrMatrice(texte), n = M.length + 8, m = cote / n;
  ctx.fillStyle = '#fff'; ctx.fillRect(x, y, cote, cote); ctx.fillStyle = '#000';
  M.forEach((l, j) => l.forEach((c, i) => { if (c) ctx.fillRect(Math.floor(x + (i + 4) * m), Math.floor(y + (j + 4) * m), Math.ceil(m), Math.ceil(m)); }));
}
