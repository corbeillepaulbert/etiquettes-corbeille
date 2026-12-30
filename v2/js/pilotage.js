// Affluence par heure et suivi de l'objectif (semaine 49, partie 6), plus la page imprimable « Mon magasin en chiffres ».
// Données du script (version 9) : « heures » (CA et tickets par jour et par heure) et le CA officiel de chaque clôture (CA_JOUR).
// Demandées à l'ouverture de l'écran (gérant, en ligne), une fois par dernier jour complet, puis gardées pour le hors-ligne.
// Aucune valeur du fonds de commerce n'est calculée : seulement le chiffre d'affaires réel et une projection présentée comme telle.
import { lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes, caJoursNF } from './ventes.js';
import { dec } from './rapport-calcul.js';
import { barreMode } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import * as A from './affluence-calcul.js';
import * as O from './objectif-calcul.js';
import { classementABC } from './abc.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const court = d => `${d.slice(6, 8)}/${d.slice(4, 6)}`;
const ent = x => `${Math.round(x).toLocaleString('fr-FR')} €`;
const k1 = x => (Math.round(x / 100) / 10).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nb1 = x => (Math.round(x * 10) / 10).toLocaleString('fr-FR');
const signe = n => n == null ? '' : `${n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('fr-FR')} %`;
const ecart = n => n == null ? '' : ` <span class="rap-ecart ${n >= 0 ? 'rap-ecart--plus' : 'rap-ecart--moins'}">${signe(n)}</span>`;
const auVentes = () => { const i = infoVentes(); return i && i.au ? i.au.replace(/-/g, '') : ''; };

let AFF = null, OBJ = null, ERREUR = '', CLE = 'ca', CHOIX = null;
export async function chargerPilotage() { AFF = await lire('affluence', null); OBJ = await lire('objectif', null); }

// ---------------------------------------------------------------- données
async function majAffluence(forcer = false) {
  const au = auVentes(); if (!au) return !!AFF;
  if (!forcer && AFF && AFF.au === au) return true;
  if (!estAdmin() || !navigator.onLine) return !!AFF;
  ERREUR = '';
  try {
    const P = A.periodes(au);
    const r = await appel('heures', { du: iso(P.du), au: iso(P.au) });
    if (!r || !r.ok) { ERREUR = r && r.erreur ? `Drive : ${r.erreur}` : 'Le script doit être en version 9 ou plus (Réglages → Tester la connexion).'; return !!AFF; }
    let n1 = null; try { const r1 = await appel('heures', { du: iso(P.duN1), au: iso(P.auN1) }); if (r1 && r1.ok) n1 = r1.heures; } catch (x) { }
    AFF = { au, P, heures: r.heures, heuresN1: n1, enAttente: r.enAttente || [], recu: Date.now() };
    await ecrire('affluence', AFF); return true;
  } catch (x) { ERREUR = `Drive : ${x.message}`; return !!AFF; }
}
/** CA officiel jour par jour : les 800 derniers jours arrivent avec les ventes (caJours) ; les jours plus anciens (depuis le
 *  28/07/2022) sont demandés une seule fois par tranches de 120 jours (ventesJours sans produit, seul CA_JOUR revient), puis gardés. */
