// Panier et produits achetés ensemble (semaine 49, partie 7). Ouverts depuis le mode Magasin et « Mon objectif ».
// Données : action statsMois du script (version 9 ; taille des paniers depuis la version 11), demandée une fois par dernier jour
// complet (gérant, en ligne) puis gardée sur l'appareil (clé « panier ») : les écrans et « Souvent acheté avec » marchent hors ligne.
// Calculs : panier-calcul.js. Rien n'est écrit : ces écrans ne font que lire.
import { etat, lire, ecrire } from './donnees.js';
import { appel, estAdmin } from './drive.js';
import { infoVentes } from './ventes.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { categorie } from './conseil.js';
import { classeDe } from './abc.js';
import * as P from './panier-calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const nomMois = m => `${P.MOIS[+m.slice(4) - 1]} ${m.slice(0, 4)}`;
const moisCourt = m => `${P.MOIS_COURT[+m.slice(4) - 1]} ${m.slice(2, 4)}`;
const ent = x => Math.round(x).toLocaleString('fr-FR');
const nb1 = x => (Math.round(x * 10) / 10).toLocaleString('fr-FR');
const nb2 = x => x.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signe = n => { if (n == null) return ''; const v = Math.round(Math.abs(n)); return v === 0 ? '0 %' : `${n >= 0 ? '+' : '−'}${v.toLocaleString('fr-FR')} %`; };
const ecart = n => n == null ? '' : ` <span class="rap-ecart ${n >= 0 ? 'rap-ecart--plus' : 'rap-ecart--moins'}">${signe(n)}</span>`;
const pc = (a, b) => (b > 0 && a != null ? (a / b - 1) * 100 : null);
const auVentes = () => { const i = infoVentes(); return i && i.au ? i.au.replace(/-/g, '') : ''; };
const nomProduit = e => { const o = etat.produits[e]; return o ? joli(o.lib) : e; };

// Réglages de la première version (à confirmer par le gérant, voir la PR) : évidence = plus d'un ticket sur 10 ;
// au moins 6 tickets ensemble en 3 mois et deux fois plus souvent que d'habitude.
export const REGLAGES = { moisPaires: 3, courant: 0.10, min: 6, liftMin: 2 };

let PAN = null, ERREUR = '', RAYON = '', TRI = 'souvent', VOIR = 20, EN = null, demande = false;
export async function chargerPanier() { PAN = await lire('panier', null); EN = null; }

/** Les chiffres du script, une fois par dernier jour complet. */
export async function majPanier(forcer = false) {
  const au = auVentes(); if (!au) return !!PAN;
  if (!forcer && PAN && PAN.au === au) return true;
  if (!estAdmin() || !navigator.onLine) return !!PAN;
  ERREUR = '';
  try {
    const r = await appel('statsMois', { mois: P.moisVoulus(au, 25), paires: REGLAGES.moisPaires });
    if (!r || !r.ok) { ERREUR = r && r.erreur ? `Drive : ${r.erreur}` : 'Le script doit être en version 9 ou plus (Réglages → Tester la connexion).'; return !!PAN; }
    if (!Object.keys(r.mois || {}).length) { ERREUR = 'Les résumés des tickets sont encore en préparation dans le Drive (une à deux heures la première fois).'; return !!PAN; }
    PAN = { au, recu: Date.now(), mois: r.mois, enAttente: r.enAttente || [] }; EN = null;
    await ecrire('panier', PAN); return true;
  } catch (x) { ERREUR = `Drive : ${x.message}`; return !!PAN; }
}
const paires = () => { if (!EN && PAN) EN = P.ensemble(PAN.mois, etat.produits, { categorie, courant: REGLAGES.courant, min: REGLAGES.min, liftMin: REGLAGES.liftMin }); return EN; };

function attente(nav, titre, texte, ecran) {
  nav.afficher(`<div class="scr cb" data-ecran="${ecran}">${barreMode('magasin', '', true)}<div class="scr__corps">
    <h1 class="titre-1">${titre}</h1><div class="carte"><div class="titre-2">${esc(texte)}</div>${ERREUR ? `<div class="note" style="margin-top:8px">${esc(ERREUR)}</div>` : ''}</div></div>
    <div class="scr__bas"><button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour</button></div></div>`, ecran);
}

