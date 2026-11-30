// Vérifie que le service worker de la V2 garde pour le hors-ligne tous les fichiers dont l'appli a besoin pour démarrer :
// chaque module JavaScript importé (statiquement ou par import()) depuis js/app.js, et chaque feuille de style de index.html.
// Sans cela, PILOT reste blanc sans réseau (cas du 30/11/2026 : js/achat.js et js/achat-calcul.js oubliés).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const v2 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../v2');
const sw = fs.readFileSync(path.join(v2, 'sw.js'), 'utf8');
const liste = new Set([...sw.matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, '')));
const vus = new Set(), manquants = [];
function suivre(rel) {
  if (vus.has(rel)) return; vus.add(rel);
  if (!liste.has(rel)) manquants.push(rel);
  const src = fs.readFileSync(path.join(v2, rel), 'utf8');
  for (const m of src.matchAll(/(?:import\s[^'"`]*?from\s*|import\s*\(\s*|^\s*import\s*)['"](\.{1,2}\/[^'"]+\.js)['"]/gm)) {
    const cible = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
    if (!cible.startsWith('..')) suivre(cible);
  }
}
const html = fs.readFileSync(path.join(v2, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css))"/g)) suivre(m[1].replace(/^\.\//, ''));
suivre('js/app.js');
const ok = (n, c) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + n); if (!c) process.exitCode = 1; };
ok(`${vus.size} fichiers nécessaires au démarrage, tous gardés par sw.js${manquants.length ? ' — manquants : ' + manquants.join(', ') : ''}`, !manquants.length);
ok(`cache de la V2 préfixé « cbv2- » (${(sw.match(/const V = '([^']+)'/) || [])[1]})`, /const V = 'cbv2-\d+'/.test(sw));
