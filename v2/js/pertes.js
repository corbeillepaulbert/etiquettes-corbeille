// Écran « Pertes fruits et légumes » (semaine 49, partie 8) : une ÉTUDE, marquée « estimation », pas encore une fonction définitive.
// Achats : factures Agrifresh et Metro de FACTURES ACHAT (lecture seule), lues sur le téléphone par le moteur de la V1 et
// prix-unitaire.js ; chaque lecture est gardée sur l'appareil (clé « pertesFactures ») : on ne relit que les nouvelles factures.
// Ventes : tickets de caisse (action ventesJours, 12 semaines). Calculs : pertes-calcul.js. Rien n'est écrit, ni dans le Drive
// ni dans StorePOS : l'écran ne fait que lire (pas d'« Annuler » nécessaire). Le dernier résultat est gardé pour le hors-ligne.
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin, facturesDrive, fichierFacture } from './drive.js';
import { infoVentes } from './ventes.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { lireFactureFichier } from './facture.js';
import { autoIll } from './moteur/facture.js';
import * as C from './pertes-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}`;
const frA = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const eur = n => n == null ? '–' : `${Math.round(n).toLocaleString('fr-FR')} €`;
const nb = (n, u) => { const v = Math.abs(n) >= 20 ? Math.round(n) : Math.round(n * 10) / 10; return `${v.toLocaleString('fr-FR')} ${u}`; };
const unite = (p, n) => p.unite === 'kg' ? nb(n, 'kg') : p.unite === 'sac' ? `${nb(n, n > 1 ? 'sacs' : 'sac')}` : nb(n, n > 1 ? 'pièces' : 'pièce');
const nom = e => { const o = etat.produits[e]; return o ? joli(o.lib) : e; };
const VERSION_LECTURE = 2; // à monter si la lecture des lignes change : les factures gardées sont alors relues

let LECT = null, RES = null, ERREUR = '', ENCOURS = false;
export async function chargerPertes() { LECT = await lire('pertesFactures', null); RES = await lire('pertesFL', null); if (!LECT || LECT.v !== VERSION_LECTURE) LECT = { v: VERSION_LECTURE, f: {} }; }

/** Les factures des 12 semaines (et quelques jours avant : la date du fichier suit parfois la livraison d'un jour). */
async function listeFactures(jours) {
  const L = [];
  for (const mot of ['AGRIFRESH', 'METRO']) for (const f of await facturesDrive(mot, 300, jours)) {
    const n = C.nature(f.nom); if (!n) continue;
    if (!new RegExp(mot).test((f.nom + ' ' + (f.dossier || '')).toUpperCase())) continue;
    L.push({ ...f, sup: mot, avoir: n === 'avoir', num: C.numero(f.nom) });
  }
  const vus = new Set();
  return L.sort((a, b) => a.date.localeCompare(b.date)).filter(f => { const k = f.sup + '|' + (f.num || f.id); if (vus.has(k)) return false; vus.add(k); return true; });
}

