// Écrans de la V2. Les mêmes fonctions servent à l'appli et aux maquettes du teaser.
import { icone } from './icones.js';
import { calculAchat, euros, marge } from './calcul.js';
import { enTeteMarque } from './marque.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ACCENTS = { cremerie: 'crémerie', sale: 'salé', legumes: 'légumes', epicerie: 'épicerie', epices: 'épices', the: 'thé', cafe: 'café', pate: 'pâte', pates: 'pâtes' };
export function joli(lib) {
  // « AYRAN SUNTAT 1L » → « Ayran Suntat 1 L » : lecture plus facile, le libellé caisse reste inchangé.
  const s = String(lib || '').toLowerCase().replace(/\s+/g, ' ').trim()
    .replace(/(\d)\s?(kg|g|gr|l|cl|ml)\b/g, (m, d, u) => `${d} ${u === 'gr' ? 'g' : u === 'l' ? 'L' : u}`);
  const acc = s.replace(/[a-z]+/g, w => ACCENTS[w] || w);
  return acc.replace(/(^|[ (-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
}

export function barreMode(mode, droite = '', fermer = false) {
  const noms = { magasin: 'Magasin', achat: 'Achat', inventaire: 'Inventaire' };
  return `<div class="mode mode--${mode}">${icone(mode, 'cb-ico cb-ico--24')}${noms[mode]}<span class="mode__qui">${esc(droite)}</span>${fermer ? `<button class="mode__fermer" data-action="accueil" aria-label="Fermer">${icone('x', 'cb-ico cb-ico--24')}</button>` : ''}</div>`;
}

export function ecranAccueil({ bonjour = 'Bonjour', date = '', aTraiter = 0, donnees = '', petites = [['factures', 'facture', 'Lire une facture'], ['donnees', 'import', 'Mettre à jour les ventes']], liens = [['reglages', 'Réglages']], extra = '', haut = '', appareil = '', marque = true } = {}) {
  return `<div class="scr cb">
  <div class="scr__corps">
    ${marque ? enTeteMarque(appareil) : ''}
    <div class="accueil__haut"><h1 class="titre-1">${esc(bonjour)}</h1>${aTraiter ? `<button class="compteur" data-action="a-traiter">${aTraiter} à traiter</button>` : ''}</div>
    ${date ? `<div class="note" style="margin-top:-12px">${esc(date)}</div>` : ''}
    ${haut}
    <div class="acc-tuiles">
      <button class="tuile tuile--magasin" data-action="mode" data-mode="magasin">${icone('magasin')}<div><b>Magasin</b><span class="desc">Prix, ventes, étiquettes</span></div></button>
      <button class="tuile tuile--achat" data-action="mode" data-mode="achat">${icone('achat')}<div><b>Achat</b><span class="desc">Combien en prendre, et pourquoi</span></div></button>
      ${extra}
      ${petites.map(([a, i, t]) => `<button class="tuile tuile--petite" data-action="${a}">${icone(i)}<b>${t}</b></button>`).join('')}
    </div>
    ${donnees ? `<div class="note">${donnees}</div>` : ''}
    <div class="acc-liens">${liens.map(([a, t]) => `<button class="lien" data-action="${a}">${t}</button>`).join('')}</div>
  </div>
  <div class="scr__bas"><button class="btn btn--principal" data-action="scanner">${icone('scan')}Scanner un produit</button></div>
</div>`;
}

export function ecranEclair({ type = 'ok', nom = '', info = '', detail = '' }) {
  const ic = { ok: 'check', inconnu: 'x', deja: 'alerte' }[type];
  return `<div class="eclair eclair--${type} cb" style="height:100%;min-height:100%">${icone(ic)}<div class="eclair__nom">${esc(nom)}</div>${info ? `<div class="eclair__info">${esc(info)}</div>` : ''}${detail ? `<div class="corps-fort">${esc(detail)}</div>` : ''}</div>`;
}

export function blocVentes(c, contexte) {
  const titre = contexte === 'achat' ? 'Prends' : 'Si tu en reprends';
  return `<div class="achat">
    <div class="achat__prends">${titre}</div>
    <div class="achat__qte"><b data-qte>${c.qte}</b><span>${c.unite}</span>${contexte === 'achat' ? `<span class="achat__reglage"><button class="btn btn--geste" data-action="moins" aria-label="Un de moins">−</button><button class="btn btn--geste" data-action="plus" aria-label="Un de plus">+</button></span>` : ''}</div>
    <div class="achat__pourquoi">Pourquoi ce chiffre</div>
    ${c.raisons.map(r => `<div class="raison">${icone(r.icone, 'cb-ico cb-ico--24')}<span>${r.html}</span></div>`).join('')}
    ${c.alerte ? `<div class="bandeau bandeau--alerte" style="margin-top:12px">${icone('alerte', 'cb-ico cb-ico--24')}<span>${c.alerte}</span></div>` : ''}
    <div class="fiabilite">${c.fiabilite}</div>
  </div>`;
}

export function rayon(p) {
  if (p.ray) return joli(p.ray);
  if (p.fam && !/cr[eé]ation/i.test(p.fam)) return joli(p.fam);
  return joli(String(p.dep || '').replace(/\b(ls\s+)?taux\s+(r[eé]duit|normal|interm\w*)\b/i, '').trim());
}

function enTeteProduit(p, c, pict = 'pot') {
  const pills = [];
  if (c.top) pills.push('<span class="pastille pastille--top">Top vente</span>');
  return `<div class="produit"><div class="vignette">${icone(pict)}</div><div><h2 class="titre-2">${esc(joli(p.lib))}</h2><div class="note">${esc(rayon(p))}</div></div></div>${pills.length ? `<div class="pastilles">${pills.join('')}</div>` : ''}`;
}

export function carteMagasin(p, meta, reglages, { pict = 'pot', cacherVentes = false } = {}) {
  const c = calculAchat(p, meta, reglages);
  const m = marge(p);
  if (cacherVentes) return `<div class="carte" style="display:grid;gap:16px">${enTeteProduit(p, c, pict)}<div class="grand-prix"><b>${euros(p.prix)}</b><span class="note">prix en caisse</span></div></div>`;
  return `<div class="carte" style="display:grid;gap:16px">
      ${enTeteProduit(p, c, pict)}
      <div class="grand-prix"><b>${euros(p.prix)}</b><span class="note">prix en caisse</span></div>
      <div class="infos">
        <div class="info"><span>Vendu par mois</span><b>${c.parMois != null ? Math.round(c.parMois) : '0'}</b></div>
        ${m != null ? `<div class="info"><span>Marge</span><b>${m}\u00a0%</b></div>` : ''}
      </div>
    </div>`;
}

export function ecranFicheMagasin(p, meta, reglages, { qui = '', lectureSeule = true, pict = 'pot', extra = '', actions = '', cacherVentes = false } = {}) {
  const c = calculAchat(p, meta, reglages);
  return `<div class="scr cb">
  ${barreMode('magasin', qui, true)}
  <div class="scr__corps">
    ${carteMagasin(p, meta, reglages, { pict, cacherVentes })}
    ${extra}
    ${cacherVentes ? '' : blocVentes(c, 'magasin')}
  </div>
  <div class="scr__bas">
    ${actions || (lectureSeule ? `<div class="note" style="text-align:center">Pour changer le prix ou imprimer : l'appli actuelle, pour l'instant.</div>` : `<button class="btn btn--principal">${icone('imprimer')}Imprimer l'étiquette</button>`)}
    <button class="btn btn--secondaire" data-action="scanner">${icone('scan', 'cb-ico cb-ico--24')}Scanner un autre produit</button>
  </div>
</div>`;
}

export function ecranFicheAchat(p, meta, reglages, { qui = '', pict = 'bouteille', extra = '', calc = null } = {}) {
  const c = calc || calculAchat(p, meta, reglages);
  return `<div class="scr cb">
  ${barreMode('achat', qui, true)}
  <div class="scr__corps">
    ${enTeteProduit(p, c, pict)}
    <div class="note" style="margin-top:-8px">Prix en caisse : <b class="fort" style="color:var(--encre)">${euros(p.prix)}</b></div>
    ${blocVentes(c, 'achat')}
    ${extra}
  </div>
  <div class="scr__bas">
    <button class="btn btn--principal btn--achat" data-action="ajouter">Ajouter à ma liste</button>
    <button class="btn btn--secondaire" data-action="scanner">${icone('scan', 'cb-ico cb-ico--24')}Scanner le suivant</button>
  </div>
</div>`;
}

// ---------- module Ventes (session 11) : l'écran seul, préparé par ventes-ecran.js ----------
const nbFr = (x, d = 0) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pcFr = x => { if (x == null) return ''; const v = Math.abs(x) < 10 ? Math.round(Math.abs(x) * 10) / 10 : Math.round(Math.abs(x)); return v === 0 ? '0 %' : `${x >= 0 ? '+' : '−'}${v.toLocaleString('fr-FR')} %`; };
const ecartFr = (x, nouveau = false) => nouveau ? '<span class="rap-ecart rap-ecart--plus">nouveau</span>' : x == null ? '' : `<span class="rap-ecart ${x >= 0 ? 'rap-ecart--plus' : 'rap-ecart--moins'}">${pcFr(x)}</span>`;
const eurosSigne = x => `${x >= 0 ? '+' : '−'}${euros(Math.abs(x))}`;
const qteFr = x => (x.pese ? `${nbFr(x.q, 3)} kg` : nbFr(x.q, Math.abs(x.q - Math.round(x.q)) > 0.0005 ? 3 : 0));
const partFr = x => (x > 0 && x < 0.05 ? '< 0,1 %' : `${nbFr(x, 1)} %`);
const qteListe = x => (x.pese ? qteFr(x) : `${qteFr(x)} vendu${Math.abs(x.q) > 1 ? 's' : ''}`);
const puce = (action, attrs, texte, actif) => `<button class="ven-puce${actif ? ' ven-puce--actif' : ''}" data-action="${action}" ${attrs} aria-pressed="${actif ? 'true' : 'false'}">${texte}</button>`;

/** Écran Ventes : période, comparaison, chiffres du haut, liste produit par produit (ou groupes), filtres, export. */
export function ecranVentes(v) {
  const p = v.per, r = v.res;
  const choixPeriode = v.types.map(([k, t]) => puce('ven-type', `data-t="${k}"`, t, v.type === k)).join('');
  const libre = v.type === 'libre' ? `<div class="ven-libre"><label class="note" for="ven-du">Du</label><input class="champ ven-date" type="date" id="ven-du" value="${esc(v.libre.du)}" min="${esc(v.debut)}" max="${esc(v.au)}">
    <label class="note" for="ven-au">au</label><input class="champ ven-date" type="date" id="ven-au" value="${esc(v.libre.fin)}" min="${esc(v.debut)}" max="${esc(v.au)}">
    <button class="btn btn--secondaire" data-action="ven-libre">Voir cette période</button></div>` : '';
  const nav = `<div class="ven-nav"><button class="ven-fleche" data-action="ven-prec" aria-label="Période précédente"${v.precOk ? '' : ' disabled'}>‹</button>
    <div class="ven-nav__txt"><b>${esc(p.libelle.replace(/ \(jusqu.*\)$/, ''))}</b>${p.jusqua ? `<span class="note">${esc(p.jusqua.replace(/^./, c => c.toUpperCase()))}</span>` : ''}</div>
    <button class="ven-fleche" data-action="ven-suiv" aria-label="Période suivante"${v.suivOk ? '' : ' disabled'}>›</button></div>`;
  const cmp = `<div class="ven-cmp">${v.comparaisons.map(([k, t]) => puce('ven-cmp', `data-c="${k}"`, t, v.cmpMode === k)).join('')}</div>
    <div class="note ven-cmp-txt">Comparé à : ${esc(v.cmp.libelle)}</div>`;
  let haut = '';
  if (r) {
    const ligne = (t, a, b, f) => `<div class="info"><span>${t}</span><b>${a != null ? f(a) : '–'}${b != null && a != null && b > 0 ? ' ' + ecartFr((a / b - 1) * 100) : ''}</b></div>`;
    haut = `<div class="carte ven-haut">
      <div class="note">${r.officiel ? "Chiffre d'affaires (clôtures de caisse)" : "Chiffre d'affaires (lignes de tickets)"}</div>
      <div class="ventes-ca">${euros(r.ca)}${r.ecartPct != null ? ` <span class="ventes-ecart ${r.ecart >= 0 ? 'ventes-ecart--plus' : 'ventes-ecart--moins'}">${pcFr(r.ecartPct)}</span>` : ''}</div>
      ${r.caB != null ? `<div class="note fort">${eurosSigne(r.ecart)} par rapport à ${euros(r.caB)}</div>` : v.cmpVide ? `<div class="note">${esc(v.cmpVide)}</div>` : ''}
      <div class="infos">
        ${ligne('Clients', r.clients, r.clientsB, x => nbFr(x))}
        ${ligne('Panier moyen', r.panier, r.panierB, euros)}
        ${ligne('Produits différents vendus', r.vendus, r.vendusB, x => nbFr(x))}
      </div>
      ${r.officiel && Math.abs(r.sansCode) >= 1 ? `<div class="note">Liste ci-dessous : ${euros(r.caTickets)} lus dans les lignes de tickets ; ${euros(Math.abs(r.sansCode))} ${r.sansCode > 0 ? 'passés sans code-barres' : 'de différence'}.</div>` : ''}
      ${!r.officiel ? '<div class="note">Clôtures de caisse pas disponibles pour cette période : clients et panier ne sont pas connus.</div>' : ''}
      ${r.anomalie ? '<div class="note">Décembre 2022 : un remboursement par carte fausse le chiffre de ces jours-là.</div>' : ''}
    </div>`;
  }
  const etat = v.message ? `<div class="carte"><div class="titre-2">${esc(v.message)}</div>${v.detail ? `<div class="note" style="margin-top:8px">${esc(v.detail)}</div>` : ''}
    ${(v.recents || []).length ? `<div class="note fort" style="margin-top:8px">Déjà consultées, lisibles hors ligne :</div><div class="ven-recents">${v.recents.map(x => `<button class="btn btn--secondaire" data-action="ven-ouvrir" data-du="${esc(x.du)}" data-au="${esc(x.au)}">${esc(x.libelle)}</button>`).join('')}</div>` : ''}</div>` : '';
  const f = v.filtres, nbF = v.nbFiltres;
  const barre = r ? `<div class="ven-puces">${v.groupes.map(([k, t]) => puce('ven-groupe', `data-g="${k}"`, t, v.groupe === k)).join('')}</div>
  <div class="ven-barre"><div class="ven-puces">
    <button class="ven-puce ven-puce--filtres${nbF || v.filtresOuverts ? ' ven-puce--actif' : ''}" data-action="ven-filtres" aria-expanded="${v.filtresOuverts ? 'true' : 'false'}">${icone('loupe', 'cb-ico cb-ico--24')}Filtres${nbF ? ` (${nbF})` : ''}</button>
    ${v.groupe ? '' : v.tris.filter(([k]) => v.avecCmp || !/hausse|baisse/.test(k)).map(([k, t]) => puce('ven-tri', `data-t="${k}"`, t, v.tri === k)).join('')}
  </div></div>` : '';
  const sel = (k, t) => `<label class="ven-champ"><span class="note">${t}</span><select class="champ ven-select" data-ven-filtre="${k}"><option value="">Tous</option>${v.valeurs[k].map(x => `<option value="${esc(x.v)}"${f[k] === x.v ? ' selected' : ''}>${esc(x.v.startsWith('\u0000') ? x.nom : joli(x.nom))} (${x.n})</option>`).join('')}</select></label>`;
  const filtres = r && v.filtresOuverts ? `<div class="carte ven-filtres">
    <input id="ven-rech" class="champ" type="search" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Chercher par nom ou code" aria-label="Chercher par nom ou code" value="${esc(f.texte || '')}">
    ${sel('ray', 'Rayon')}${sel('fam', 'Famille')}${sel('dep', 'Département')}${sel('four', 'Fournisseur')}
    <div class="ven-puces">${puce('ven-fl', '', 'Fruits, légumes et pain', f.fl !== false)}${v.avecCmp ? puce('ven-sens', 'data-s="hausse"', 'En hausse', f.sens === 'hausse') + puce('ven-sens', 'data-s="baisse"', 'En baisse', f.sens === 'baisse') : ''}</div>
    ${nbF ? '<button class="btn btn--discret" data-action="ven-effacer">Effacer les filtres</button>' : ''}
  </div>` : '';
  const chip = v.chips.length ? `<div class="ven-puces">${v.chips.map(c => `<button class="ven-puce ven-puce--actif" data-action="ven-retirer" data-k="${esc(c.k)}">${esc(c.t)} ✕</button>`).join('')}</div>` : '';
  let liste = '';
  if (r && v.groupe) {
    liste = v.lesGroupes.length ? v.lesGroupes.map(g => `<button class="ven-l" data-action="ven-ouvrir-groupe" data-g="${esc(v.groupe)}" data-v="${esc(g.cle)}">
      <span class="ven-l__nom">${esc(g.cle.startsWith('\u0000') ? g.nom : joli(g.nom))}</span>
      <span class="ven-l__chif"><b>${euros(g.ca)}</b><span>${partFr(g.part)}</span><span>${g.n} produit${g.n > 1 ? 's' : ''}</span>${g.ecart != null ? ecartFr(g.ecartPct, g.caB === 0 && g.ca > 0) : ''}</span></button>`).join('') : '<div class="carte"><div class="note">Aucun produit avec ces filtres.</div></div>';
  } else if (r) {
    liste = v.lignes.length ? v.lignes.map(x => `<button class="ven-l${x.connu ? '' : ' ven-l--inconnu'}" data-action="ven-fiche" data-e="${esc(x.e)}">
      <span class="ven-l__nom">${x.connu ? esc(joli(x.lib)) : `${esc(x.e)} · produit inconnu du catalogue`}</span>
      <span class="ven-l__chif"><b>${euros(x.ca)}</b><span>${qteListe(x)}</span><span>${partFr(x.part)}</span>${v.avecCmp ? ecartFr(x.ecartPct, x.nouveau) + (/hausse|baisse/.test(v.tri) || f.sens ? `<span>${eurosSigne(x.ecart)}</span>` : '') : ''}</span></button>`).join('')
      : '<div class="carte"><div class="note">Aucun produit avec ces filtres.</div></div>';
    if (v.reste > 0) liste += `<button class="btn btn--secondaire" data-action="ven-plus">Voir plus (${v.reste} de plus)</button>`;
  }
  const total = r ? `<div class="note fort ven-total">${v.groupe ? `${v.lesGroupes.length} groupe${v.lesGroupes.length > 1 ? 's' : ''}` : `${v.nb} produit${v.nb > 1 ? 's' : ''}`} · ${euros(v.tot.ca)}${v.avecCmp && v.tot.caB > 0 ? ` · ${ecartFr((v.tot.ca / v.tot.caB - 1) * 100)}` : ''}${nbF || v.chips.length ? ' (avec les filtres)' : ''}</div>` : '';
  return `<div class="scr cb" data-ecran="ventes">${barreMode('magasin', 'Ventes', true)}
  <div class="scr__corps">
    <div class="note">Tickets de caisse, à jour au ${esc(v.auFr)}${v.horsLigne ? ' · hors ligne' : ''}.</div>
    <div class="ven-types">${choixPeriode}</div>
    ${libre}${nav}${cmp}
    ${etat}${haut}${barre}${filtres}${chip}${total}
    <div id="ven-liste" class="ven-liste">${liste}</div>
  </div>
  <div class="scr__bas">${r ? `<button class="btn btn--principal" data-action="ven-excel">${icone('import')}Exporter la liste en Excel</button>` : ''}<button class="btn btn--secondaire" data-action="mode" data-mode="magasin">Retour au mode Magasin</button></div>
</div>`;
}

/** Bloc en tête de la fiche ouverte depuis le module Ventes : le produit sur la période choisie. */
export function blocVentesPeriode(x, per, cmp) {
  return `<div class="carte ven-fiche">
    <div class="titre-3">${esc(per.libelle)}</div>
    <div class="infos">
      <div class="info"><span>Quantité</span><b>${qteFr(x)}</b></div>
      <div class="info"><span>Chiffre d'affaires</span><b>${euros(x.ca)}${cmp ? ' ' + ecartFr(x.ecartPct, x.nouveau) : ''}</b></div>
      <div class="info"><span>Part du total</span><b>${nbFr(x.part, 1)} %</b></div>
      ${cmp ? `<div class="info"><span>${esc(cmp.libelle.replace(/^./, c => c.toUpperCase()))}</span><b>${euros(x.caB || 0)}</b></div>` : ''}
    </div>
    <button class="btn btn--secondaire" data-action="ventes">Retour aux ventes</button>
  </div>`;
}