async function majObjectif(forcer = false) {
  const au = auVentes(), recents = caJoursNF(); if (!au || !recents.length) return !!OBJ;
  if (!forcer && OBJ && OBJ.au === au) return true;
  if (!estAdmin() || !navigator.onLine) return !!OBJ;
  ERREUR = '';
  try {
    const premier = recents[0][0];
    let histo = OBJ && OBJ.histo && OBJ.histoJusqua >= O.DEBUT && OBJ.histoDe === O.DEBUT ? OBJ.histo : null;
    if (!histo || OBJ.histoJusqua < dec(premier, -1)) {
      histo = []; let d = O.DEBUT; const fin = dec(premier, -1);
      while (d <= fin) {
        const f = dec(d, 119) > fin ? fin : dec(d, 119);
        const r = await appel('ventesJours', { du: iso(d), au: iso(f), e: ['0000'] });
        if (!r || !r.ok) { ERREUR = r && r.erreur ? `Drive : ${r.erreur}` : 'Le script doit être en version 9 ou plus (Réglages → Tester la connexion).'; return !!OBJ; }
        histo.push(...(r.caJours || []).map(x => [x[0], x[1]]));
        d = dec(f, 1);
      }
    }
    OBJ = { au, recents: recents.map(x => [x[0], x[1]]), histo, histoDe: O.DEBUT, histoJusqua: dec(premier, -1), recu: Date.now() };
    await ecrire('objectif', OBJ); return true;
  } catch (x) { ERREUR = `Drive : ${x.message}`; return !!OBJ; }
}
const caOfficiel = () => O.caParJour(OBJ.recents, OBJ.histo);
function attente(nav, titre, texte, ecran) {
  nav.afficher(`<div class="scr cb" data-ecran="${ecran}">${barreMode('magasin', '', true)}<div class="scr__corps">
    <h1 class="titre-1">${titre}</h1><div class="carte"><div class="titre-2">${esc(texte)}</div>${ERREUR ? `<div class="note" style="margin-top:8px">${esc(ERREUR)}</div>` : ''}</div></div>
    <div class="scr__bas"><button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour</button></div></div>`, ecran);
}
const grilles = () => {
  const P = AFF.P, G = A.grille(AFF.heures, P.du, P.au), N1 = AFF.heuresN1 ? A.grille(AFF.heuresN1, P.duN1, P.auN1) : null;
  return { G, N1, comp: A.comparer(G, N1) };
};