/** Lit les factures pas encore gardées, puis refait l'étude. `progres(n, total)` est appelé à chaque facture. */
export async function lancerEtude(progres = () => { }) {
  const info = infoVentes();
  if (!info || !info.au) throw new Error('ventes pas encore à jour : touche « Mettre à jour les ventes » sur l\'accueil');
  const { du, au } = C.periode(info.au);
  const jours = Math.ceil((Date.now() - Date.UTC(+du.slice(0, 4), +du.slice(4, 6) - 1, +du.slice(6, 8))) / 864e5) + 4;
  const L = await listeFactures(jours);
  let n = 0;
  for (const f of L) {
    progres(++n, L.length);
    if (LECT.f[f.id]) continue;
    try {
      const r = await lireFactureFichier(await fichierFacture(f.id));
      const date = (r.date && r.date >= '2020' ? r.date : f.date);
      LECT.f[f.id] = { nom: f.nom, date, sup: r.sup === f.sup ? r.sup : f.sup, num: f.num, avoir: f.avoir, lignes: C.lignesAchat({ ...r, sup: f.sup }, r.texte || '', { avoir: f.avoir, cle: autoIll }) };
    } catch (x) { LECT.f[f.id] = { nom: f.nom, date: f.date, sup: f.sup, num: f.num, avoir: f.avoir, lignes: [], erreur: x.message }; }
    if (n % 5 === 0) await ecrire('pertesFactures', LECT);
  }
  await ecrire('pertesFactures', LECT);
  const voulus = Object.values(etat.produits).filter(o => C.estFLFrais(o) || (C.estDivers(o) && /FRUIT|LEG/i.test(o.dep + ' ' + o.lib))).map(o => o.e);
  const v = await appel('ventesJours', { du: `${du.slice(0, 4)}-${du.slice(4, 6)}-${du.slice(6)}`, au: info.au, e: voulus.slice(0, 500) });
  if (!v || !v.ok) throw new Error(v && v.erreur ? v.erreur : 'le script doit être en version 9 ou plus');
  if ((v.enAttente || []).length) throw new Error('les tickets de ces mois sont encore en préparation dans le Drive : réessaie dans 15 minutes');
  const ids = new Set(L.map(f => f.id));
  const factures = Object.entries(LECT.f).filter(([id]) => ids.has(id)).map(([, f]) => f);
  const res = C.etude({ factures, jours: v.jours, P: etat.produits, cle: autoIll, au: info.au });
  res.calcule = new Date().toISOString(); res.erreurs = factures.filter(f => f.erreur).map(f => f.nom);
  RES = res; await ecrire('pertesFL', RES);
  return RES;
}

// ---------------------------------------------------------------- écran
const ligneProduit = (p, i) => `<div class="carte per-ligne">
  <div class="per-titre"><span class="per-rang">${i + 1}</span><button class="suivi-titre" data-action="ouvrir-fiche" data-e="${esc(p.e)}">${esc(nom(p.e))}</button></div>
  <div class="ligne__detail">Acheté ${unite(p, p.achete)}, vendu ${unite(p, p.vendu)} : <b>${unite(p, p.perte)} de perte estimée (${p.pct} %)</b>, environ <b>${eur(p.perteEur)}</b> au prix d'achat (${p.pa != null ? p.pa.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '–'} € ${p.unite === 'kg' ? 'le kilo' : p.unite === 'sac' ? 'le sac' : 'la pièce'}).</div>
  <div class="note">${p.lignes} ligne${p.lignes > 1 ? 's' : ''} de facture (${esc(p.fournisseurs.join(', '))}) · ${esc(p.noms.join(' · '))}${p.unite === 'p' ? ' · <b>en pièces : à vérifier</b> (une pièce de la facture = une pièce en caisse ?)' : p.unite === 'sac' ? ` · kilos de la facture ÷ ${String(p.kgSac).replace('.', ',')} kg par sac` : ''}</div></div>`;

