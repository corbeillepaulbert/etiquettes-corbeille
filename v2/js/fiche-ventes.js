// Fiche produit enrichie (semaine 49, partie 5) : ventes des 7, 28, 90 et 365 derniers jours, courbe des 52 semaines avec la même
// semaine l'an dernier, meilleur jour, meilleure tranche horaire, dernière et première vente. Modes Magasin et Achat (gérant).
// Les données arrivent à la demande (ventesJours sur 120 jours, ventesSemaines sur 52, heuresProduits en version 10 du script)
// et restent sur l'appareil (clé ficheVentes) : la fiche reste lisible hors ligne. Calculs : suivi-calcul.js.
import { lire, ecrire, ventesNF } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes } from './ventes.js';
import { indexCourant, majIndex } from './suivi.js';
import { euros } from './calcul.js';
import * as C from './suivi-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const court = d => `${d.slice(6, 8)}/${d.slice(4, 6)}`;
const nb = q => (Math.round(q * 10) / 10).toLocaleString('fr-FR');
const MAX_CACHE = 200, MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

let CACHE = {}, enCours = new Set();
export async function chargerFiches() { CACHE = await lire('ficheVentes', {}); }
const cache = () => CACHE;
const auVentes = () => { const i = infoVentes(); return i && i.au ? i.au.replace(/-/g, '') : ''; };

/** Demande au script les ventes d'un produit (trois appels en parallèle) et les range. */
async function charger(e, au) {
  const du = C.dec(au, -(C.JOURS_FICHE - 1));
  const [j, s, h] = await Promise.all([
    appel('ventesJours', { du: C.versIso(du), au: C.versIso(au), e: [e] }),
    appel('ventesSemaines', { e: [e], semaines: 52 }).catch(() => null),
    appel('heuresProduits', { e: [e], mois: 3 }).catch(() => null)
  ]);
  if (!j || !j.ok) throw new Error(j && j.erreur ? j.erreur : 'le script doit être en version 9 ou plus');
  const jours = {};
  for (const [d, J] of Object.entries(j.jours || {})) if (J[e]) jours[d] = J[e];
  const F = { e, au, recu: Date.now(), jours, ouverts: (j.caJours || []).filter(x => (x[5] || 0) > 0).map(x => x[0]),
    sem: s && s.ok && s.pret ? { lundis: s.lundis, s: s.semaines[e] || [] } : null,
    heures: h && h.ok ? (h.heures[e] || {}) : null, hDu: h && h.ok ? h.du : null, hAu: h && h.ok ? h.au : null, v10: !!(h && h.ok) };
  const K = cache(); K[e] = F;
  const cles = Object.keys(K);
  if (cles.length > MAX_CACHE) cles.sort((a, b) => K[a].recu - K[b].recu).slice(0, cles.length - MAX_CACHE).forEach(k => delete K[k]);
  await ecrire('ficheVentes', K);
  return F;
}

