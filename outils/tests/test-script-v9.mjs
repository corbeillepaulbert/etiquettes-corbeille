// Script version 9 : toutes les données de la semaine, calculées depuis les tickets de caisse NF525 réels (Drive simulé).
import { monDrive, violations } from './gas-mock.mjs';
const CLE = 'une-phrase-secrete-tres-longue-pour-le-test';
const { ctx, props, appli } = monDrive({ nf525: '/home/claude/nf525-test' }); props.CLE_APPLI = CLE; ctx.installer();
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ cle: CLE, ...o }) } }).texte);
const ok = (t, c) => console.log(c ? 'OK ' : 'ÉCHEC', t);
ok('ping version 9 ou plus', post({ action: 'ping' }).version >= 9);
ok('avant préparation : index pas prêt', post({ action: 'indexProduits' }).pret === false);
let t = Date.now(); ctx.passage15min(); console.log('   passage du déclencheur :', Date.now() - t, 'ms');
const v2 = appli._d.find(d => d.getName() === 'APPLI V2');
console.log('   fichiers APPLI V2 :', v2._f.length, '| plus gros :', v2._f.map(f => [f.getName(), f.getSize()]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => `${x[0]} ${Math.round(x[1] / 1024)} Ko`).join(', '));
// 1. lignes de 23 champs (avant novembre 2023) bien lues
const S = post({ action: 'statsMois' });
const an = y => Object.entries(S.mois).filter(([m]) => m.startsWith(y)).reduce((s, [, x]) => s + x.ca, 0);
const caOff = y => ctx.caJours().filter(x => x[0].startsWith(y)).reduce((s, x) => s + x[1], 0);
for (const y of ['2023', '2024', '2025']) { const a = an(y), b = caOff(y); ok(`CA ${y} tickets ${Math.round(a)} € ≈ CA_JOUR ${Math.round(b)} € (écart ${(Math.abs(a - b) / b * 100).toFixed(2)} %)`, Math.abs(a - b) / b < 0.01); }
const m = S.mois['202610'];
console.log('   octobre 2026 :', JSON.stringify({ tickets: m.tickets, ca: m.ca, articlesParTicket: m.articlesParTicket, panier: m.panier }));
ok('panier moyen 2026 autour de 5 €', m.panier > 3 && m.panier < 8);
// 2. heures
const H = post({ action: 'heures', du: '2026-11-20', au: '2026-11-26' });
const j = H.heures['20261121']; console.log('   samedi 21/11 par heure :', JSON.stringify(j));
const caH = Object.values(j).reduce((s, x) => s + x[0], 0), off = ctx.caJours().find(x => x[0] === '20261121');
ok(`heures : CA du 21/11 ${caH.toFixed(2)} ≈ officiel ${off[1]}`, Math.abs(caH - off[1]) < 30);
ok('heures refusées au-delà de 400 jours', post({ action: 'heures', du: '2024-01-01', au: '2026-01-01' }).ok === false);
// 3. index
const I = post({ action: 'indexProduits' });
ok(`index prêt : ${Object.keys(I.index).length} codes-barres`, I.pret && Object.keys(I.index).length > 1000);
console.log('   Coca 33 cl :', JSON.stringify(I.index['5449000000996']));
// 4. ventes jour par jour
const J = post({ action: 'ventesJours', du: '2026-09-01', au: '2026-11-26', e: ['5449000000996'] });
ok(`ventesJours 87 jours, un code : ${Object.keys(J.jours).length} jours`, J.ok && Object.keys(J.jours).length > 70 && Object.values(J.jours).every(x => Object.keys(x).length <= 1));
const Jt = post({ action: 'ventesJours', du: '2026-08-01', au: '2026-11-26' });
ok(`ventesJours tous les codes : ${Math.round(JSON.stringify(Jt).length / 1024)} Ko`, Jt.ok && JSON.stringify(Jt).length < 3e6);
ok('ventesJours refusé au-delà de 120 jours', post({ action: 'ventesJours', du: '2026-01-01', au: '2026-11-26' }).ok === false);
// 5. semaines sur 2 ans avec N-1
const W = post({ action: 'ventesSemaines', e: ['5449000000996'] });
const w = W.semaines['5449000000996'];
ok(`ventesSemaines : ${W.lundis.length} semaines, du ${W.lundis[0]} au ${W.lundis.at(-1)}`, W.ok && W.lundis.length === 104);
const tot = w.slice(-52).reduce((s, x) => s + x[0], 0), totN1 = w.slice(-52).reduce((s, x) => s + x[2], 0), totPrec = w.slice(0, 52).reduce((s, x) => s + x[0], 0);
ok(`N-1 cohérent : 52 dernières semaines N-1 ${totN1} = 52 semaines d'avant ${totPrec}`, Math.abs(totN1 - totPrec) < 0.01);
console.log('   Coca, 52 dernières semaines :', tot, '| même période un an avant :', totN1);
// 6. paires
const P = post({ action: 'statsMois', mois: ['202610'], paires: true }).mois['202610'];
ok(`paires octobre 2026 : ${P.paires.length} (500 au plus), la 1re dans ${P.paires[0][2]} tickets`, P.paires.length > 50 && P.paires.length <= 500 && P.paires[0][2] >= P.paires.at(-1)[2]);
// 7. Ramadan
const R = post({ action: 'ramadanJours' });
for (const a of ['2023', '2024', '2025', '2026']) { const r = R.ramadans[a]; const ca = r.jours.reduce((s, x) => s + x[1], 0); ok(`Ramadan ${a} : ${r.jours.length} jours (${r.du} → ${r.au}), ${Object.keys(r.produits).length} produits, CA ${Math.round(ca)} €`, r.jours.length > 70 && Object.keys(r.produits).length > 100); }
// 8. ne refait que les mois modifiés
const avant = JSON.stringify(props.VENTES_MOIS); t = Date.now(); ctx.passage15min();
ok(`deuxième passage sans travail (${Date.now() - t} ms)`, JSON.stringify(props.VENTES_MOIS) === avant);
// 9. décision du gérant gardée, refusée pour un inventoriste
post({ action: 'invOuvrir', inv: { id: '20261130-test', nom: 'Test', zones: [{ id: 'a', nom: 'A' }] }, produits: [['5449000000996', 'COCA']] });
post({ action: 'invEnvoyer', appareil: 'gerant12345', lignes: [{ id: 'dec-0000001', e: '5449000000996', q: 18, z: 'a', dec: 'garder' }] });
ok('décision gardée par le script', post({ action: 'invLire' }).appareils.gerant12345.lignes[0].dec === 'garder');
const code = post({ action: 'invCode' }).code;
const jeton = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'invEntrer', code, prenom: 'Ali' }) } }).texte).jeton;
JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'invEnvoyer', jetonInv: jeton, appareil: 'ali12345678', lignes: [{ id: 'dec-0000002', e: '5449000000996', q: 3, z: 'a', dec: 'garder' }] }) } }).texte);
ok('un inventoriste ne peut pas trancher', post({ action: 'invLire' }).appareils.ali12345678.lignes[0].dec === undefined);
ok('inventoriste : pas d\'accès aux ventes', JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'ventesJours', jetonInv: jeton, du: '2026-11-01', au: '2026-11-02' }) } }).texte).ok === false);
ok('sans clé : refus', JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'indexProduits' }) } }).texte).ok === false);
console.log('violations :', violations);