// ---------------------------------------------------------------- affluence
function tableau(G, cle) {
  const max = A.maximum(G, cle);
  const tete = `<div class="aff-ligne aff-ligne--tete"><div class="aff-c aff-c--h"></div>${A.INITIALES.map((l, j) => `<div class="aff-c${G.ouverts[j] ? '' : ' aff-c--ferme'}" title="${A.JOURS[j]}">${l}</div>`).join('')}</div>`;
  // une ligne = une heure (cible de toute la largeur) : la toucher montre le détail de cette heure, jour par jour
  const lignes = G.heures.map(h => `<button class="aff-ligne${CHOIX === h ? ' aff-ligne--choisie' : ''}" data-action="aff-heure" data-h="${h}" aria-label="De ${+h} h à ${+h + 1} h"><div class="aff-c aff-c--h">${+h} h</div>${G.cellules.map((C, j) => {
    if (!G.ouverts[j]) return '<div class="aff-c aff-c--ferme">–</div>';
    const v = C[h][cle];
    return `<div class="aff-c aff-n${A.niveau(v, max)}">${Math.round(v)}</div>`;
  }).join('')}</button>`).join('');
  return `<div class="aff-grille">${tete}${lignes}</div>`;
}
function detailHeure(G, N1) {
  if (!CHOIX) return '<div class="note">Touche une heure pour voir le détail jour par jour.</div>';
  const h = CHOIX, t = G.parHeure[h], u = N1 && N1.parHeure[h];
  const pc = (a, b) => b > 0 ? Math.round((a / b - 1) * 100) : null;
  return `<div class="carte aff-detail"><div class="titre-3">De ${+h} h à ${+h + 1} h</div>
    ${G.cellules.map((C, j) => G.ouverts[j] ? `<div class="info"><span>${A.JOURS[j]}</span><b>${euros(C[h].ca)} · ${nb1(C[h].cl)} clients</b></div>` : '').join('')}
    <div class="info"><span>Tous les jours</span><b>${euros(t.ca)} · ${nb1(t.cl)} clients${u ? ecart(pc(t.cl, u.cl)) : ''}</b></div>
    ${u ? `<div class="note">Il y a un an, à cette heure : ${euros(u.ca)} et ${nb1(u.cl)} clients par jour.</div>` : ''}</div>`;
}
export async function ecranAffluence(nav, { forcer = false } = {}) {
  if (!AFF || AFF.au !== auVentes() || forcer) attente(nav, 'Affluence par heure', 'Je lis les heures de passage des 8 dernières semaines…', 'affluence');
  if (!(await majAffluence(forcer)) || !AFF) { attente(nav, 'Affluence par heure', auVentes() ? 'Les heures de passage ne sont pas arrivées.' : 'Il faut l\'appareil du gérant, relié au Drive.', 'affluence'); return; }
  const { G, N1, comp } = grilles(), X = A.extremes(G, CLE), P = AFF.P;
  const pp = A.phraseN1(comp);
  nav.afficher(`<div class="scr cb" data-ecran="affluence">${barreMode('magasin', 'Affluence', true)}<div class="scr__corps">
    <h1 class="titre-1">Affluence par heure</h1>
    <div class="note" style="margin-top:-12px">8 dernières semaines, du ${fr(P.du)} au ${fr(P.au)} · moyenne par jour d'ouverture.</div>
    <div class="carte aff-phrases">
      <div><b>Heures pleines</b> : ${esc(X.textePleines) || '—'}.</div>
      <div><b>Heures creuses</b> : ${esc(X.texteCreuses) || '—'}.</div>
      ${pp ? `<div>${esc(pp)}</div>` : ''}
    </div>
    <div class="duo"><button class="btn ${CLE === 'ca' ? 'btn--principal' : 'btn--secondaire'}" data-action="aff-cle" data-k="ca">Chiffre d'affaires</button><button class="btn ${CLE === 'cl' ? 'btn--principal' : 'btn--secondaire'}" data-action="aff-cle" data-k="cl">Clients</button></div>
    <div class="note">${CLE === 'ca' ? 'Euros encaissés en moyenne dans l\'heure.' : 'Nombre de tickets en moyenne dans l\'heure (un ticket = un client).'} Plus la case est foncée, plus il y a de monde.</div>
    ${tableau(G, CLE)}
    <div class="aff-legende"><span class="aff-c aff-n0">peu</span><span class="aff-c aff-n1"></span><span class="aff-c aff-n2"></span><span class="aff-c aff-n3">beaucoup</span></div>
    <div id="aff-detail">${detailHeure(G, N1)}</div>
    <h2 class="titre-3">Par jour de la semaine</h2>
    <div class="carte">${G.parJour.map((x, j) => `<div class="info"><span>${A.JOURS[j]}</span><b>${x ? `${ent(x.ca)} · ${Math.round(x.cl)} clients` : 'fermé'}</b></div>`).join('')}</div>
    <h2 class="titre-3">Comparé à l'an dernier</h2>
    ${comp ? `<div class="note" style="margin-top:-8px">Les mêmes 8 semaines il y a un an : du ${fr(P.duN1)} au ${fr(P.auN1)}.</div>
    <div class="carte">
      <div class="info"><span>Chiffre d'affaires par jour</span><b>${ent(comp.caJour)}${ecart(comp.ecartCa)}</b></div>
      <div class="info"><span>Clients par jour</span><b>${nb1(comp.clJour)}${ecart(comp.ecartCl)}</b></div>
      <div class="info"><span>Panier moyen</span><b>${comp.panier ? euros(comp.panier) : '—'}${ecart(comp.ecartPanier)}</b></div>
      <div class="note">Il y a un an : ${ent(comp.caJourN1)} et ${nb1(comp.clJourN1)} clients par jour, panier ${comp.panierN1 ? euros(comp.panierN1) : '—'}.</div>
    </div>
    <div class="carte">${comp.tranches.map(t => `<div class="info"><span>${esc(t.nom)}</span><b>${nb1(t.cl)} clients${ecart(t.ecartCl)}</b></div>`).join('')}
      <div class="note">Clients par jour dans chaque tranche, comparés aux mêmes jours de l'an dernier.</div></div>` : '<div class="carte"><div class="note">Pas de tickets pour les mêmes semaines de l\'an dernier.</div></div>'}
    <div class="note">Tickets de caisse à jour au ${fr(AFF.au)}. Un jour sans ticket compte comme un jour fermé.</div>
  </div><div class="scr__bas"><button class="btn btn--principal" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div></div>`, 'affluence');
}

// ---------------------------------------------------------------- objectif
function barres(mensuel) {
  const L = mensuel, max = Math.max(...L.map(m => m.ca), 1), W = 340, H = 120, bw = W / L.length;
  const rects = L.map((m, i) => { const h = Math.max(1, m.ca / max * (H - 4)); return `<rect class="obj-b${m.partiel ? ' obj-b--partiel' : ''}${m.mois.slice(0, 4) % 2 ? ' obj-b--impair' : ''}" x="${(i * bw + 0.5).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${Math.max(1, bw - 1.5).toFixed(1)}" height="${h.toFixed(1)}"><title>${O.MOIS[+m.mois.slice(4) - 1]} ${m.mois.slice(0, 4)} : ${Math.round(m.ca)} €</title></rect>`; }).join('');
  const ans = [...new Set(L.map(m => m.mois.slice(0, 4)))];
  return `<svg class="obj-graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Chiffre d'affaires mois par mois">${rects}</svg>
    <div class="fv-axe">${ans.map(a => `<span>${a}</span>`).join('')}</div>`;
}
function tableauMois(S) {
  const ans = S.annees.map(a => a.annee), par = {}; for (const m of S.mensuel) par[m.mois] = m;
  const cell = (y, i) => { const m = par[`${y}${String(i + 1).padStart(2, '0')}`]; return m ? `<td class="${m.partiel ? 'obj-partiel' : ''}">${k1(m.ca)}${m.partiel ? '*' : ''}</td>` : '<td>–</td>'; };
  return `<table class="obj-table"><thead><tr><th>Mois</th>${ans.map(a => `<th>${a}</th>`).join('')}</tr></thead><tbody>
    ${O.MOIS.map((n, i) => `<tr><th>${n.slice(0, 4)}${n.length > 4 ? '.' : ''}</th>${ans.map(y => cell(y, i)).join('')}</tr>`).join('')}
    <tr class="obj-total"><th>Total</th>${S.annees.map(a => `<td>${k1(a.ca)}${a.partiel ? '*' : ''}</td>`).join('')}</tr></tbody></table>
    <div class="note">En milliers d'euros TTC. * mois ou année en cours (jusqu'au ${fr(S.glissant.au)}).</div>`;
}
function cartesObjectif(S, imprimer = false) {
  const g = S.glissant, p = S.projection, an = S.annees[S.annees.length - 1];
  return `
    <div class="carte obj-carte">
      <div class="note">12 derniers mois, du ${fr(g.du)} au ${fr(g.au)}</div>
      <div class="rap-ca">${ent(g.ca)}</div>
      <div class="info"><span>Les 12 mois d'avant</span><b>${ent(g.avant)}${ecart(g.ecart)}</b></div>
    </div>
    <div class="carte">
      ${S.annees.map(a => `<div class="info"><span>${a.annee}${a.partiel ? ` (jusqu'au ${court(a.jusqua)})` : ''}</span><b>${ent(a.ca)}${a.ecart != null ? ecart(Math.round(a.ecart)) : ''}</b></div>`).join('')}
      <div class="note">${an.partiel ? `${an.annee} est comparé aux mêmes jours de ${an.annee - 1}. ` : ''}Chiffres officiels des clôtures de caisse.</div>
    </div>
    ${p ? `<div class="carte obj-projection">
      <div class="titre-3">Projection pour ${p.annee} (pas une promesse)</div>
      <div class="info"><span>Depuis le 1er janvier</span><b>${ent(p.ytd)}${ecart(Math.round(p.progression))}</b></div>
      <div class="info"><span>Au rythme actuel</span><b>≈\u00a0${ent(Math.round(p.auRythme / 100) * 100)}</b></div>
      <div class="info"><span>Si la fin d'année est comme l'an dernier</span><b>≈\u00a0${ent(Math.round(p.commeAnDernier / 100) * 100)}</b></div>
      <div class="note">« Au rythme actuel » : la fin de l'année (${ent(p.resteN1)} l'an dernier sur les mêmes jours) évolue comme le début (${signe(Math.round(p.progression))}). ${p.annee - 1} : ${ent(p.anN1)}.</div>
    </div>` : ''}
    ${imprimer ? '' : `<div class="carte"><div class="note">Ton objectif : un fonds de commerce valorisé à ${ent(O.OBJECTIF.valeur)} en moins de ${O.OBJECTIF.mois} mois, en augmentant le chiffre d'affaires. L'appli suit le chiffre d'affaires réel ; elle ne calcule pas de valeur du fonds (aucun coefficient).</div></div>`}`;
}
export async function ecranObjectif(nav, { forcer = false } = {}) {
  if (!OBJ || OBJ.au !== auVentes() || forcer) attente(nav, 'Mon objectif', 'Je lis le chiffre d\'affaires de chaque jour depuis 2022…', 'objectif');
  if (!(await majObjectif(forcer)) || !OBJ) { attente(nav, 'Mon objectif', auVentes() ? 'Le chiffre d\'affaires des mois n\'est pas arrivé.' : 'Il faut l\'appareil du gérant, relié au Drive.', 'objectif'); return; }
  const S = O.suivi(caOfficiel(), OBJ.au);
  nav.afficher(`<div class="scr cb" data-ecran="objectif">${barreMode('magasin', 'Objectif', true)}<div class="scr__corps">
    <h1 class="titre-1">Mon objectif</h1>
    <div class="note" style="margin-top:-12px">Chiffre d'affaires TTC des clôtures de caisse, à jour au ${fr(OBJ.au)}.</div>
    ${cartesObjectif(S)}
    <button class="ligne" data-action="panier" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('achat')}</div><div class="ligne__txt"><div class="ligne__titre">D'où vient l'évolution ?</div><div class="ligne__detail">Plus de clients ou des clients qui achètent plus : clients et panier</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>
    <h2 class="titre-3">Mois par mois depuis ${S.annees[0].annee}</h2>
    <div class="carte">${barres(S.mensuel)}</div>
    <div class="carte obj-table-zone">${tableauMois(S)}</div>
    <h2 class="titre-3">Les derniers mois comparés à l'an dernier</h2>
    <div class="carte">${S.mensuel.slice(-6).reverse().map(m => `<div class="info"><span>${O.MOIS[+m.mois.slice(4) - 1]} ${m.mois.slice(0, 4)}${m.partiel ? ` (jusqu'au ${court(m.jusqua)})` : ''}</span><b>${ent(m.ca)}${ecart(m.ecart != null ? Math.round(m.ecart) : null)}</b></div>`).join('')}
      <div class="note">Un mois en cours est comparé aux mêmes jours de l'an dernier.</div></div>
  </div><div class="scr__bas">
    <button class="btn btn--principal" data-action="chiffres">${icone('imprimer', 'cb-ico cb-ico--24')}Mon magasin en chiffres</button>
    <button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div></div>`, 'objectif');
}

// ---------------------------------------------------------------- page imprimable
export async function ecranChiffres(nav) {
  if (!OBJ) await majObjectif(); if (!AFF) await majAffluence();
  if (!OBJ) { attente(nav, 'Mon magasin en chiffres', 'Le chiffre d\'affaires des mois n\'est pas arrivé.', 'chiffres'); return; }
  const S = O.suivi(caOfficiel(), OBJ.au), abc = classementABC();
  let aff = '';
  if (AFF) { const { G, comp } = grilles(), X = A.extremes(G, 'cl'); aff = `<h2 class="titre-3">Affluence (8 dernières semaines)</h2><div class="carte">
    <div class="info"><span>Par jour</span><b>${ent(G.total.parJour)} · ${Math.round(G.total.clParJour)} clients · panier ${G.total.panier ? euros(G.total.panier) : '—'}</b></div>
    ${comp ? `<div class="info"><span>Sur un an</span><b>CA ${signe(comp.ecartCa)} · clients ${signe(comp.ecartCl)}</b></div>` : ''}
    <div class="note">Heures pleines : ${esc(X.textePleines)}. Heures creuses : ${esc(X.texteCreuses)}.</div></div>`; }
  nav.afficher(`<div class="scr cb chiffres" data-ecran="chiffres">${barreMode('magasin', 'Imprimer', true)}<div class="scr__corps">
    <h1 class="titre-1">La Corbeille Paul Bert en chiffres</h1>
    <div class="note" style="margin-top:-12px">Au ${fr(OBJ.au)} · chiffres réels des tickets de caisse (TTC), sauf la projection.</div>
    ${cartesObjectif(S, true)}
    <h2 class="titre-3">Mois par mois</h2>
    <div class="carte obj-table-zone">${tableauMois(S)}</div>
    ${aff}
    ${abc ? `<h2 class="titre-3">Produits (90 derniers jours)</h2><div class="carte"><div class="info"><span>Indispensables (A)</span><b>${abc.compte.A}</b></div><div class="info"><span>Bonnes ventes (B)</span><b>${abc.compte.B}</b></div><div class="info"><span>Petites ventes (C)</span><b>${abc.compte.C}</b></div><div class="info"><span>À sortir (D)</span><b>${abc.compte.D}</b></div></div>` : ''}
    <div class="note">Imprimé le ${new Date().toLocaleDateString('fr-FR')}. Aucune valeur du fonds de commerce n'est calculée ici.</div>
  </div><div class="scr__bas">
    <button class="btn btn--principal" data-action="chiffres-imprimer">${icone('imprimer', 'cb-ico cb-ico--24')}Imprimer</button>
    <button class="btn btn--secondaire" data-action="objectif">Retour</button></div></div>`, 'chiffres');
}

// ---------------------------------------------------------------- accès
export function lignesPilotage() {
  if (!estAdmin()) return '';
  const l = (a, ico, t, d) => `<button class="ligne" data-action="${a}" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone(ico)}</div><div class="ligne__txt"><div class="ligne__titre">${t}</div><div class="ligne__detail">${d}</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
  return l('affluence', 'frais', 'Affluence par heure', 'Heures pleines et creuses, comparées à l\'an dernier') + l('objectif', 'cible', 'Mon objectif', 'Chiffre d\'affaires sur 12 mois, mois par mois, projection');
}
export async function actionPilotage(a, b, nav) {
  if (a === 'affluence') { CHOIX = null; await ecranAffluence(nav); return true; }
  if (a === 'aff-cle') { CLE = b.dataset.k; await ecranAffluence(nav); return true; }
  if (a === 'aff-heure') {
    CHOIX = CHOIX === b.dataset.h ? null : b.dataset.h;
    const { G, N1 } = grilles();
    document.querySelectorAll('.aff-ligne--choisie').forEach(x => x.classList.remove('aff-ligne--choisie')); if (CHOIX) b.classList.add('aff-ligne--choisie');
    const z = document.getElementById('aff-detail'); if (z) z.innerHTML = detailHeure(G, N1);
    return true;
  }
  if (a === 'objectif') { await ecranObjectif(nav); return true; }
  if (a === 'chiffres') { await ecranChiffres(nav); return true; }
  if (a === 'chiffres-imprimer') { window.print(); return true; }
  return false;
}
