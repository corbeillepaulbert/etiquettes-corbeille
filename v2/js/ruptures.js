// « Rayon vide » (version 12) : signalé d'un geste sur la fiche, juste après un scan, depuis n'importe quel téléphone.
// La rupture est partagée (collection « ruptures »), remonte dans le rapport du matin et en tête du Conseil d'achat ;
// « Remis en rayon » l'enlève (avec « Annuler » pendant 6 secondes).
import { lire, ecrire, etat } from './donnees.js';
import { joli } from './ecrans.js';
import { icone } from './icones.js';
import { quiNom } from './qui.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let R = {}; // e -> { lib, par, t }
export async function chargerRuptures() { R = await lire('ruptures', {}); }
export const ruptures = (filtre = null) => Object.entries(R).map(([e, x]) => ({ e, ...x })).filter(x => !filtre || filtre(etat.produits[x.e] || { e: x.e, lib: x.lib })).sort((a, b) => String(b.t).localeCompare(String(a.t)));
export const enRupture = e => R[e] || null;
const quand = iso => { const d = new Date(iso), auj = new Date().toDateString() === d.toDateString(); return (auj ? "aujourd'hui" : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };

export async function signalerRupture(e) {
  const o = etat.produits[e];
  R = { ...R, [e]: { lib: (o && o.lib) || e, par: quiNom(), t: new Date().toISOString() } }; await ecrire('ruptures', R);
  return async () => { const Q = { ...R }; delete Q[e]; R = Q; await ecrire('ruptures', R); };
}
export async function remisEnRayon(e) {
  const avant = R[e]; if (!avant) return async () => { };
  const Q = { ...R }; delete Q[e]; R = Q; await ecrire('ruptures', R);
  return async () => { R = { ...R, [e]: { ...avant, t: new Date().toISOString() } }; await ecrire('ruptures', R); };
}

/** Sur la fiche d'un produit (Magasin ou Achat). */
export function boutonRupture(p) {
  const r = R[p.e];
  if (r) return `<div class="carte rup-carte" style="display:grid;gap:8px"><div class="rup-titre">${icone('alerte', 'cb-ico cb-ico--24')}<span>Rayon vide, signalé par ${esc(r.par || 'quelqu\'un')} ${esc(quand(r.t))}</span></div>
    <button class="btn btn--secondaire" data-action="rup-remis" data-e="${esc(p.e)}">Remis en rayon</button></div>`;
  return `<button class="btn btn--secondaire rup-bouton" data-action="rup-vide" data-e="${esc(p.e)}">${icone('alerte', 'cb-ico cb-ico--24')}Rayon vide</button>`;
}

/** Bloc en tête du rapport du matin et du Conseil d'achat. */
export function blocRuptures(titre = 'Rayons vides signalés', filtre = null) {
  const L = ruptures(filtre); if (!L.length) return '';
  return `<div class="carte rup-bloc" style="display:grid;gap:8px"><div class="titre-3">${esc(titre)} (${L.length})</div>
    ${L.slice(0, 12).map(x => `<div class="ligne" style="box-shadow:none;padding:0;min-height:56px"><button class="ligne__txt" data-action="ouvrir-fiche" data-e="${esc(x.e)}" style="border:0;background:none;font:inherit;text-align:left;padding:0;min-height:48px"><div class="ligne__titre">${esc(joli(x.lib))}</div><div class="ligne__detail">${esc(x.par || '')} · ${esc(quand(x.t))}</div></button>
      <button class="btn btn--discret" data-action="rup-remis" data-e="${esc(x.e)}">Remis</button></div>`).join('')}
    ${L.length > 12 ? `<div class="note">et ${L.length - 12} autre(s)</div>` : ''}</div>`;
}

export async function actionRuptures(a, b, nav, apres) {
  if (a !== 'rup-vide' && a !== 'rup-remis') return false;
  const e = b.dataset.e, o = etat.produits[e], nom = joli((o && o.lib) || (R[e] && R[e].lib) || e);
  if (a === 'rup-vide') {
    const defaire = await signalerRupture(e); apres();
    nav.toast(`${nom} : rayon vide signalé`, async () => { await defaire(); apres(); });
  } else {
    const defaire = await remisEnRayon(e); apres();
    nav.toast(`${nom} : remis en rayon`, async () => { await defaire(); apres(); });
  }
  return true;
}
