// Marque PILOT (session 18, décision du 28/11/2026) : logo B « Scan », un P taillé dans un code-barres, traversé par le trait du scanner.
// Le SVG maître est v2/marque/pilot-logo.svg. Couleurs : uniquement les variables --marque-* de css/tokens.css.
// Chaque copie du logo a son propre id de clipPath : Safari fait disparaître un logo répété qui partage le même id.
let n = 0;
const BARRES = [[24, 6], [32, 3], [37, 5], [44, 2], [48, 6], [56, 3], [61, 5], [68, 2], [72, 5], [79, 3]];

/** Logo seul. `fond` : 'nuit' (P blanc sur Nuit, carré) ou 'clair' (P Encre, sans fond). */
export function logo({ fond = 'clair', classe = 'marque-logo', titre = 'PILOT' } = {}) {
  const id = 'pilot-p-' + (++n) + '-' + Math.random().toString(36).slice(2, 7);
  return `<svg class="${classe} ${classe}--${fond}" viewBox="0 0 100 100" role="img" aria-label="${titre}" focusable="false">`
    + (fond === 'nuit' ? '<rect width="100" height="100" fill="var(--marque-nuit)"/>' : '')
    + `<defs><clipPath id="${id}" clip-rule="evenodd"><path clip-rule="evenodd" d="M24 14 H56 A26 26 0 0 1 56 66 H42 V86 H24 Z M42 30 H55 A10 10 0 0 1 55 50 H42 Z"/></clipPath></defs>`
    + `<g clip-path="url(#${id})" fill="${fond === 'nuit' ? 'var(--marque-sur-nuit)' : 'var(--marque-p-clair)'}">${BARRES.map(([x, w]) => `<rect x="${x}" y="10" width="${w}" height="80"/>`).join('')}</g>`
    + '<rect x="12" y="56" width="76" height="5" rx="2.5" fill="var(--marque-abricot)"/></svg>';
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** En-tête de marque (accueil, entrée invité / inventaire) : logo, « PILOT », « Corbeille Paul Bert » et le nom de l'appareil s'il existe. */
export function enTeteMarque(appareil = '') {
  return `<div class="marque-tete">${logo({ fond: 'nuit', titre: '' }).replace('role="img" aria-label=""', 'aria-hidden="true"')}<div class="marque-tete__mots"><b class="marque-tete__nom">PILOT</b><span class="marque-tete__lieu">Corbeille Paul Bert</span></div>${appareil ? `<span class="marque-tete__app" title="Nom de ce téléphone">${esc(appareil)}</span>` : ''}</div>`;
}
