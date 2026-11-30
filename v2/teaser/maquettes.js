// Maquettes de la plaquette (session 18) : mêmes composants et mêmes classes que l'appli (css/composants.css),
// pour les écrans qui ont besoin des données du magasin. Toutes les données sont INVENTÉES (donnees-exemple.js).
import { icone } from '../js/icones.js';
import { barreMode, joli } from '../js/ecrans.js';
import { logo } from '../js/marque.js';
import { euros } from '../js/calcul.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const scr = (mode, droite, corps, bas = '') => `<div class="scr cb">${barreMode(mode, droite, true)}<div class="scr__corps">${corps}</div>${bas ? `<div class="scr__bas">${bas}</div>` : ''}</div>`;
const ligne = (ico, titre, detail, droite = '', cls = '') => `<div class="ligne ${cls}"><div class="ligne__ico">${ico}</div><div class="ligne__txt"><div class="ligne__titre">${titre}</div>${detail ? `<div class="ligne__detail">${detail}</div>` : ''}</div>${droite}</div>`;
const info = (t, v) => `<div class="info"><span>${t}</span><b>${v}</b></div>`;

// ---------- code-barres EAN-13 (dessiné) et étiquettes ----------
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export function ean13(code, h = 40) {
  const d = code.split('').map(Number); const p = PAR[d[0]];
  let b = '101'; for (let i = 1; i <= 6; i++) b += (p[i - 1] === 'L' ? L : G)[d[i]];
  b += '01010'; for (let i = 7; i <= 12; i++) b += R[d[i]]; b += '101';
  const rects = [...b].map((x, i) => x === '1' ? `<rect x="${i}" y="0" width="1" height="${(i < 3 || (i >= 45 && i < 50) || i >= 92) ? h + 5 : h}"/>` : '').join('');
  return `<svg viewBox="-9 0 113 ${h + 14}" class="ean" aria-hidden="true"><g fill="#16140F">${rects}</g><text x="-8" y="${h + 13}" font-size="10" font-family="ui-monospace,monospace">${code[0]}</text><text x="5" y="${h + 13}" font-size="10" font-family="ui-monospace,monospace" letter-spacing="2.2">${code.slice(1, 7)}</text><text x="51" y="${h + 13}" font-size="10" font-family="ui-monospace,monospace" letter-spacing="2.2">${code.slice(7)}</text></svg>`;
}
const prixUnite = (prix, lib) => {
  const m = lib.match(/(\d+(?:[.,]\d+)?)\s?(KG|G|L|CL|ML)\b/i); if (!m) return '';
  let q = parseFloat(m[1].replace(',', '.')); const u = m[2].toUpperCase();
  if (u === 'G') q /= 1000; if (u === 'CL') q /= 100; if (u === 'ML') q /= 1000;
  return `${euros(prix / q)} le ${/L/.test(u) ? 'litre' : 'kilo'}`;
};
export const etiquette = (p, top = false) => `<div class="etiq${top ? ' etiq--top' : ''}"><div class="etiq__nom">${esc(joli(p.lib))}</div><div class="etiq__bas"><div><div class="etiq__prix">${euros(p.prix)}</div><div class="etiq__unite">${prixUnite(p.prix, p.lib)}</div></div>${ean13(p.e, 34)}</div></div>`;
export function planche(produits) { const c = []; for (let i = 0; i < 24; i++) { const p = produits[i % produits.length]; c.push(etiquette(p, p.top)); } return `<div class="planche">${c.join('')}</div>`; }

// ---------- carte « Ventes à jour » de l'accueil (tickets de caisse) ----------
export const carteVentes = () => `<div class="carte ventes-carte"><div class="note">Ventes à jour au samedi 28 novembre</div>
  <div class="ventes-ca">1 240,00 € <span class="ventes-ecart ventes-ecart--plus">+6 %</span></div>
  <div class="note">Il y a un an, même jour : 1 170,00 € · 96 clients · panier 12,90 €</div>
  <div class="note fort">7 derniers jours : 8 310,00 € (+4 % sur un an)</div></div>`;

