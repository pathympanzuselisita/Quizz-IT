# Comment tester Quizz It

> ⚠️ **Expo Go ne fonctionne plus** pour ce projet : les pubs (AdMob) et les achats intégrés
> utilisent du code natif qu'Expo Go ne contient pas. Il faut une **version compilée** de l'app,
> faite gratuitement dans le cloud par Expo (EAS). Pas besoin de Mac ni d'Android Studio.

## Ce qu'il te faut (une seule fois)
1. **Node.js** (version LTS) : https://nodejs.org → installer.
2. Un **compte Expo gratuit** : https://expo.dev/signup
3. Dézipper le projet, ouvrir un terminal dans le dossier `quizz-it`, puis :
   ```
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```
   (`init` relie le projet à ton compte Expo ; réponds « oui » aux questions.)

## Option 1 — Android (gratuit, le plus simple)
```
npx eas-cli@latest build --profile preview --platform android
```
- Accepte la création automatique de la clé de signature.
- La compilation se fait dans le cloud (≈ 15-25 min). À la fin, Expo affiche un **lien et un QR code**.
- Sur le téléphone Android : scanne le QR code → télécharge l'APK → autorise « Installer des applications inconnues » → installe → joue.
- Pour une nouvelle version : relance la même commande et réinstalle.

## Option 2 — iPhone
Apple impose un **compte développeur (99 $/an)** même pour tester sur ton propre iPhone.
```
npx eas-cli@latest device:create          # enregistre ton iPhone (suis le lien sur l'iPhone)
npx eas-cli@latest build --profile preview --platform ios
```
Ouvre le lien de fin de compilation sur l'iPhone pour installer l'app.
Alternative pour faire tester d'autres personnes : `--profile production` puis `npx eas-cli@latest submit --platform ios` → **TestFlight**.

## Le plus simple : jouer en ligne, sans rien installer
Ouvre **https://pathympanzuselisita.github.io/Quizz-IT/jeu/** sur n'importe quel téléphone ou ordinateur
(il faut que GitHub Pages soit activé : dépôt → Settings → Pages → branche `main`, dossier `/docs`).
Sur iPhone : Safari → bouton Partager → « Sur l'écran d'accueil » pour l'avoir comme une app.
Après une modification du jeu : `npm run build:pages`, puis envoyer sur GitHub.

## Sur Render (autre hébergement gratuit du jeu web)
Le fichier `render.yaml` configure tout : sur https://dashboard.render.com → **New** → **Blueprint** →
choisir le dépôt `Quizz-IT` → **Apply**. Render reconstruit le jeu tout seul à chaque envoi sur GitHub.

## Option 3 — Dans le navigateur (ordinateur ou iPhone, gratuit)
```
npx expo start --web
```
- Sur l'ordinateur : la page s'ouvre toute seule (http://localhost:8081).
- Sur un iPhone ou un téléphone Android : connecte-le **au même Wi-Fi** que l'ordinateur, puis ouvre dans Safari
  `http://<adresse-IP-du-PC>:8081` (sous Windows, l'adresse s'obtient avec la commande `ipconfig`, ligne « Adresse IPv4 »).
  Si Windows demande d'autoriser Node.js dans le pare-feu, accepte pour les réseaux privés.
- Tout le jeu marche, y compris en ligne, amis, chat et classement, **sauf** les pubs, l'achat « sans pubs » et les vibrations
  (ces fonctions n'existent que dans l'app installée).

## Ce qui marche selon la configuration

| Fonction | Sans Firebase | Avec Firebase configuré |
| --- | --- | --- |
| Solo, Duel, Mode soirée | ✅ | ✅ |
| Mode classé | ✅ contre adversaire simulé, points gardés sur le téléphone | ✅ vrais adversaires + points sur le serveur |
| En ligne, Amis, Invitations, Chat, Classement mondial, Photo/Bio | ❌ (message « non configuré ») | ✅ |
| Pubs de test AdMob | ✅ (téléphone uniquement) | ✅ |
| Achat « Supprimer les pubs » | ❌ tant que le produit n'existe pas dans les stores | idem |
| Sons et musique | ✅ | ✅ |

**Activer le mode en ligne** : suivre la section « Activer le mode en ligne (Firebase, gratuit) » du README
(créer le projet, activer Anonyme + Email, coller `database.rules.json`, remplir `src/online/firebaseConfig.ts`),
puis recompiler (Option 1 ou 2).

## Tester à plusieurs
- **Mode soirée** : un seul téléphone suffit.
- **En ligne / amis / chat** : il faut Firebase et au moins deux téléphones (ou un téléphone + le navigateur de l'option 3).
- **Achat** : il faut créer le produit `quizzit_remove_ads` dans la Play Console / App Store Connect et utiliser un compte testeur (voir README).

## En cas de souci
- Compilation qui échoue : le lien du build sur expo.dev affiche le journal d'erreurs ; envoie-le-moi.
- Pubs qui n'apparaissent pas : normal les premières minutes, et elles ne s'affichent qu'à partir de la 2e partie terminée.
