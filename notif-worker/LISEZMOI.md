# Relais de notifications « pilot-notif »

Petit programme Cloudflare (gratuit) qui fait sonner les téléphones quand un message arrive dans PILOT. Pourquoi il existe, ce qu'il voit et ce qu'il ne garde pas : section « Notifications » de `CLAUDE.md`. Aucun secret ni aucune adresse dans ce dossier (dépôt public).

## Réglage par le gérant (une fois)

1. Choisis une longue phrase secrète : 24 caractères au moins. Ne l'envoie à personne.
2. Cloudflare › Workers & Pages › pilot-notif › Paramètres › Variables et secrets › Ajouter › type **Secret**, nom `NOTIF_CLE`, colle la phrase, puis **Déployer**.
3. Script du Drive › Paramètres du projet › Propriétés du script : `NOTIF_CLE` (la même phrase) et `NOTIF_URL` (l'adresse du relais, affichée sur la page de pilot-notif, qui finit par `workers.dev`).
4. Dans PILOT : Réglages › Notifications. L'appli dit ce qui manque.

## Vérifier

- `<adresse>/cle-publique` dans un navigateur : affiche `{"cle":"B…"}`.
- `node outils/tests/test-notif-worker.mjs` : chiffrement et refus, sans réseau.

## Remettre le programme à jour

Coller `worker.js` dans Cloudflare › pilot-notif › Modifier le code › Déployer. Les secrets restent. Par l'API : envoyer `keep_bindings: ["secret_text"]`, sinon les secrets sont effacés.

## Tout couper

Supprimer la propriété `NOTIF_URL` du script (arrêt immédiat), ou supprimer pilot-notif chez Cloudflare. Les messages continuent de marcher, sans sonnerie.

## Clés VAPID

`VAPID_PUBLIQUE` et `VAPID_PRIVEE` ont été créées directement dans les secrets du relais ; personne n'en a de copie. Si elles sont perdues, en créer deux nouvelles (paire P-256, base64url) : chaque téléphone se réabonne tout seul quand on y rouvre Réglages dans PILOT.