// ---------- rapport du matin ----------
export function ecranRapport() {
  return scr('magasin', 'Rapport du matin', `
    <div class="carte rap-carte"><div class="note">Samedi 28 novembre, dernier jour complet</div><div class="rap-ca">1 240,00 € <span class="rap-ecart rap-ecart--plus">+6 % sur un an</span></div>
      <div class="infos">${info('7 derniers jours', '8 310 € <span class="rap-ecart rap-ecart--plus">+4 %</span>')}${info('Clients', '96')}${info('Panier moyen', '12,90 €')}</div></div>
    <div class="rap-alertes"><div class="rap-alerte rap-alerte--erreur">${icone('alerte', 'cb-ico cb-ico--24')}<span>Semoule moyenne 1 kg : plus vendue depuis 3 jours. Rayon vide ?</span></div>
      <div class="rap-alerte rap-alerte--succes">${icone('courbe', 'cb-ico cb-ico--24')}<span>Thé vert menthe : +60 % en 4 semaines.</span></div></div>
    <h2 class="titre-3">Ruptures probables</h2>
    ${ligne(icone('alerte'), 'Semoule Moyenne 1 kg', 'vendue 9 jours sur 10, rien depuis 3 jours', '', 'rap-ligne')}
    <button class="btn btn--secondaire">${icone('achat', 'cb-ico cb-ico--24')}Ajouter à ma liste d'achat</button>`);
}

