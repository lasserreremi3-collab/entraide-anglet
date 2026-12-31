# Appli des bénévoles

Site statique (dossier `public/`), publié par GitHub Actions sur Firebase Hosting : https://entraide-anglet.web.app. L'ancienne adresse GitHub Pages y renvoie (dossier `ancien/`). Comptes, données et notifications : Firebase, offre gratuite Spark. Relances, notifications et tickets par mail : tâche GitHub Actions `envois.yml`, toutes les 10 minutes environ entre 8 h et 21 h.

## Mise en service
1. Firebase : nouveau projet, offre Spark. Activer Authentication (Google, et E-mail/Mot de passe) et Firestore (région `eur3` ou `europe-west1`, mode production). Ajouter une application Web.
2. Authentication > Paramètres > Domaines autorisés : ajouter `lasserreremi3-collab.github.io`.
3. Cloud Messaging > Certificats Web Push : générer la paire de clés.
4. Comptes de service : générer une clé privée (fichier JSON). Ne jamais la mettre dans le dépôt.
5. GitHub > Settings > Secrets and variables > Actions
   - La configuration Web et la clé publique Web Push sont dans `outils/firebase.json` (publiques par nature). Les variables `FIREBASE_CONFIG` et `CLE_VAPID` les remplacent si elles existent.
   - Secrets : `COMPTE_SERVICE` (contenu du fichier JSON), `PROPRIETAIRE` (adresse e-mail du Support Informatique).
   - Facultatif, pour les tickets par mail : secrets `MAIL_ADRESSE` (adresse de l'association), `MAIL_CODE` (son mot de passe d'envoi) et `MAIL_SERVEUR` (serveur SMTP, par exemple `smtp.exemple.fr` ou `smtp.exemple.fr:587`). Sans `MAIL_SERVEUR`, l'envoi passe par Gmail, qui demande un mot de passe d'application. Le bouton apparaît en caisse au passage suivant de la tâche. La boîte peut garder une copie des messages envoyés : les supprimer régulièrement.
6. GitHub > Settings > Pages > Source : GitHub Actions. Puis Actions > Publier l'appli > Run workflow.
7. Ouvrir l'appli avec l'adresse du Support Informatique, choisir « Installer les données de départ » et donner le fichier `depart.json`.
8. Quand la présidence s'est inscrite, lui donner le rôle Présidence dans Accès et rôles.

## Règles
- Le dépôt est public : aucun nom, adresse, téléphone ni clé secrète dans le code. `depart.json` et `demo/` sont ignorés par git.
- Les droits sont vérifiés par `firestore.rules`, publiées automatiquement.
- Barème kilométrique : `VEH` dans `public/logique.js`, à vérifier chaque année.

- Reçu fiscal : formulaire officiel 11580*05, `public/modeles/cerfa-11580.pdf`. Vérifier chaque année sur impots.gouv.fr qu'il est toujours en vigueur.

## Essais
`node --test tests/logique.test.mjs`