// ---------- rendu ----------
const q = (x, kg) => kg ? `${nb(x)} kg` : nb(x);
function axe(C1) {
  // trois repères : il y a un an, il y a six mois, cette semaine
  const m = l => { const d = new Date(l + 'T12:00'); return `${MOIS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`; };
  return `<div class="fv-axe"><span>${m(C1[0].lundi)}</span><span>${m(C1[Math.floor(C1.length / 2)].lundi)}</span><span>cette semaine</span></div>`;
}
function rendu(F, p) {
  const x = C.chiffresFiche({ ...F, idx: (indexCourant() || {})[F.e] || null }, ventesNF() && typeof p.q === 'number' ? p.q : null);
  const per = x.periodes.map(v => `<div class="fv-per"><span>${v.n === 365 ? '365 jours' : `${v.n} jours`}</span><b>${q(v.q, x.kg)}</b>${v.ca ? `<small>${euros(v.ca)}</small>` : ''}</div>`).join('');
  const C1 = x.courbe, aN1 = C1 && C1.some(w => w.n1 > 0);
  const tot = C1 ? C1.reduce((a, w) => a + w.q, 0) : 0, totN1 = C1 ? C1.reduce((a, w) => a + w.n1, 0) : 0;
  const mj = x.meilleurJour, mh = x.meilleureHeure;
  const der = x.derniere == null ? 'Aucune vente dans les tickets depuis juillet 2022.'
    : x.silence === 0 ? `Vendu le dernier jour complet (${court(x.derniere)}).`
    : `Vendu pour la dernière fois il y a ${x.silence} jour${x.silence > 1 ? 's' : ''} (le ${fr(x.derniere)}).`;
  const prem = x.premiere == null ? '' : x.depuisDebut ? 'Vendu depuis le début des tickets (juillet 2022).' : `Première vente le ${fr(x.premiere)}${x.joursVente ? ` · ${x.joursVente} jour${x.joursVente > 1 ? 's' : ''} de vente depuis` : ''}.`;
  return `<div class="carte fv" data-fv="${esc(F.e)}">
    <div class="titre-3">Ventes</div>
    <div class="fv-pers">${per}</div>
    ${C1 ? `<div class="fv-courbe">
      <div class="note">52 dernières semaines${aN1 ? ` · ${q(tot, x.kg)} contre ${q(totN1, x.kg)} l'an dernier` : ''}</div>
      ${C.svgCourbe(C1)}${axe(C1)}
      <div class="fv-legende"><span><i class="fv-l-b"></i>cette année</span>${aN1 ? '<span><i class="fv-l-n1"></i>l\'an dernier</span>' : ''}</div>
    </div>` : ''}
    <div class="fv-faits">
      ${mj && mj.jour ? `<div class="fv-fait"><span>Meilleur jour</span><b>le ${mj.jour}</b><small>${q(mj.moyenne, x.kg)} en moyenne, contre ${q(mj.autres, x.kg)} les autres jours</small></div>`
        : mj && mj.egal ? '<div class="fv-fait"><span>Meilleur jour</span><b>aucun</b><small>il se vend pareil tous les jours</small></div>' : ''}
      ${mh ? `<div class="fv-fait"><span>Meilleure heure</span><b>${mh.de} h – ${mh.a} h</b><small>${mh.part} % des ventes des 3 derniers mois</small></div>`
        : F.v10 === false && navigator.onLine ? '<div class="fv-fait"><span>Meilleure heure</span><small>il faut le script en version 10 (Réglages → Tester la connexion)</small></div>' : ''}
    </div>
    <div class="note fort">${der}</div>
    ${prem ? `<div class="note">${prem}</div>` : ''}
    <div class="note">Tickets de caisse à jour au ${fr(F.au)}${F.au !== auVentes() ? ' (gardés sur le téléphone)' : ''}.</div>
  </div>`;
}

/** Ce que la fiche affiche tout de suite (données gardées, ou « chargement »). */
export function blocFicheVentes(p) {
  if (!estAdmin() || !auVentes()) return '';
  const F = cache()[p.e], z = `<div id="fiche-ventes" data-e="${esc(p.e)}">`;
  if (F) return `${z}${rendu(F, p)}</div>`;
  return `${z}<div class="carte fv"><div class="titre-3">Ventes</div><div class="note">${navigator.onLine ? 'Je lis les tickets de caisse…' : 'Hors ligne : les ventes de ce produit arriveront au retour du réseau.'}</div></div></div>`;
}

/** Puis, si besoin, la demande au script ; la carte est remplacée si la fiche est encore affichée. */
export async function completerFiche(p) {
  const au = auVentes();
  if (!estAdmin() || !au || !navigator.onLine || enCours.has(p.e)) return;
  const F = cache()[p.e];
  if (F && F.au === au && Date.now() - F.recu < 20 * 3600e3) return;
  enCours.add(p.e);
  try {
    if (!indexCourant()) await majIndex();
    const N = await charger(p.e, au);
    const z = document.getElementById('fiche-ventes');
    if (z && z.dataset.e === p.e) z.innerHTML = rendu(N, p);
  } catch (x) {
    console.warn('[V2/Fiche]', x.message);
    const z = document.getElementById('fiche-ventes');
    if (z && z.dataset.e === p.e && !F) z.innerHTML = `<div class="carte fv"><div class="titre-3">Ventes</div><div class="note">Pas de ventes détaillées pour l'instant : ${esc(x.message)}.</div></div>`;
  } finally { enCours.delete(p.e); }
}