// ---------- fiche produit enrichie ----------
export function blocFicheVentes() {
  const sem = [9, 11, 10, 12, 14, 13, 12, 15, 16, 14, 13, 15, 17, 18, 16, 15, 14, 16, 18, 19, 17, 16, 18, 20, 21, 19, 18, 17, 19, 22, 24, 23, 21, 20, 22, 25, 30, 34, 28, 22, 20, 19, 21, 23, 22, 21, 20, 22, 24, 23, 22, 25];
  const n1 = sem.map((v, i) => Math.max(4, v - 4 + ((i * 7) % 5) - 2));
  const W = 320, H = 90, bw = W / sem.length, mx = 36;
  const barres = sem.map((v, i) => `<rect class="fv-b" x="${(i * bw + .5).toFixed(1)}" y="${(H - v / mx * H).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${(v / mx * H).toFixed(1)}"/>`).join('');
  const courbe = n1.map((v, i) => `${i ? 'L' : 'M'}${(i * bw + bw / 2).toFixed(1)} ${(H - v / mx * H).toFixed(1)}`).join(' ');
  return `<div class="carte fv"><div class="titre-3">Ventes</div>
    <div class="fv-pers">${[['7 jours', '24'], ['28 jours', '92'], ['90 jours', '290'], ['365 jours', '1 080']].map(([a, b]) => `<div class="fv-per"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
    <div class="fv-courbe"><svg class="fv-graph" viewBox="0 0 ${W} ${H}" height="${H}">${barres}<path class="fv-n1" d="${courbe}"/></svg>
      <div class="fv-legende"><span><i class="fv-l-b"></i>52 semaines</span><span><i class="fv-l-n1"></i>l'an dernier</span></div></div>
    <div class="fv-faits"><div class="fv-fait"><span>Meilleur jour</span><b>samedi</b></div><div class="fv-fait"><span>Meilleure heure</span><b>17 h – 19 h</b></div><div class="fv-fait"><span>Souvent acheté avec</span><b>Semoule</b></div></div></div>`;
}

// ---------- dormants et nouveaux produits ----------
export function ecranDormants() {
  return scr('magasin', 'Dormants', `
    <h1 class="titre-1">Produits dormants</h1><div class="note" style="margin-top:-8px">Plus vendus depuis 60 jours, classés par argent immobilisé.</div>
    ${[['Sirop de grenadine 70 cl', '74 jours sans vente · 14 en stock', '29 €'], ['Biscuits fourrés 300 g', '68 jours · 22 en stock', '18 €'], ['Pâte à tartiner 750 g', '91 jours · 6 en stock', '15 €']].map(([a, b, c]) => ligne(icone('pot'), a, b, `<b class="rap-euros">${c}</b>`)).join('')}
    <h2 class="titre-3">Nouveaux produits</h2>
    ${ligne(icone('nouveau'), 'Lait fermenté 1 L', '<b style="color:var(--succes)">Très bon départ</b> · 2 fois sa famille')}
    ${ligne(icone('nouveau'), 'Thé noir 500 g', '<b style="color:var(--alerte)">Ne prend pas</b> · un tiers de sa famille')}`,
    `<button class="btn btn--secondaire">Garder</button><button class="btn btn--principal">Ne plus racheter</button>`);
}

// ---------- affluence ----------
export function ecranAffluence() {
  const J = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], H = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const niv = (h, j) => j === 6 && h > 13 ? -1 : Math.min(3, Math.max(0, Math.round((h >= 17 && h <= 19 ? 2.4 : h >= 11 && h <= 12 ? 1.6 : .7) + (j >= 4 ? .8 : 0) - (h === 9 || h === 20 ? 1 : 0))));
  const tete = `<div class="aff-ligne aff-ligne--tete"><span class="aff-c aff-c--h"></span>${J.map(j => `<span class="aff-c">${j}</span>`).join('')}</div>`;
  const lignes = H.map(h => `<div class="aff-ligne"><span class="aff-c aff-c--h">${h} h</span>${J.map((j, i) => { const n = niv(h, i); return n < 0 ? '<span class="aff-c aff-c--ferme">–</span>' : `<span class="aff-c aff-n${n}"></span>`; }).join('')}</div>`).join('');
  return scr('magasin', 'Affluence', `<h1 class="titre-1">Affluence par heure</h1><div class="note" style="margin-top:-8px">Clients par heure, 8 dernières semaines.</div>
    <div class="aff-grille">${tete}${lignes}</div>
    <div class="aff-phrases"><div><b>Heures pleines :</b> vendredi et samedi, 17 h – 19 h.</div><div><b>Heures creuses :</b> mardi, 14 h – 16 h.</div></div>`);
}

// ---------- objectif ----------
export function ecranObjectif() {
  const m = [62, 58, 66, 70, 68, 72, 64, 60, 71, 75, 78, 30];
  const W = 320, H = 110, bw = W / 12;
  const g = m.map((v, i) => `<rect class="obj-b${i === 11 ? ' obj-b--partiel' : i % 2 ? ' obj-b--impair' : ''}" x="${i * bw + 3}" y="${H - v / 80 * H}" width="${bw - 6}" height="${v / 80 * H}"/>`).join('');
  return scr('magasin', 'Mon objectif', `<h1 class="titre-1">Mon objectif</h1>
    <div class="carte obj-carte"><div class="note">12 derniers mois (clôtures de caisse)</div><div class="rap-ca">812 000 € <span class="rap-ecart rap-ecart--plus">+5 %</span></div>
      <svg class="obj-graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${g}</svg><div class="fv-axe"><span>déc.</span><span>nov.</span></div></div>
    <div class="carte obj-projection"><div class="titre-3">Fin d'année, si ça continue</div><div class="note">Projection, pas une promesse : environ <b class="fort" style="color:var(--encre)">820 000 €</b>.</div></div>
    <button class="btn btn--secondaire">${icone('imprimer', 'cb-ico cb-ico--24')}Mon magasin en chiffres</button>`);
}

// ---------- classement A/B/C ----------
export function ecranABC() {
  const l = [['A', 'Eau minérale 1,5 L', 'vendue presque tous les jours, 1re en CA'], ['A', 'Lait fermenté 1 L', 'régulier, bonne marge'], ['B', 'Thé vert menthe 250 g', 'monte : +60 % sur un an'], ['C', 'Biscuits fourrés 300 g', 'quelques ventes par mois'], ['D', 'Sirop de grenadine 70 cl', 'aucune vente depuis 90 jours']];
  return scr('magasin', 'Classement', `<h1 class="titre-1">A, B, C, D</h1><div class="note" style="margin-top:-8px">Chaque produit a sa lettre et sa raison en une ligne.</div>
    ${l.map(([c, n, d]) => ligne(`<span class="abc abc--${c}">${c}</span>`, n, d)).join('')}
    <div class="bandeau">${icone('info', 'cb-ico cb-ico--24')}<span>Les A passent en premier dans les ruptures et le recomptage.</span></div>`);
}

// ---------- panier et produits achetés ensemble ----------
export function ecranEnsemble() {
  const paire = (a, b, n, idee) => `<div class="carte pan-paire" style="display:grid"><div class="pan-noms"><b>${a}</b><span class="pan-plus">+</span><b>${b}</b></div><div class="note"><b class="fort" style="color:var(--encre)">${n} fois sur 10</b>, l'un part avec l'autre.</div><div class="pan-idee">${icone('cible', 'cb-ico cb-ico--24')}<span>${idee}</span></div></div>`;
  return scr('magasin', 'Achetés ensemble', `<h1 class="titre-1">Achetés ensemble</h1>
    <div class="carte"><div class="note">Panier moyen</div><div class="rap-ca">12,90 € <span class="rap-ecart rap-ecart--plus">+3 %</span></div><div class="note">Plus de clients, et des clients qui achètent un peu plus.</div></div>
    ${paire('Semoule moyenne', 'Pois chiches', 4, 'Mets-les côte à côte en rayon.')}
    ${paire('Thé vert menthe', 'Sucre en poudre', 3, 'Une étiquette « Pour le thé » sur les deux.')}`);
}

// ---------- pertes fruits et légumes ----------
export function ecranPertes() {
  const l = [['Tomate grappe', 'acheté 120 kg, vendu 88 kg', 27], ['Banane', 'acheté 210 kg, vendu 176 kg', 16], ['Courgette', 'acheté 64 kg, vendu 57 kg', 11]];
  return scr('magasin', 'Pertes', `<h1 class="titre-1">Pertes fruits et légumes</h1><div class="note" style="margin-top:-8px">Factures lues, comparées à la caisse, 12 semaines.</div>
    ${l.map(([n, d, p], i) => `<div class="carte per-ligne"><div class="per-titre"><span class="per-rang">${i + 1}</span><b>${n}</b><span class="per-badge" style="margin-left:auto">${p} %</span></div><div class="note"><span class="per-barre" style="width:${p * 4}px"></span>${d}</div></div>`).join('')}
    <div class="bandeau bandeau--alerte">${icone('info', 'cb-ico cb-ico--24')}<span>Une estimation : vendu sous « Fruits divers », un produit ne se compare pas.</span></div>`);
}

// ---------- inventaire à plusieurs ----------
export function ecranInventaire() {
  const z = [['Épicerie salée', 'Samira, Yanis', 82], ['Boissons', 'Karim', 64], ['Frais', 'Léa', 40], ['Réserve', '—', 0]];
  return scr('inventaire', 'Gérant', `<h1 class="titre-1">Grand inventaire</h1>
    <div class="carte" style="display:grid;gap:8px"><div class="note">Code du jour pour entrer</div><div style="font:800 44px/1 var(--font-titre);letter-spacing:6px">482 615</div><div class="note">4 téléphones comptent en ce moment.</div></div>
    ${z.map(([n, q, p]) => `<div class="carte" style="display:grid;gap:8px;padding:12px 16px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${n}</b><span class="note">${p} %</span></div><div class="inv-barre-av"><div style="width:${p}%"></div></div><div class="note">${q}</div></div>`).join('')}
    <div class="rap-alerte rap-alerte--alerte">${icone('alerte', 'cb-ico cb-ico--24')}<span>2 produits comptés deux fois avec des quantités différentes.</span></div>`,
    `<button class="btn btn--principal btn--inventaire">Voir les écarts</button>`);
}

// ---------- messages entre les téléphones ----------
export function ecranMessages() {
  return scr('magasin', 'Messages', `<div class="accueil__haut"><h1 class="titre-1">Messages</h1><span class="synchro synchro--ok">À jour</span></div>
    <div class="msg-fils"><span class="msg-fil msg-fil--actif">Magasin</span><span class="msg-fil">Papa</span><span class="msg-fil">Caisse</span></div>
    <div class="msg-liste">
      <div class="msg"><div class="msg__qui">Samira · Caisse · 9:12</div><div class="msg__texte">Plus de pois chiches en rayon.</div><div class="msg__produit">${icone('pot', 'cb-ico cb-ico--24')}<span><b>Pois Chiches 1 kg</b><small>Rayon vide signalé</small></span></div></div>
      <div class="msg msg--moi"><div class="msg__qui">Moi · 9:20</div><div class="msg__texte">Je les prends ce matin.</div></div>
      <div class="msg"><div class="msg__qui">Papa · 10:02</div><div class="msg__texte">Refaire les étiquettes du thé.</div><div class="msg__tache">${icone('check', 'cb-ico cb-ico--24')}À faire · Fait par Yanis</div></div>
    </div>`, `<div class="champ" style="display:flex;align-items:center;color:var(--encre-2)">Écrire un message</div>`);
}

// ---------- Ramadan 2027 ----------
const jourMois = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
export function ecranRamadan({ jours, debut, aid }) {
  const p = [['Dattes Deglet Nour 500 g', 'Commander le 10 janvier', '190'], ['Lait fermenté 1 L', 'En 3 fois : se garde 15 jours', '330'], ['Feuilles de brick', 'Commander le 24 janvier', '160']];
  return scr('achat', 'Ramadan 2027', `
    <div class="ram-alerte"><div><b>Ramadan dans ${jours} jours</b><span>Du ${jourMois(debut)} à l'Aïd le ${jourMois(aid)}</span></div></div>
    <div class="carte" style="display:grid;gap:6px"><div class="titre-3">Le magasin jour par jour</div><div class="note">Les achats démarrent 6 jours avant ; les 10 derniers jours font un tiers du mois ; veille de l'Aïd : la plus grosse journée.</div></div>
    <h2 class="titre-3">Calendrier de commande</h2>
    ${p.map(([n, d, q]) => ligne(icone('agenda'), n, d, `<b class="rap-euros" style="color:var(--achat)">${q}</b>`)).join('')}`,
    `<button class="btn btn--principal btn--achat">Ajouter à ma liste d'achat</button>`);
}