// ---------------------------------------------------------------- clients et panier
function barres(L, cle, titre) {
  const max = Math.max(...L.map(m => m[cle] || 0), 1), W = 340, H = 100, bw = W / L.length;
  const rects = L.map((m, i) => { const v = m[cle] || 0, h = Math.max(1, v / max * (H - 4)); return `<rect class="obj-b${m.partiel ? ' obj-b--partiel' : ''}${m.mois.slice(0, 4) % 2 ? ' obj-b--impair' : ''}" x="${(i * bw + 0.5).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${Math.max(1, bw - 1.5).toFixed(1)}" height="${h.toFixed(1)}"><title>${nomMois(m.mois)} : ${nb1(v)}</title></rect>`; }).join('');
  return `<div class="note">${titre}</div><svg class="obj-graph pan-graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(titre)}">${rects}</svg>
    <div class="fv-axe"><span>${moisCourt(L[0].mois)}</span><span>${moisCourt(L[L.length - 1].mois)}</span></div>`;
}
function tableau(L) {
  return `<table class="obj-table pan-table pan-mois"><thead><tr><th>Mois</th><th>Tickets</th><th>Panier</th><th>Art.</th><th>≤ 2</th></tr></thead><tbody>
    ${[...L].reverse().map(m => `<tr class="${m.partiel ? 'obj-partiel' : ''}"><th>${moisCourt(m.mois)}${m.partiel ? '*' : ''}</th><td>${ent(m.tickets)}</td><td>${nb2(m.panier)}</td><td>${m.articles.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td><td>${m.petits != null ? `${Math.round(m.petits)} %` : '–'}</td></tr>`).join('')}
  </tbody></table>
  <div class="note">Tickets = clients passés en caisse. Panier en euros TTC. « Art. » = articles par ticket. « ≤ 2 » = part des tickets d'un ou deux articles. * mois en cours (jusqu'au ${fr(PAN.au)}).</div>`;
}
function cartePeriode(cmp) {
  const { a, b } = cmp, douze = cmp.type === '12';
  const lig = (t, x, y, f) => `<div class="info"><span>${t}</span><b>${f(x)}${ecart(pc(x, y))}</b></div>`;
  return `<div class="carte">
    <div class="note">${douze ? '12 derniers mois complets' : '3 derniers mois complets'}, de ${nomMois(cmp.duA)} à ${nomMois(cmp.auA)}, comparés à ${douze ? `${nomMois(cmp.duB)} → ${nomMois(cmp.auB)}` : 'les mêmes mois l\'an dernier'}</div>
    ${lig('Clients (tickets)', a.tickets, b.tickets, ent)}
    ${lig('Clients par jour d\'ouverture', a.parJour, b.parJour, nb1)}
    ${lig('Panier moyen', a.panier, b.panier, euros)}
    ${lig('Articles par ticket', a.articles, b.articles, nb2)}
    ${a.petits != null && b.petits != null ? `<div class="info"><span>Paniers de 1 ou 2 articles</span><b>${Math.round(a.petits)} %<span class="note"> (avant ${Math.round(b.petits)} %)</span></b></div>` : ''}
  </div>`;
}
function carteTailles(L) {
  const C = L.filter(m => !m.partiel && m.tailles).slice(-12);
  if (!C.length) return `<div class="carte"><div class="note">La part des petits paniers arrive avec le script en version 11 : recolle Code.gs puis redéploie (Réglages → Tester la connexion). Le Drive prépare ensuite les mois en une à deux heures.</div></div>`;
  const t = [0, 0, 0, 0, 0], c = [0, 0, 0, 0, 0];
  for (const m of C) m.tailles.forEach((v, i) => { t[i] += v; if (m.taillesCa) c[i] += m.taillesCa[i]; });
  const T = t.reduce((a, x) => a + x, 0), CA = c.reduce((a, x) => a + x, 0) || 1;
  const petits = Math.round((t[0] + t[1]) / T * 100), petitsCa = Math.round((c[0] + c[1]) / CA * 100);
  return `<div class="carte">
    <div class="titre-3">Taille des paniers (${C.length} derniers mois)</div>
    <table class="obj-table pan-table"><thead><tr><th>Articles</th><th>Tickets</th><th>CA</th></tr></thead><tbody>
      ${P.TAILLES.map((n, i) => `<tr><th>${n}</th><td>${Math.round(t[i] / T * 100)} %</td><td>${Math.round(c[i] / CA * 100)} %</td></tr>`).join('')}</tbody></table>
    <div class="note fort">${petits} % des clients repartent avec 1 ou 2 articles ; ils font ${petitsCa} % du chiffre d'affaires. Un article de plus dans ces paniers-là, c'est là que se trouve la marge de progrès.</div>
  </div>`;
}
export async function ecranPanier(nav, { forcer = false } = {}) {
  if (!PAN || PAN.au !== auVentes() || forcer) attente(nav, 'Clients et panier', 'Je lis les tickets de caisse des deux dernières années…', 'panier');
  if (!(await majPanier(forcer)) || !PAN) { attente(nav, 'Clients et panier', auVentes() ? 'Les chiffres des mois ne sont pas arrivés.' : 'Il faut l\'appareil du gérant, relié au Drive.', 'panier'); return; }
  const L = P.moisPanier(PAN.mois, PAN.au).slice(-25), C = L.filter(m => !m.partiel);
  const cmp = P.comparaison(L), x = P.explication(cmp);
  const r3 = cmp && cmp.type === '12' && C.length >= 15 ? P.explication({ type: '3', a: somme3(C.slice(-3)), b: somme3(C.slice(-15, -12)) }) : null;
  nav.afficher(`<div class="scr cb" data-ecran="panier">${barreMode('magasin', 'Panier', true)}<div class="scr__corps">
    <h1 class="titre-1">Clients et panier</h1>
    <div class="note" style="margin-top:-12px">Tickets de caisse, mois par mois, à jour au ${fr(PAN.au)}.</div>
    ${x ? `<div class="carte pan-phrase">
      <div class="titre-3">D'où vient l'évolution ?</div>
      <div class="fort">${esc(x.phrase)}</div>
      ${r3 ? `<div>Ces 3 derniers mois, comparés aux mêmes mois l'an dernier : chiffre d'affaires ${signe(r3.eCA)}, clients ${signe(r3.eT)}, panier ${signe(r3.eP)}${r3.moteur === 'clients' ? ' : c\'est surtout le nombre de clients qui bouge' : r3.moteur === 'panier' ? ' : c\'est surtout le panier qui bouge' : ''}.</div>` : ''}
      <div class="note"><b>Pourquoi c'est utile :</b> chiffre d'affaires = nombre de clients × panier moyen. ${esc(x.utile)}</div>
    </div>` : '<div class="carte"><div class="note">Il faut au moins 15 mois de tickets pour comparer à l\'an dernier.</div></div>'}
    ${cmp ? cartePeriode(cmp) : ''}
    ${carteTailles(L)}
    <h2 class="titre-3">Mois par mois</h2>
    <div class="carte">${barres(L, 'parJour', 'Clients par jour d\'ouverture')}${barres(L, 'panier', 'Panier moyen (€)')}</div>
    <div class="carte obj-table-zone">${tableau(L)}</div>
    ${PAN.enAttente && PAN.enAttente.length ? `<div class="note">Mois encore en préparation dans le Drive : ${PAN.enAttente.map(moisCourt).join(', ')}.</div>` : ''}
  </div><div class="scr__bas">
    <button class="btn btn--principal" data-action="ensemble">${icone('achat', 'cb-ico cb-ico--24')}Produits achetés ensemble</button>
    <button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div></div>`, 'panier');
}
function somme3(L) { const t = L.reduce((a, x) => a + x.tickets, 0), ca = L.reduce((a, x) => a + x.ca, 0); return { tickets: t, ca, panier: t ? ca / t : 0 }; }

// ---------------------------------------------------------------- produits achetés ensemble
const RAISONS = { pain: 'le pain', sac: 'les sacs', divers: 'les touches « divers »', courant: `les produits présents dans plus d'un ticket sur ${Math.round(1 / REGLAGES.courant)}`, hors: 'les services et la consigne' };
function lignePaire(p) {
  const A = esc(nomProduit(p.a)), B = esc(nomProduit(p.b));
  return `<div class="carte suivi-ligne pan-paire">
    <div class="pan-noms"><button class="suivi-titre" data-action="ouvrir-fiche" data-e="${esc(p.a)}">${A}</button><span class="pan-plus">+</span><button class="suivi-titre" data-action="ouvrir-fiche" data-e="${esc(p.b)}">${B}</button></div>
    <div>Quand on achète <b>${A}</b>, ${B} est dans le ticket <b>${P.sur(p.pAB)}</b> <span class="note">(d'habitude : ${P.sur(p.base)})</span>.</div>
    <div class="ligne__detail">${ent(p.n)} tickets ensemble en ${paires().mois.length} mois${p.rayonA === p.rayonB ? ` · ${esc(p.rayonA)}` : ` · ${esc(p.rayonA)} et ${esc(p.rayonB)}`}</div>
    <div class="pan-idee">${icone('lampe', 'cb-ico cb-ico--24')}<span>${esc(P.idee(p, nomProduit, classeDe))}</span></div>
  </div>`;
}
export async function ecranEnsemble(nav, { forcer = false } = {}) {
  if (!PAN || PAN.au !== auVentes() || forcer) attente(nav, 'Produits achetés ensemble', 'Je lis les tickets des derniers mois…', 'ensemble');
  if (!(await majPanier(forcer)) || !PAN) { attente(nav, 'Produits achetés ensemble', auVentes() ? 'Les paires de produits ne sont pas arrivées.' : 'Il faut l\'appareil du gérant, relié au Drive.', 'ensemble'); return; }
  const E = paires();
  if (!E.mois.length) { attente(nav, 'Produits achetés ensemble', 'Les paires de produits sont encore en préparation dans le Drive.', 'ensemble'); return; }
  const rayons = {}; for (const p of E.paires) { for (const r of new Set([p.rayonA, p.rayonB])) if (r) rayons[r] = (rayons[r] || 0) + 1; }
  if (RAYON && !rayons[RAYON]) RAYON = '';
  const L = P.trier(P.duRayon(E.paires, RAYON), TRI), vus = L.slice(0, VOIR);
  const de = E.mois[0], a = E.mois[E.mois.length - 1];
  const ecartes = Object.entries(E.ecartes).filter(([k]) => RAISONS[k]);
  nav.afficher(`<div class="scr cb" data-ecran="ensemble">${barreMode('magasin', 'Ensemble', true)}<div class="scr__corps">
    <h1 class="titre-1">Produits achetés ensemble</h1>
    <div class="note" style="margin-top:-12px">${E.mois.length} derniers mois (${P.MOIS_COURT[+de.slice(4) - 1]} → ${nomMois(a)}), ${ent(E.N)} tickets. Mis de côté : le pain, les sacs, les touches « divers » et ce qui est dans plus d'un ticket sur ${Math.round(1 / REGLAGES.courant)}.</div>
    <div class="inv-puces" role="group" aria-label="Rayon">
      <button class="inv-puce${!RAYON ? ' inv-puce--actif' : ''}" data-action="ens-rayon" data-r="">Tous (${E.paires.length})</button>
      ${Object.entries(rayons).sort((x, y) => y[1] - x[1]).map(([r, n]) => `<button class="inv-puce${RAYON === r ? ' inv-puce--actif' : ''}" data-action="ens-rayon" data-r="${esc(r)}">${esc(r)} (${n})</button>`).join('')}
    </div>
    <div class="duo"><button class="btn ${TRI === 'souvent' ? 'btn--principal' : 'btn--secondaire'}" data-action="ens-tri" data-t="souvent">Les plus fréquents</button><button class="btn ${TRI === 'surprise' ? 'btn--principal' : 'btn--secondaire'}" data-action="ens-tri" data-t="surprise">Les plus étonnants</button></div>
    <div class="note">${TRI === 'souvent' ? 'Classés par nombre de tickets où on les trouve ensemble.' : 'Classés par écart avec l\'habitude : des paires plus rares, mais très liées.'} « D'habitude » = dans un ticket quelconque.</div>
    ${vus.length ? vus.map(lignePaire).join('') : '<div class="carte"><div class="note">Aucune paire assez fréquente dans ce rayon.</div></div>'}
    ${L.length > VOIR ? `<button class="btn btn--secondaire" data-action="ens-plus">Voir ${Math.min(20, L.length - VOIR)} de plus (${L.length - VOIR} en tout)</button>` : ''}
    ${ecartes.length ? `<details class="carte"><summary>Mis de côté</summary>${ecartes.map(([k, L2]) => `<div class="note"><b>${esc(RAISONS[k])}</b> : ${L2.slice(0, 8).map(e => esc(nomProduit(e))).join(', ')}${L2.length > 8 ? '…' : ''}</div>`).join('')}</details>` : ''}
    <div class="note">Une paire n'est montrée que si on la trouve dans au moins ${REGLAGES.min} tickets et au moins ${REGLAGES.liftMin} fois plus souvent que d'habitude. Tickets à jour au ${fr(PAN.au)}.</div>
  </div><div class="scr__bas">
    <button class="btn btn--principal" data-action="mode" data-mode="magasin">Retour au mode Magasin</button>
    <button class="btn btn--secondaire" data-action="panier">Clients et panier</button></div></div>`, 'ensemble');
}

// ---------------------------------------------------------------- fiche produit
/** « Souvent acheté avec » sur la fiche (gérant) : les 3 produits les plus souvent dans le même ticket, sur les données gardées. */
export function blocSouventAvec(p) {
  if (!estAdmin()) return '';
  if ((!PAN || PAN.au !== auVentes()) && !demande && navigator.onLine) { demande = true; majPanier().catch(() => { }); }
  if (!PAN) return '';
  const E = paires(), L = P.souventAvec(E, p.e);
  if (!L.length) return '';
  return `<div class="carte pan-fiche"><div class="titre-3">Souvent acheté avec</div>
    ${L.map(x => `<button class="ligne pan-avec" data-action="ouvrir-fiche" data-e="${esc(x.e)}"><div class="ligne__txt"><div class="ligne__titre">${esc(nomProduit(x.e))}</div><div class="ligne__detail">${P.sur(x.p)} dans le même ticket (${x.n} tickets en ${E.mois.length} mois)</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`).join('')}
    <div class="note">Idée : place-les près l'un de l'autre. Toute la liste : mode Magasin → Produits achetés ensemble.</div></div>`;
}

// ---------------------------------------------------------------- accès
export function lignePanier() {
  if (!estAdmin()) return '';
  return `<button class="ligne" data-action="panier" style="border:0;font:inherit;text-align:left;width:100%"><div class="ligne__ico">${icone('achat')}</div><div class="ligne__txt"><div class="ligne__titre">Clients et panier</div><div class="ligne__detail">Plus de clients ou des clients qui achètent plus ? Produits achetés ensemble</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}
export async function actionPanier(a, b, nav) {
  if (a === 'panier') { await ecranPanier(nav); return true; }
  if (a === 'ensemble') { VOIR = 20; await ecranEnsemble(nav); return true; }
  if (a === 'ens-rayon') { RAYON = b.dataset.r || ''; VOIR = 20; await ecranEnsemble(nav); return true; }
  if (a === 'ens-tri') { TRI = b.dataset.t === 'surprise' ? 'surprise' : 'souvent'; VOIR = 20; await ecranEnsemble(nav); return true; }
  if (a === 'ens-plus') { VOIR += 20; const y = document.querySelector('.scr__corps')?.scrollTop || 0; await ecranEnsemble(nav); const z = document.querySelector('.scr__corps'); if (z) z.scrollTop = y; return true; }
  return false;
}