function corps() {
  const R = RES, T = R.totaux;
  const maxSem = Math.max(1, ...R.semaines.map(s => Math.abs(s.perteEur)));
  return `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span><b>Estimation.</b> Achats lus sur les factures Agrifresh et Metro, ventes des tickets de caisse, du ${frA(R.du)} au ${frA(R.au)}. C'est un ordre de grandeur pour décider, pas un inventaire.</span></div>
    <div class="carte obj-carte">
      <div class="titre-2">${eur(T.perteEur)} de perte estimée en ${R.semaines.length} semaines${T.pct != null ? ` (${T.pct} % des achats)` : ''}</div>
      <div class="note">Sur ${T.nProduits} produits qu'on peut comparer : achats ${eur(T.achatEur)}, vendus ${eur(T.venduEur)} au prix d'achat (${eur(T.caVendu)} encaissés). Pas comptés ici : ${eur(T.peuVenduEur)} sur des produits presque pas vendus sous leur fiche, et les produits vendus plus qu'achetés (voir plus bas). ${R.factures.n} factures lues${R.factures.avoirs ? `, dont ${R.factures.avoirs} avoir${R.factures.avoirs > 1 ? 's' : ''}` : ''} (${Object.entries(R.factures.fournisseurs).map(([s, n]) => `${esc(s)} ${n}`).join(', ')}).</div>
    </div>
    <h2 class="titre-3">Semaine par semaine</h2>
    <div class="obj-table-zone"><table class="obj-table per-table"><thead><tr><th>Semaine du</th><th>Achats</th><th>Perte</th><th>%</th></tr></thead><tbody>
      ${R.semaines.map(s => `<tr${s.partielle ? ' class="obj-partiel"' : ''}><th>${fr(s.lundi)}${s.partielle ? ' *' : ''}</th><td>${eur(s.achatEur)}</td><td><span class="per-barre${s.perteEur < 0 ? ' per-barre--moins' : ''}" style="width:${Math.round(Math.abs(s.perteEur) / maxSem * 32)}px"></span>${eur(s.perteEur)}</td><td>${s.pct == null ? '–' : s.pct + ' %'}</td></tr>`).join('')}
      <tr class="obj-total"><th>Total</th><td>${eur(T.achatEur)}</td><td>${eur(T.perteEur)}</td><td>${T.pct == null ? '–' : T.pct + ' %'}</td></tr></tbody></table></div>
    <div class="note">Une semaine prise seule bouge beaucoup : ce qui est livré le samedi se vend la semaine suivante. Regarde plutôt le total et la tendance.${R.semaines.some(s => s.partielle) ? ' * semaine pas finie.' : ''} Une perte négative = plus vendu qu'acheté cette semaine-là (stock de la semaine d'avant).</div>
    <h2 class="titre-3">Les 10 plus grosses pertes</h2>
    ${R.top.length ? R.top.map(ligneProduit).join('') : '<div class="carte"><div class="note">Aucune perte estimée sur les produits rapprochés.</div></div>'}
    ${(R.peuVendu || []).length ? `<details class="carte"><summary>À vérifier : achetés mais presque pas vendus sous leur fiche (${R.peuVendu.length}, ${eur(R.totaux.peuVenduEur)})</summary>
      <div class="note">Plus de ${C.SEUILS.peuVendu} % de « perte » : c'est sans doute vendu sur une touche « divers » ou sous une autre fiche, pas jeté. Pour le savoir, il faut que la caisse les vende sous leur propre code.</div>
      ${R.peuVendu.map(p => `<div class="note"><b>${esc(nom(p.e))}</b> : acheté ${unite(p, p.achete)} (${eur(p.achatEur)}), vendu ${unite(p, p.vendu)} sous ce code</div>`).join('')}</details>` : ''}
    ${R.plusVendu.length ? `<details class="carte"><summary>Vendu plus qu'acheté (${R.plusVendu.length})</summary>
      <div class="note">Achats pas tous lus (autre fournisseur, facture absente du Drive), stock d'avant la période, ou une autre fiche de la facture vendue sous ce code.</div>
      ${R.plusVendu.map(p => `<div class="note"><b>${esc(nom(p.e))}</b> : acheté ${unite(p, p.achete)}, vendu ${unite(p, p.vendu)}</div>`).join('')}</details>` : ''}
    ${R.sansFiche.length ? `<details class="carte"><summary>Lignes de facture sans fiche sûre (${R.sansFiche.length}, ${eur(R.horsEtude.sansFiche)})</summary>
      <div class="note">Pas comptées : je ne devine pas la fiche. Fais-les correspondre dans « Travailler une facture » si besoin.</div>
      ${R.sansFiche.slice(0, 40).map(l => `<div class="note"><b>${esc(l.des)}</b> (${esc(l.sup)}, ${fr(l.date)}) : ${esc(l.raison)}${l.cands && l.cands.length ? ` — ${l.cands.slice(0, 3).map(e => esc(nom(e))).join(', ')}` : ''}</div>`).join('')}</details>` : ''}
    ${R.pasComparable.length ? `<details class="carte"><summary>Unités qui ne se comparent pas (${R.pasComparable.length}, ${eur(R.horsEtude.pasComparable)})</summary>
      <div class="note">La facture et la caisse ne comptent pas pareil (kilos, pièces, colis) : pas comptées.</div>
      ${R.pasComparable.slice(0, 40).map(l => `<div class="note"><b>${esc(l.des)}</b> → ${esc(nom(l.e))} : facture en ${l.u === 'kg' ? 'kilos' : l.u === 'p' ? 'pièces' : 'colis'}, caisse ${l.uFiche === 'kg' ? 'au kilo' : l.uFiche === 'sac' ? 'au sac' : 'à la pièce'}</div>`).join('')}</details>` : ''}
    ${R.sansAchat.length ? `<details class="carte"><summary>Vendus sans achat lu (${R.sansAchat.length})</summary>
      ${R.sansAchat.slice(0, 30).map(p => `<div class="note"><b>${esc(nom(p.e))}</b> : ${eur(p.ca)} encaissés</div>`).join('')}</details>` : ''}
    ${R.divers.ca ? `<div class="carte"><div class="note"><b>Touches « divers »</b> (${esc(R.divers.noms.map(joli).join(', '))}) : ${eur(R.divers.ca)} encaissés${R.divers.kg ? `, ${nb(R.divers.kg, 'kg')}` : ''}${R.divers.pieces ? `, ${R.divers.pieces} pièces` : ''}. Ce qui passe sur ces touches ne se rattache à aucun produit : une partie des « pertes » est peut-être vendue là.</div></div>` : ''}
    ${R.erreurs && R.erreurs.length ? `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>${R.erreurs.length} facture(s) illisible(s) : ${esc(R.erreurs.slice(0, 3).join(', '))}</span></div>` : ''}
    <div class="note">Étude faite le ${new Date(R.calcule).toLocaleDateString('fr-FR')} · tickets à jour au ${frA(R.au)}.</div>`;
}

