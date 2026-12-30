// « Créés en caisse » (30/12/2026) : la liste, puis un écran par produit pour le compléter (nom, département, fournisseur, prix) et passer au suivant.
// Rien n'est écrit dans StorePOS : les fiches complétées partent dans le même fichier d'import que les prix (facture.js).
import { etat } from './donnees.js';
import { barreMode, joli } from './ecrans.js';
import { icone } from './icones.js';
import { euros } from './calcul.js';
import { gestionCachee } from './appareils.js';
import { fichierFacture } from './drive.js';
import { pdfRead } from './moteur/lecture.js';
import * as IMP from './moteur/import.js';
import { sameSup, tvaOf } from './moteur/facture.js';
import { completerFicheCaisse, modifsEnAttente, codesStorePOS, lignesEnAttente, statsDeTexte } from './facture.js';
import { codeLu, factureLue, marquerLue } from './achats-lus.js';
import { aIdentifier, chercherOFF, designation } from './inconnus.js';
import * as C from './crees-calcul.js';
import * as D from './crees.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = d => d.split('-').reverse().join('/');
const nb = q => (Math.round(q * 10) / 10).toLocaleString('fr-FR');
const s = n => (n > 1 ? 's' : '');
const nombre = t => { const x = parseFloat(String(t).replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : null; };
const depConnu = dep => IMP.TVA_DE(dep) != null;
const app = () => document.getElementById('app');

let vue = 'faire', voir = 30, courant = '', passes = new Set(), lecture = null;

// ---------- accueil et rapport du matin ----------
/** « 2 produits créés en caisse », touche → la liste. Vide s'il n'y a rien à traiter. */
export function ligneCrees() {
  const n = D.nbCrees(); if (!n) return '';
  const v = D.nbNouveaux(), titre = v ? `${v}${v < n ? ` nouveau${v > 1 ? 'x' : ''}` : ''} produit${s(v)} créé${s(v)} en caisse` : `${n} produit${s(n)} créé${s(n)} en caisse`;
  return `<button class="ligne cre-resume" data-action="crees"><div class="ligne__ico">${icone('nouveau')}</div>
    <div class="ligne__txt"><div class="ligne__titre">${titre}</div><div class="ligne__detail">${v && v < n ? `${n} à traiter en tout` : `À traiter : nom, fournisseur, prix d'achat`}</div></div>${icone('chevron', 'cb-ico cb-ico--24')}</button>`;
}
/** Les deux onglets : ce que la caisse a créé, et les codes scannés que la caisse ne connaît pas encore (inconnus.js). */
export function ongletsCrees(actif) {
  const o = [['crees', 'Créés en caisse', D.nbCrees()], ['inconnus', 'Pas encore en caisse', aIdentifier().length]];
  return `<div class="at-onglets cre-onglets" role="tablist">${o.map(([a, t, n]) => `<button class="at-on${a === actif ? ' at-on--actif' : ''}" role="tab" aria-selected="${a === actif}" data-action="${a}"><b>${n}</b>${t}</button>`).join('')}</div>`;
}

// ---------- la liste ----------
function bandeauListe(g) {
  const i = D.infoListes(), sans = g.tous.filter(x => !x.o && x.etat !== 'ecarte').length, age = i.derniere ? (Date.now() - Date.parse(i.derniere)) / 864e5 : 0;
  if (!i.derniere || (!sans && age < 21)) return '';
  return `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>${sans ? 'Dépose une liste de produits récente pour compléter ces fiches' : 'Dépose une liste de produits récente'}. La dernière est du ${fr(i.derniere)}.${sans ? ` ${sans} produit${s(sans)} n'y ${sans > 1 ? 'sont' : 'est'} pas encore.` : ''}
    <details class="cre-comment"><summary>Comment faire ?</summary>Dans StorePOS : Back Office › Produits, clic droit sur le tableau, export Excel. Puis pose le fichier dans le dossier EXPORTS STOREPOS du Drive, avec la date dans son nom. Laisse les anciennes listes : elles servent à comparer.</details></span></div>`;
}
const nomBrut = x => x.o ? (x.o.lib.trim() || 'Sans nom') : (x.statut && x.statut.nom) || 'Nom pas encore reçu';
function carte(x, dbl) {
  const v = gestionCachee() ? null : D.ventesDe(x), n = x.o ? C.etatNom(x.o.lib) : '', m = C.manques(x, depConnu), pret = modifsEnAttente()[x.e], fait = x.etat === 'traite';
  const prix = x.o ? (x.o.prix != null ? euros(x.o.prix) : 'Prix à définir') : '';
  const pil = [D.estNouveau(x) && !x.etat ? ['ok', 'Nouveau'] : null, n === 'vide' || n === 'illisible' ? ['alerte', n === 'vide' ? 'Sans nom' : 'Nom illisible'] : null, dbl && dbl.length && !x.etat ? ['alerte', 'Doublon possible'] : null].filter(Boolean);
  return `<div class="carte cre-carte${n === 'vide' || n === 'illisible' ? ' cre-carte--fort' : ''}" data-k="${esc(x.k)}">
    ${pil.length ? `<div class="pastilles">${pil.map(([c, t]) => `<span class="pastille pastille--${c}">${t}</span>`).join('')}</div>` : ''}
    <div class="cre-l1"><div class="titre-3 cre-nom">${esc(nomBrut(x))}</div>${prix ? `<b class="cre-prix">${prix}</b>` : ''}</div>
    <div class="note">${esc(x.e)}<br>${esc(C.texteDate(x))}${x.entre && x.premiere ? ` · première vente le ${x.premiere.slice(8, 10)}/${x.premiere.slice(5, 7)}` : ''}${!x.premiere ? ' · jamais vendu' : ''}</div>
    ${v && x.premiere ? `<div class="note fort">${nb(v.q)} vendu${s(v.q)} · ${euros(v.ca)}${x.o || !(v.q > 0) ? '' : ` · payé ${euros(v.ca / v.q)} en moyenne`}</div>` : ''}
    ${dbl && dbl.length && !x.etat ? `<div class="note">Ressemble à ${dbl.slice(0, 2).map(y => `${esc(y.lib)} (${esc(y.e)})`).join(' et ')}</div>` : ''}
    ${fait ? `<div class="note">${x.statut.v && x.statut.v.nomCaisse && x.statut.v.nomCaisse !== x.statut.nom ? `« ${esc(x.statut.nom || 'sans nom')} » devient « ${esc(x.statut.v.nomCaisse)} » · ` : ''}traité le ${new Date(x.statut.t).toLocaleDateString('fr-FR')}${x.statut.par ? ` par ${esc(x.statut.par)}` : ''}</div>
      ${D.pasImporte(x) ? '<div class="note cre-attention">StorePOS garde encore l\'ancien nom : as-tu importé le fichier ?</div>' : ''}`
      : x.etat === 'ecarte' ? `<div class="note">Écarté le ${new Date(x.statut.t).toLocaleDateString('fr-FR')}</div>`
      : pret && pret.cree ? '' : m.length ? `<div class="note">Il manque : ${esc(m.join(', '))}</div>` : ''}
    ${x.etat ? `<button class="btn btn--discret" data-action="cre-remettre" data-k="${esc(x.k)}">Remettre à traiter</button>` : `<button class="btn btn--secondaire" data-action="cre-ouvrir" data-k="${esc(x.k)}">${pret && pret.cree ? 'Modifier' : 'Traiter'}</button>`}</div>`;
}
function blocPrets(g) {
  if (!g.prets.length) return '';
  const blk = new Map(lignesEnAttente().blk.map(b => [b.e, b.why])), bl = g.prets.filter(x => blk.has(x.e)), n = g.prets.length - bl.length;
  return `<div class="carte cre-prets"><div class="titre-2">${g.prets.length} produit${s(g.prets.length)} complété${s(g.prets.length)}</div>
    ${bl.length ? `<div class="note">${n ? `${n} prêt${s(n)} pour le fichier, ` : ''}${bl.length} en attente d'une liste de produits récente ou d'une correction.</div>` : ''}
    ${n ? `<button class="btn btn--principal" data-action="fac-fichiers">Voir le fichier d'import (${n})</button>` : ''}
    <details class="cre-comment"><summary>Voir ces produits</summary>${g.prets.map(x => `<div class="cre-pret"><div><b>${esc(modifsEnAttente()[x.e].nomCaisse || nomBrut(x))}</b>${blk.has(x.e) ? `<div class="note cre-attention">Bloqué : ${esc(blk.get(x.e).join(' ; '))}.</div>` : ''}</div><button class="btn btn--discret" data-action="cre-ouvrir" data-k="${esc(x.k)}">Modifier</button></div>`).join('')}</details></div>`;
}
/** Factures du Drive dont les codes-barres n'ont pas encore été lus par ce téléphone (PDF des 90 derniers jours). */
const aLire = nav => (nav.factures ? nav.factures() : []).filter(f => /\.pdf$/i.test(f.nom) && !/AGRIFRESH/i.test(f.nom) && !factureLue(f.id));
function blocFactures(nav, g) {
  if (gestionCachee() || !g.faire.length) return '';
  if (lecture) return `<div class="carte cre-lecture"><div class="titre-3" data-cre-lecture>Lecture des factures : ${lecture.i} sur ${lecture.n}</div><button class="btn btn--discret" data-action="cre-arreter">Arrêter</button></div>`;
  const n = aLire(nav).length; if (!n || !navigator.onLine) return '';
  return `<button class="btn btn--secondaire cre-lire" data-action="cre-factures">Chercher les prix d'achat dans ${n > 20 ? `20 des ${n}` : n > 1 ? `les ${n}` : 'la'} facture${s(n)} pas encore lue${s(n)}</button>`;
}
export function ecranCrees(nav, message = '') {
  const g = D.listeCrees(), i = D.infoListes(), dbl = C.doublons([...g.faire, ...g.prets], etat.produits), L = vue === 'faire' ? g.faire : g.traites;
  const html = `<div class="scr cb" data-ecran="crees">${barreMode('magasin', 'Caisse', true)}
  <div class="scr__corps">
    <h1 class="titre-1">Créés en caisse</h1>
    ${ongletsCrees('crees')}
    ${message ? `<div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>${esc(message)}</span></div>` : ''}
    ${!i.pret ? `<div class="carte"><div class="titre-2">Pas encore de liste.</div><div class="note">Il faut une liste de produits dans EXPORTS STOREPOS et les tickets de caisse. Ça se calcule tout seul, avec le réseau.</div></div>` : `
    ${bandeauListe(g)}
    ${blocPrets(g)}
    <div class="inv-puces cre-puces"><button class="inv-puce${vue === 'faire' ? ' cre-puce--actif' : ''}" data-action="cre-vue" data-v="faire" aria-pressed="${vue === 'faire'}">À traiter (${g.faire.length})</button><button class="inv-puce${vue === 'faits' ? ' cre-puce--actif' : ''}" data-action="cre-vue" data-v="faits" aria-pressed="${vue === 'faits'}">Traités (${g.traites.length})</button></div>
    ${vue === 'faire' ? blocFactures(nav, g) : ''}
    ${L.slice(0, voir).map(x => carte(x, dbl.get(x.k))).join('') || `<div class="carte"><div class="titre-2">${vue === 'faire' ? 'Rien à traiter.' : 'Aucun produit traité pour l\'instant.'}</div>${vue === 'faire' ? '<div class="note">Dès qu\'un produit est créé en caisse et vendu, il arrive ici le lendemain.</div>' : ''}</div>`}
    ${L.length > voir ? `<button class="btn btn--secondaire" data-action="cre-plus">Voir les ${Math.min(30, L.length - voir)} suivants</button>` : ''}
    ${vue === 'faits' && g.ecartes.length ? `<h2 class="titre-3">Écartés (${g.ecartes.length})</h2>${g.ecartes.map(x => carte(x)).join('')}` : ''}
    <div class="note">Depuis le ${fr(i.premiere > C.DEBUT ? i.premiere : C.DEBUT)}, les plus récents en haut.${i.premiere > C.DEBUT ? ` Je n'ai pas de liste de produits plus ancienne que celle du ${fr(i.premiere)} : ce qui a été créé avant n'est pas ici.` : ''}</div>`}
  </div>
  <div class="scr__bas">${vue === 'faire' && g.faire.length ? `<button class="btn btn--principal" data-action="cre-ouvrir" data-k="${esc(g.faire[0].k)}">Traiter à la suite (${g.faire.length})</button>` : ''}<button class="btn btn--secondaire" data-action="accueil">Retour à l'accueil</button></div></div>`;
  nav.afficher(html, 'crees');
  D.marquerVus();
}

// ---------- traiter un produit ----------
function propositions(x) {
  const P = [], f = codeLu(x.k), off = D.offDe(x.k), M = modifsEnAttente()[x.e] || {}, put = (src, nom) => { nom = String(nom || '').toUpperCase().replace(/\s+/g, ' ').trim().slice(0, 60); if (nom && !P.some(p => p.nom === nom)) P.push({ src, nom }); };
  if (f && f.des) put(`Facture ${f.sup} du ${fr(f.date).slice(0, 5)}`, f.des);
  if (off && off.trouve) put('OpenFoodFacts', designation(off));
  for (const o of C.voisines(x.k, etat.produits, 2, new Set(D.listeCrees().tous.map(y => y.k)))) put('Fiche voisine, même fabricant', o.lib);
  if (x.o && x.o.lib.trim() && M.nomCaisse) put('Nom tapé en caisse', x.o.lib);
  return P;
}
function blocPropositions(x) {
  const P = propositions(x), off = D.offDe(x.k);
  return `${off && off.image ? `<img src="${esc(off.image)}" alt="Photo du produit (OpenFoodFacts)" class="cre-img">` : ''}
    ${P.map(p => `<button class="cre-prop" data-action="cre-prendre" data-nom="${esc(p.nom)}"><span class="note">${esc(p.src)}</span><b>${esc(p.nom)}</b></button>`).join('')}
    <div class="note">${off === null ? (navigator.onLine ? 'Je cherche dans OpenFoodFacts…' : 'Pas de réseau : OpenFoodFacts plus tard.') : off.trouve ? '' : 'Absent d\'OpenFoodFacts.'}${!codeLu(x.k) ? ' Aucune facture lue n\'a ce code.' : ''}</div>`;
}
const suivants = () => D.listeCrees().faire.filter(x => x.k !== courant && !passes.has(x.k));
function ecranTraiter(nav, erreur = '', saisie = null) {
  const g = D.listeCrees(), x = g.tous.find(y => y.k === courant); if (!x) { ecranCrees(nav); return; }
  const M = modifsEnAttente()[x.e] || {}, o = x.o, f = codeLu(x.k), cache = gestionCachee(), v = cache ? null : D.ventesDe(x), dbl = C.doublons([...g.faire, ...g.prets], etat.produits).get(x.k) || [];
  const MAP = codesStorePOS(), dep = M.dep || (o && o.dep) || '', deps = IMP.DEPARTEMENTS(), ok = depConnu(dep);
  const nomFour = n => Object.keys(MAP.four).find(y => sameSup(y, n)) || '';
  const four = nomFour(M.four || (o && o.four) || (f && f.sup) || ''), S0 = saisie || {};
  const val = (k, d) => S0[k] !== undefined ? S0[k] : d;
  const pvHt = o && o.prix > 0 ? o.prix / tvaOf({ dep }) : null, cher = f && f.pu && pvHt && f.pu >= pvHt;
  const paPris = val('pa', M.cree ? M.pa != null : !!(f && f.pu && !cher));
  nav.afficher(`<div class="scr cb" data-ecran="cree-fiche">${barreMode('magasin', `${g.faire.length} à traiter`, true)}
  <div class="scr__corps">
    <h1 class="titre-1">Compléter la fiche</h1>
    <div class="carte cre-tete"><div class="note">Tapé en caisse</div><div class="titre-2 cre-nom">${esc(nomBrut(x))}</div>
      <div class="note">${esc(x.e)} · ${esc(C.texteDate(x))}${v && x.premiere ? ` · ${nb(v.q)} vendu${s(v.q)}, ${euros(v.ca)}` : !x.premiere ? ' · jamais vendu' : ''}</div>
      ${dbl.length ? `<div class="note cre-attention">Doublon possible : ${dbl.map(y => `${esc(y.lib)} (${esc(y.e)}${y.cree ? ', créé en caisse aussi' : ''})`).join(' ; ')}. Vérifie les deux paquets, PILOT ne fusionne rien.</div>` : ''}</div>
    ${!o ? `<div class="bandeau bandeau--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>Ce produit n'est pas encore dans la liste de produits${D.infoListes().derniere ? ` du ${fr(D.infoListes().derniere)}` : ''}. Tu peux le compléter, mais il n'ira dans le fichier d'import qu'avec une liste récente.</span></div>` : ''}
    ${erreur ? `<div class="bandeau bandeau--erreur" role="alert"><span>${esc(erreur)}</span></div>` : ''}
    <div class="carte cre-champs">
      <label class="fort" for="cre-nom">Nom en caisse</label>
      <input class="champ cre-saisie" id="cre-nom" maxlength="60" autocomplete="off" autocapitalize="characters" value="${esc(val('nom', M.nomCaisse || (o ? o.lib.trim() : '')))}" placeholder="PRODUIT MARQUE 500G">
      <div class="note" data-cre-court></div>
      <div class="cre-props" data-cre-props>${blocPropositions(x)}</div>
    </div>
    <div class="carte cre-champs">
      <label class="fort" for="cre-dep">Département</label>
      <select class="champ cre-saisie" id="cre-dep">${ok ? '' : `<option value="">${o ? `${esc(dep || 'Aucun')} : à remplacer` : 'Celui de la caisse (pas encore reçu)'}</option>`}${deps.map(d => `<option${d === val('dep', ok ? deps.find(y => IMP.TVA_DE(y) != null && y.toUpperCase() === dep.toUpperCase()) || dep : '') ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select>
      <div class="note" data-cre-tva></div>
      <label class="fort" for="cre-four">Fournisseur</label>
      <select class="champ cre-saisie" id="cre-four"><option value="">Je ne sais pas</option>${Object.keys(MAP.four).sort((a, b) => a.localeCompare(b, 'fr')).map(n => `<option${n === val('four', four) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
    </div>
    <div class="carte cre-champs">
      <label class="fort" for="cre-prix">Prix de vente TTC</label>
      <input class="champ cre-saisie" id="cre-prix" inputmode="decimal" autocomplete="off" value="${esc(val('prix', M.prix != null ? String(M.prix).replace('.', ',') : o && o.prix != null ? o.prix.toFixed(2).replace('.', ',') : ''))}" placeholder="${o ? 'Prix à définir' : 'pas encore reçu'}">
      <div class="note">${o && o.prix != null ? `En caisse : ${euros(o.prix)}. Change-le seulement s'il est faux.` : v && v.q > 0 ? `Payé ${euros(v.ca / v.q)} en moyenne d'après les tickets. Vide = on ne change rien.` : ''}</div>
      ${cache ? '' : `<div class="fort">Prix d'achat HT</div>
      ${f && f.pu ? `<label class="msg-case"><input type="checkbox" id="cre-pa" ${paPris ? 'checked' : ''}>${euros(f.pu)}, lu sur la facture ${esc(f.sup)} du ${fr(f.date)}</label>${f.note ? `<div class="note">${esc(f.note)}</div>` : ''}${cher ? '<div class="note cre-attention">Plus cher que le prix de vente hors taxe : c\'est sans doute le prix du carton. Vérifie avant de le prendre.</div>' : ''}`
      : `<div class="note">${o && o.pa0 > 0 ? `${euros(o.pa0)} dans StorePOS.` : 'Inconnu : aucune facture lue n\'a ce code. La case reste vide, rien n\'est inventé.'}</div>`}`}
    </div>
    <button class="btn btn--discret" data-action="cre-ecarter">Ce n'est pas une création de caisse</button>
  </div>
  <div class="scr__bas"><button class="btn btn--principal" data-action="cre-enregistrer">${suivants().length ? 'Enregistrer et passer au suivant' : 'Enregistrer'}</button>
    <div class="duo"><button class="btn btn--secondaire" data-action="cre-passer">Plus tard</button><button class="btn btn--secondaire" data-action="crees">La liste</button></div></div></div>`, 'cree-fiche');
  const nom = document.getElementById('cre-nom'), depS = document.getElementById('cre-dep');
  const court = () => { const t = nom.value.toUpperCase().trim(), z = app().querySelector('[data-cre-court]'); z.textContent = t.length > 19 ? `Sur le ticket : ${t.slice(0, 19)}` : ''; };
  const tva = () => { const t = IMP.TVA_DE(depS.value); app().querySelector('[data-cre-tva]').textContent = t != null ? `TVA ${String(t).replace('.', ',')} %, elle suit le département.` : ''; };
  nom.oninput = court; depS.onchange = tva; court(); tva();
  if (D.offDe(x.k) === null && navigator.onLine) chercherImage(x);
}
async function chercherImage(x) {
  let off = { trouve: false };
  try { off = await chercherOFF(x.k.length <= 8 ? x.k : x.e); await D.garderOff(x.k, off); } catch (e) { off = null; }
  if (courant !== x.k) return;
  const z = app().querySelector('[data-cre-props]'); if (z) z.innerHTML = off ? blocPropositions(x) : blocPropositions(x).replace('Je cherche dans OpenFoodFacts…', 'OpenFoodFacts ne répond pas.');
}
const lireSaisie = () => { const g = id => document.getElementById(id); return { nom: g('cre-nom').value, dep: g('cre-dep').value, four: g('cre-four').value, prix: g('cre-prix').value, ...(g('cre-pa') ? { pa: g('cre-pa').checked } : {}) }; };
function allerSuivant(nav) { const n = suivants()[0]; if (n) { courant = n.k; ecranTraiter(nav); app().querySelector('.scr__corps').scrollTop = 0; } else { courant = ''; passes = new Set(); ecranCrees(nav); } }

async function enregistrer(nav) {
  const x = D.listeCrees().tous.find(y => y.k === courant); if (!x) return ecranCrees(nav);
  const v = lireSaisie(), o = x.o, nom = v.nom.toUpperCase().replace(/\s+/g, ' ').trim(), prix = nombre(v.prix), f = codeLu(x.k);
  const refuser = t => { ecranTraiter(nav, t, v); app().querySelector('.bandeau--erreur')?.scrollIntoView({ block: 'center' }); };
  if (['vide', 'illisible'].includes(C.etatNom(nom))) return refuser('Écris un vrai nom : produit, marque, poids.');
  if (o && !v.dep) return refuser('Choisis le département : sans lui, StorePOS refuse la ligne.');
  if (v.prix.trim() && prix == null) return refuser('Ce prix de vente ne se lit pas. Écris par exemple 2,50.');
  if (o && prix == null) return refuser('Écris le prix de vente.');
  const champs = {
    nomCaisse: nom, dep: v.dep || null, four: v.four || null, prix: prix != null && !(o && o.prix != null && Math.abs(o.prix - prix) < 0.005) ? prix : null,
    pa: v.pa && f && f.pu ? f.pu : null, src: v.pa && f && f.pu ? `${f.sup} ${f.date}` : null
  };
  if (v.pa === undefined && (modifsEnAttente()[x.e] || {}).pa != null) { champs.pa = modifsEnAttente()[x.e].pa; champs.src = modifsEnAttente()[x.e].src; } // prix d'achat caché sur ce téléphone : on garde celui déjà pris
  const pareil = o && !(modifsEnAttente()[x.e] || {}).cree && nom === o.lib.trim().toUpperCase() && v.dep.toUpperCase() === (o.dep || '').toUpperCase() && (!v.four || sameSup(v.four, o.four)) && champs.prix == null && (champs.pa == null || Math.abs(champs.pa - (o.pa0 || 0)) < 0.0005);
  const k = x.k, defaire = pareil ? await D.dejaBon(x) : await completerFicheCaisse(x.e, champs);
  passes.delete(k); allerSuivant(nav);
  nav.toast(pareil ? 'Rien à changer : rangé dans Traités' : `${joli(nom)} enregistré`, async () => { await defaire(); courant = k; ecranTraiter(nav, '', v); });
}

async function lireFactures(nav) {
  const L = aLire(nav).slice(0, 20); if (!L.length || lecture) return;
  const moi = lecture = { i: 0, n: L.length }, avant = D.listeCrees().faire.filter(x => codeLu(x.k)).length; ecranCrees(nav);
  let rates = 0;
  for (const f of L) {
    if (lecture !== moi) break;
    moi.i++; const z = app().querySelector('[data-cre-lecture]'); if (z) z.textContent = `Lecture des factures : ${moi.i} sur ${moi.n}`;
    let pdf = null; try { pdf = await fichierFacture(f.id); } catch (x) { console.warn('[V2/Crees] facture pas reçue :', x.message); if (!navigator.onLine) break; if (/autorisée|refusée|trop gros/.test(x.message)) await marquerLue(f.id); continue; } // effacée ou déplacée dans le Drive : inutile d'y revenir
    try { const { text, imgs } = await pdfRead(pdf); if (imgs.length) rates++; else statsDeTexte(text); await marquerLue(f.id); } // une page scannée n'a pas de texte : à ouvrir dans « Travailler une facture »
    catch (x) { console.warn('[V2/Crees] facture illisible :', x.message); if (/lecteur PDF/.test(x.message)) break; rates++; await marquerLue(f.id); }
  }
  if (lecture === moi) lecture = null;
  const n = D.listeCrees().faire.filter(x => codeLu(x.k)).length - avant;
  if (app().querySelector('[data-ecran="crees"]')) { const st = app().querySelector('.scr__corps').scrollTop; ecranCrees(nav); app().querySelector('.scr__corps').scrollTop = st; }
  nav.toast(`${n > 0 ? `${n} produit${s(n)} retrouvé${s(n)} sur tes factures` : 'Aucun de ces produits sur ces factures'}${rates ? ` · ${rates} scannée${s(rates)} ou illisible${s(rates)}` : ''}`);
}

export async function actionCrees(a, b, nav) {
  if (a !== 'crees' && !a.startsWith('cre-')) return false;
  if (a === 'crees') {
    vue = 'faire'; voir = 30; courant = ''; passes = new Set(); ecranCrees(nav);
    D.synchroniserStatuts().then(c => { if (c && !courant && app().querySelector('[data-ecran="crees"]')) ecranCrees(nav); }).catch(() => { });
    return true;
  }
  if (a === 'cre-vue') { vue = b.dataset.v; voir = 30; ecranCrees(nav); return true; }
  if (a === 'cre-plus') { voir += 30; const y = app().querySelector('.scr__corps').scrollTop; ecranCrees(nav); app().querySelector('.scr__corps').scrollTop = y; return true; }
  if (a === 'cre-ouvrir') { courant = b.dataset.k; passes.delete(courant); ecranTraiter(nav); return true; }
  if (a === 'cre-prendre') { const i = document.getElementById('cre-nom'); i.value = b.dataset.nom; i.dispatchEvent(new Event('input')); return true; }
  if (a === 'cre-passer') { passes.add(courant); allerSuivant(nav); return true; }
  if (a === 'cre-enregistrer') { b.disabled = true; await enregistrer(nav); return true; }
  if (a === 'cre-ecarter' || a === 'cre-remettre') {
    const k = b.dataset.k || courant, x = D.listeCrees().tous.find(y => y.k === k); if (!x) return true;
    const ecarte = a === 'cre-ecarter', defaire = ecarte ? await D.ecarter(x) : await D.remettre(x);
    if (ecarte) allerSuivant(nav); else ecranCrees(nav);
    nav.toast(ecarte ? 'Écarté : il ne reviendra plus' : 'Remis à traiter', async () => { await defaire(); if (ecarte) { courant = k; ecranTraiter(nav); } else ecranCrees(nav); });
    return true;
  }
  if (a === 'cre-factures') { lireFactures(nav); return true; }
  if (a === 'cre-arreter') { lecture = null; ecranCrees(nav); return true; }
  return false;
}
/** Après une synchronisation : la liste ouverte se redessine sans bouger ; l'écran de saisie n'est jamais touché. */
export function rafraichirCrees(nav) {
  const z = app().querySelector('[data-ecran="crees"] .scr__corps'); if (!z || lecture || document.querySelector('.toast-zone')) return;
  const y = z.scrollTop; ecranCrees(nav); app().querySelector('.scr__corps').scrollTop = y;
}
