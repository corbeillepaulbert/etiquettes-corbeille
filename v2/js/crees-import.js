// Lignes du fichier d'import StorePOS : prix en attente (règle V1, inchangée) et fiches créées en caisse complétées dans PILOT.
// Un seul fichier pour les deux. Mise à jour (contrôle EAN = 1), 25 colonnes, département et TVA jamais vides, famille actuelle remise, stock vide.
import * as IMP from './moteur/import.js';
import { sameSup } from './moteur/facture.js';

/** Fournisseurs qui ont un code dans StorePOS : les seuls proposés, un fournisseur sans code bloquerait la ligne. */
export const codeFournisseur = (MAP, nom) => (nom && (Object.entries(MAP.four || {}).find(([n]) => sameSup(n, nom)) || [])[1]) || '';

/** MOD : ean → { prix, pa } (prix changé) ou { cree: 1, nomCaisse, dep, four, prix, pa } (fiche complétée). P : fiches connues, sans-nom comprises. */
export function lignesModifs(MOD, P, MAP) {
  const simples = {}, crees = [];
  for (const [e, c] of Object.entries(MOD)) if (c.cree) crees.push([e, c]); else simples[e] = c;
  const { rows, blk } = IMP.importRows(simples, P, MAP);
  for (const [e, c] of crees) {
    const o = P[e], lib = (c.nomCaisse || (o && o.lib) || '').trim(), non = why => blk.push({ e, lib: lib || e, why, cree: 1 });
    if (!o || !o.base) { non(['sa fiche n\'est pas encore dans la liste de produits de PILOT : département et famille inconnus. Dépose une liste récente dans EXPORTS STOREPOS']); continue; }
    const pa = c.pa > 0 ? c.pa : o.pa0 > 0 ? o.pa0 : null;
    // importRows (V1) bloque une ligne sans prix d'achat, pour ne pas effacer celui de StorePOS. Ici la fiche n'en a pas : on laisse la case vide.
    const r = IMP.importRows({ [e]: { ...c, nomCaisse: lib, pa: pa ?? 1 } }, { [e]: { ...o, dep: c.dep || o.dep } }, MAP);
    const why = r.blk.length ? r.blk[0].why : [], l = r.rows[0];
    if (!lib) why.push('nom à écrire');
    if (l && !(l[10] > 0)) why.push('prix de vente à écrire');
    if (l && !l[11]) why.push('département sans TVA : choisis-en un autre');
    if (why.length || !l) { non(why); continue; }
    if (pa == null) l[9] = '';
    l[13] = codeFournisseur(MAP, c.four || o.four);
    rows.push(l);
  }
  return { rows, blk };
}
/** La fiche telle qu'elle sera après l'import. */
export function ficheApres(o, m) {
  const f = { ...o, ...(m.prix != null ? { prix: m.prix } : {}), ...(m.pa != null ? { pa0: m.pa } : {}) };
  if (!m.cree) return f;
  if (m.nomCaisse) f.lib = m.nomCaisse;
  if (m.four) f.four = m.four;
  if (m.dep && m.dep !== o.dep) { f.dep = m.dep; const t = IMP.TVA_DE(m.dep); if (t != null) f.tva = t; }
  return f;
}