export function ecranPertes(nav, message = '') {
  const vide = !RES;
  nav.afficher(`<div class="scr cb" data-ecran="pertes">${barreMode('magasin', 'Pertes', true)}<div class="scr__corps">
    <h1 class="titre-1">Pertes fruits et légumes <span class="per-badge">estimation</span></h1>
    ${message ? `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>${esc(message)}</span></div>` : ''}
    ${ERREUR ? `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>${esc(ERREUR)}</span></div>` : ''}
    ${ENCOURS ? `<div class="carte"><div class="titre-3">Lecture des factures…</div><div class="note" data-per-prog>Un instant.</div></div>` : ''}
    ${vide && !ENCOURS ? `<div class="carte"><div class="titre-2">Combien de fruits et légumes partent à la poubelle ?</div>
      <div class="note" style="margin-top:8px">Je compare, produit par produit, les kilos achetés (factures Agrifresh et Metro des ${C.SEMAINES} dernières semaines) aux kilos vendus en caisse. La première fois, je lis toutes les factures : compte 1 à 3 minutes, en wifi de préférence.</div></div>` : ''}
    ${RES && !ENCOURS ? corps() : ''}
  </div><div class="scr__bas">
    ${estAdmin() && !ENCOURS ? `<button class="btn btn--principal" data-action="per-lancer"${navigator.onLine ? '' : ' disabled'}>${vide ? 'Lancer l\'étude' : 'Refaire l\'étude'}</button>` : ''}
    <button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour</button></div></div>`, 'pertes');
}

export function lignePertes() {
  if (!estAdmin()) return '';
  const d = RES ? `${eur(RES.totaux.perteEur)} estimés sur ${RES.semaines.length} semaines` : 'Estimation : achats des factures contre ventes en caisse';
  return `<button class="ligne" data-action="pertes" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('fruit')}</div><div class="ligne__txt"><div class="ligne__titre">Pertes fruits et légumes</div><div class="ligne__detail">${esc(d)}</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}

export async function actionPertes(a, b, nav) {
  if (a === 'pertes') { ERREUR = ''; ecranPertes(nav); return true; }
  if (a === 'per-lancer') {
    if (ENCOURS) return true;
    ENCOURS = true; ERREUR = ''; ecranPertes(nav);
    try { await lancerEtude((n, t) => { const z = document.querySelector('[data-per-prog]'); if (z) z.textContent = `Facture ${n} sur ${t}`; }); }
    catch (x) { ERREUR = `L'étude n'a pas pu se faire : ${x.message}.`; }
    ENCOURS = false; ecranPertes(nav);
    return true;
  }
  return false;
}
