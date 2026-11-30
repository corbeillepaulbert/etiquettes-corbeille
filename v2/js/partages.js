// La liste du travail partagé entre les trois téléphones (version 12). Chaque ligne : collection du Drive → clé IndexedDB du module.
// Ce qui n'est PAS ici reste propre au téléphone : clé et adresse /exec (« drive »), PIN et mode caisse (« caisse »), personne choisie,
// caméra, factures en cours de lecture, caches de ventes. Réglages communs : semaines, seuil Top vente, rythmes, lettre A/B/C/D (30/11). La liste d'achat et les produits inconnus gardent leur propre partage
// (documents « liste-achat » et « inconnus », déjà fusionnés ligne par ligne depuis le lot 1 et le lot 5).
import { etat, lire } from './donnees.js';
import { partager } from './synchro.js';
import { chargerFacture } from './facture.js';
import { chargerEtiquettes } from './etiquettes.js';
import { chargerNoms } from './noms.js';
import { chargerConseil } from './conseil.js';
import { rechargerPersonnes } from './qui.js';
import { chargerRuptures } from './ruptures.js';
import { chargerMessages } from './messages.js';

const etiq = () => chargerEtiquettes();
partager('modifs', { cle: 'modifs', recharger: chargerFacture });                 // prix (et prix d'achat) en attente d'import
partager('entrees', { cle: 'entrees', type: 'liste', id: x => `${x.fact}|${x.e}`, recharger: chargerFacture });
partager('imports-faits', { cle: 'importsFaits', type: 'liste', id: x => `${x.type || ''}|${x.nom}`, ordre: (a, b) => String(a.date).localeCompare(String(b.date)), recharger: chargerFacture });
partager('planche', { cle: 'etiqSelection', type: 'codes', recharger: etiq });     // planche d'étiquettes en cours
partager('etiq-noms', { cle: 'etiqNoms', recharger: etiq });
partager('etiq-force', { cle: 'etiqForce', recharger: etiq });
partager('etiq-historique', { cle: 'etiqHistorique', type: 'liste', id: x => x.date, ordre: (a, b) => String(b.date).localeCompare(String(a.date)), recharger: etiq });
partager('etiq-imprime', { cle: 'etiqImprime', recharger: etiq });                // étiquettes à refaire
partager('etiq-changements', { cle: 'etiqChangements', recharger: etiq });
partager('etiq-ignores', { cle: 'etiqIgnores', recharger: etiq });
partager('noms-vus', { cle: 'nomsVus', recharger: chargerNoms });                 // noms à revoir
partager('dluo', { cle: 'dluo', recharger: chargerConseil });                     // dates limites du Conseil d'achat
partager('ruptures', { cle: 'ruptures', recharger: chargerRuptures });            // rayons vides
partager('reglages', { cle: 'reglages', type: 'champs', champs: ['semaines', 'seuilTop', 'rythmes', 'lettreABC'], recharger: async () => { etat.reglages = { ...etat.reglages, ...(await lire('reglages', {})) }; } });
partager('personnes', { cle: 'personnes', recharger: rechargerPersonnes });
partager('messages', { cle: 'messages', recharger: chargerMessages });
partager('lus', { cle: 'lus', recharger: chargerMessages });
