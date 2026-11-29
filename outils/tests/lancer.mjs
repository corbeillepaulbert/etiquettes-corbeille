// Lance un test avec son propre petit serveur (le dépôt servi sur http://localhost:8766), arrêté à la fin du test.
// Usage : node outils/tests/lancer.mjs test-trois-telephones.mjs [autre-test.mjs …]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url)), racine = path.resolve(ici, '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.traineddata': 'application/octet-stream', '.gz': 'application/gzip' };
const serveur = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(racine, p); if (!f.startsWith(racine)) { res.writeHead(403); return res.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }
  catch (x) { res.writeHead(404); res.end(); }
});
await new Promise(r => serveur.listen(8766, r));
let code = 0;
for (const t of process.argv.slice(2)) {
  console.log(`\n===== ${t} =====`);
  try { await import(pathToFileURL(path.resolve(ici, t)).href); } catch (x) { code = 1; console.error('ÉCHEC', t, x); }
}
serveur.close(); process.exit(code);
