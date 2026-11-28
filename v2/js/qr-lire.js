// Lecture du QR d'une sous-zone (lot 7). Le moteur de scan des codes-barres (moteur/scan.js, repris de la V1) n'est pas touché :
// ce petit lecteur à part ne cherche que des QR, avec le même ZXing (mis en cache par le service worker) ou le détecteur natif.
// La caméra ne s'ouvre que sur le bouton « Scanner le QR de la sous-zone » (scan toujours explicite).
import { barreMode } from './ecrans.js';
import { icone } from './icones.js';

const ZXING_URL = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
const chargerZX = () => window.ZXing ? Promise.resolve() : new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = ZXING_URL; s.onload = ok;
  s.onerror = () => ko(new Error('lecteur pas encore installé : ouvre l\'appli une fois avec internet')); document.head.appendChild(s);
});
let BD = null;
try { if ('BarcodeDetector' in window) BD = new BarcodeDetector({ formats: ['qr_code'] }); } catch (x) { BD = null; }
async function decoder(c) {
  if (BD) { try { const r = await BD.detect(c); if (r[0]) return r[0].rawValue; } catch (x) { } }
  await chargerZX();
  try {
    const src = new ZXing.HTMLCanvasElementLuminanceSource(c);
    return new ZXing.QRCodeReader().decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(src))).getText();
  } catch (x) { return ''; }
}
const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
function image(src, w, h, max) { const s = Math.min(1, max / Math.max(w, h)); cv.width = Math.round(w * s); cv.height = Math.round(h * s); cx.drawImage(src, 0, 0, cv.width, cv.height); return cv; }

/** Ouvre la caméra en plein écran ; `onTexte(texte)` reçoit le contenu du premier QR lu, puis le lecteur se ferme. */
export function lireQr({ titre = 'Vise le QR de la sous-zone', onTexte, onFermer }) {
  let flux = null, fini = false;
  const el = document.createElement('div');
  el.className = 'scan-plein cb'; el.dataset.qr = '1';
  el.innerHTML = `<video playsinline muted></video>${barreMode('inventaire', 'QR', true)}
    <div class="scan-cadre"></div><div class="scan-aide" data-msg>${titre}</div>
    <div class="scan-outils"><label class="btn">${icone('photo', 'cb-ico cb-ico--24')}Photo du QR<input type="file" accept="image/*" capture="environment" hidden></label></div>`;
  document.body.appendChild(el);
  const msg = t => { el.querySelector('[data-msg]').textContent = t; };
  const fermer = texte => {
    if (fini) return; fini = true;
    try { flux && flux.getTracks().forEach(t => t.stop()); } catch (x) { }
    el.remove(); if (texte) onTexte(texte); else onFermer && onFermer();
  };
  el.querySelector('.mode__fermer').onclick = () => fermer();
  el.querySelector('input[type=file]').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    msg('Lecture de la photo…');
    try { const bm = await createImageBitmap(f); const t = await decoder(image(bm, bm.width, bm.height, 1600)); if (t) fermer(t); else msg('QR non lu : prends la feuille en entier, bien à plat.'); }
    catch (x) { msg('Photo illisible : ' + x.message); }
  };
  (async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('caméra non accessible');
      if (!BD) await chargerZX();
      flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (fini) { flux.getTracks().forEach(t => t.stop()); return; }
      const v = el.querySelector('video'); v.srcObject = flux; await v.play();
      const boucle = async () => { if (fini) return; if (v.videoWidth) { const t = await decoder(image(v, v.videoWidth, v.videoHeight, 900)); if (t) return fermer(t); } setTimeout(boucle, 150); };
      boucle();
    } catch (x) {
      msg(`Caméra indisponible (${/NotAllowed|Permission/i.test(x.name + x.message) ? 'accès refusé : Réglages › Safari › Caméra' : x.message}). Utilise « Photo du QR », ou choisis la sous-zone dans la liste.`);
    }
  })();
  return fermer;
}