// ---------- produit inconnu ----------
export function ecranInconnu(code) {
  return scr('magasin', 'Samira · Caisse', `<div><div class="note">Nouveau produit</div><h1 class="titre-2">${esc(code)}</h1></div>
    <div class="carte" style="display:grid;gap:14px"><div style="display:flex;gap:14px;align-items:center"><div class="vignette" style="width:96px;height:96px;background:var(--alerte-fond);color:var(--alerte)">${icone('pot')}</div>
      <div><div class="titre-2">Harissa douce</div><div class="note">Boîte 135 g</div></div></div><div class="note">Trouvé dans une base de produits ouverte. C'est bien ce produit ?</div>
      <div class="duo"><button class="btn btn--principal" style="width:100%">Oui, c'est ça</button><button class="btn btn--secondaire">Non</button></div></div>`,
    `<button class="btn btn--principal">Signaler au responsable</button>`);
}

// ---------- Aide en 3 langues ----------
export function ecranAide(t, langue, dir) {
  const bouton = s => esc(s).replace(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => `<b class="aide-bouton">${a}</b>${b ? ` (${b})` : ''}`).replace(/\{\{([^|}]+)(?:\|([^}]+))?\}\}/g, (m, a, b) => `« ${a} »${b ? ` (${b})` : ''}`);
  return `<div class="aide-boite cb" dir="${dir}" style="height:100%;padding-top:0"><div class="aide-barre"><span class="aide-barre__titre">${esc(t.ui.titre)}</span></div>
    <div class="aide-corps"><div><h1 class="aide-titre">${esc(t.fiches.scanner.titre)}</h1><div class="note">${esc(langue)}</div></div>
    ${t.fiches.scanner.etapes.slice(0, 3).map((e, i) => `<p class="aide-texte"><b>${(i + 1).toLocaleString(dir === 'rtl' && /فارسی/.test(langue) ? 'fa' : 'fr')}.</b> ${bouton(e)}</p>`).join('')}</div></div>`;
}

// ---------- iPad : navigation latérale avec la marque ----------
export function navLaterale(actif = 'Tableau de bord', appareil = 'iPad') {
  const items = [['maison', 'Tableau de bord'], ['magasin', 'Magasin'], ['achat', 'Achat'], ['courbe', 'Ventes'], ['semaine', 'Rapport du matin'], ['imprimer', 'Étiquettes'], ['message', 'Messages'], ['inventaire', 'Inventaire'], ['aide', 'Aide']];
  return `<nav class="lat"><div class="lat__marque">${logo({ fond: 'nuit' })}<div><b>PILOT</b><span>Corbeille Paul Bert</span><span>${esc(appareil)}</span></div></div>
    ${items.map(([i, t]) => `<div class="lat__item${t === actif ? ' lat__item--actif' : ''}">${icone(i, 'cb-ico cb-ico--24')}${t}${t === 'Messages' ? '<span class="pastille pastille--top">2</span>' : ''}</div>`).join('')}</nav>`;
}
