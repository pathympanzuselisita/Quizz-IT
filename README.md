# Quizz It 🧠

Jeu de quiz mobile (Android / iOS) fait avec Expo + React Native.

## Comptes et classement mondial
- Au premier lancement, le joueur choisit un **pseudo unique** : un compte invité est créé automatiquement (aucun formulaire).
- Dans **Profil**, il peut **sécuriser son compte** avec un email + mot de passe pour le retrouver sur un autre téléphone (« J'ai déjà un compte »), changer de pseudo, se déconnecter ou **supprimer son compte** (obligatoire pour l'App Store).
- Les points de classement (PC) sont stockés sur le serveur. **🌍 Classement mondial** : top 100 + ta position mondiale.
- Anti-triche (règles `database.rules.json`) : un joueur ne peut modifier que son propre profil, chaque match change les PC de -25 à +45 au maximum, une victoire ne peut être enregistrée que toutes les 25 s, et le record ne peut pas être gonflé.
  Limite : les matchs se jouent sur le téléphone, donc un tricheur très motivé pourrait encore monter lentement. Pour une vérification totale côté serveur, il faudra des Cloud Functions (forfait Firebase Blaze).
- Le niveau/XP et les stats hors classé restent propres à chaque téléphone.
- **Nettoyage des parties abandonnées** : si l'hôte se déconnecte sans quitter, Firebase ferme le salon et l'inscrit dans `abandoned`. Les joueurs suppriment ensuite ces salons fermés (à l'ouverture de l'app et à chaque création de partie), sans serveur. Les règles n'autorisent la suppression que des salons fermés, et la liste ne révèle jamais le code d'une partie en cours.

## Modes de jeu
- **🏅 Classé** : duel de 7 questions (thèmes mélangés) contre un vrai joueur trouvé en ligne, ou un adversaire simulé de ton niveau si personne n'est disponible sous 12 s. Gagne des points de classement (PC) pour monter : Bronze → Argent → Or → Platine → Diamant → Maître → Champion (3 divisions III/II/I par rang). Abandon = défaite. Réglages dans `src/ranked.ts`.
- **🌐 En ligne** : un joueur crée une partie et reçoit un code à 6 chiffres ; ses amis le saisissent sur leur propre téléphone (iPhone ou Android, n'importe où). Questions en direct, classement après chaque question, podium final.
- **Duel 1 contre 1** : 7 questions contre un adversaire, 10 s par question. Plus tu réponds vite, plus tu marques (10 à 20 pts), dernière question x2.
- **Entraînement solo** : 10 questions, record par thème.
- **Mode soirée (2-8 joueurs)** : chacun répond à tour de rôle sur le même téléphone, classement après chaque question et podium final.
- **Profil** : pseudo, niveau, XP, victoires/défaites (sauvegardés sur le téléphone).

9 thèmes (Mix + 8 thèmes de 50 questions, 400 au total).
Les questions sont dans `src/data/questions.ts`, `src/data/questionsExtra.ts` et `src/data/questionsExtra2.ts` (format : question, bonne réponse, 3 mauvaises).

## Tester sur ton téléphone
1. `npm install`
2. `npx expo start`
3. Scanne le QR code avec l'app **Expo Go** (Play Store).

## Activer le mode en ligne (Firebase, gratuit)
1. Va sur https://console.firebase.google.com → **Ajouter un projet** (« quizz-it »).
2. **Build → Authentication → Commencer** : active **Anonyme** et **Adresse e-mail/Mot de passe**.
3. **Build → Realtime Database → Créer une base** (région Europe), en mode verrouillé.
4. Onglet **Règles** : colle le contenu de `database.rules.json` → Publier.
5. **Paramètres du projet → Vos applications → icône Web `</>`** → copie la config dans `src/online/firebaseConfig.ts`.

Tester en local sans compte Firebase (émulateur) :
```
npx firebase-tools emulators:start --only database,auth --project demo-quizzit
EXPO_PUBLIC_FIREBASE_EMULATOR=<ip-de-ton-pc> npx expo start
```

## Publier sur Google Play
1. Crée un compte développeur Google Play (25 $ une fois) : https://play.google.com/console
2. Crée un compte Expo gratuit puis : `npm install -g eas-cli` et `eas login`
3. `eas build --platform android --profile production` → produit un fichier `.aab`
4. Dans la Play Console : créer l'application « Quizz It », remplir la fiche (description, captures, icône 512×512, bannière 1024×500), la classification du contenu et la politique de confidentialité.
5. Envoyer le `.aab` (ou `eas submit --platform android`) sur le canal de test interne, puis production.
   ⚠️ Les nouveaux comptes personnels doivent faire un test fermé avec au moins 12 testeurs pendant 14 jours avant la production.

Package Android : `com.quizzit.app` (dans `app.json`, à changer si déjà pris — il ne peut plus changer après publication).

## Publier sur l'App Store (iPhone)
Pas besoin de Mac : EAS compile l'app iOS dans le cloud.
1. Inscris-toi au **Apple Developer Program** (99 $/an) : https://developer.apple.com/programs/
2. `eas build --platform ios --profile production` — EAS te connecte à ton compte Apple et crée les certificats automatiquement.
3. `eas submit --platform ios` → l'app arrive dans **App Store Connect** et sur **TestFlight** (test sur ton iPhone).
4. Dans App Store Connect : fiche de l'app (description, captures 6,7" et 6,5", icône), politique de confidentialité, classification d'âge, puis **Soumettre pour vérification** (en général 1 à 3 jours).

Identifiant iOS : `com.quizzit.app` (dans `app.json`). L'app est réglée pour iPhone uniquement (`supportsTablet: false`), ce qui évite de devoir fournir des captures iPad.

Astuce : `eas build --platform all` compile Android et iOS en une seule commande.

## Politique de confidentialité (GitHub Pages)
La page est dans `docs/confidentialite.html` (accueil : `docs/index.html`).
1. Remplace les passages entre crochets `[...]` (éditeur, email, adresse, région Firebase).
2. Pousse le projet sur GitHub, puis **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/docs` → Save**.
3. Après 1 à 2 minutes, les adresses sont :
   - Politique : `https://<ton-compte>.github.io/<nom-du-depot>/confidentialite.html`
   - Suppression du compte (demandée par Google Play) : `https://<ton-compte>.github.io/<nom-du-depot>/confidentialite.html#suppression`

GitHub Pages gratuit nécessite un dépôt **public** (ou un abonnement GitHub Pro pour un dépôt privé).

## Icône, écran de démarrage et visuels des stores
- Icône et écran de démarrage : `assets/` (configurés dans `app.json`, plugin `expo-splash-screen`). L'écran de démarrage reste affiché jusqu'au chargement du profil (3 s maximum).
- Visuels Google Play : `store/play-icon-512.png`, `store/play-feature-1024x500.png`.
- Planche de présentation : `store/planche-icone.png` ; tous les fichiers de l'icône : `store/quizz-it-icone.zip`.
- Présentation PowerPoint du projet : `store/Quizz-It-presentation.pptx`.

## Taille adaptée à l'écran
Le jeu se joue en portrait. Toutes les tailles (textes, marges, boutons) sont définies pour un écran de 390 × 844 points et adaptées automatiquement à chaque téléphone via `scaledStyles` et `sz` (`src/theme.ts`), entre ×0,8 et ×1,3.

## Publicités (Google AdMob)
- Intégrées avec `react-native-google-mobile-ads` : consentement RGPD (formulaire Google) au premier lancement, fenêtre de suivi Apple sur iPhone, puis :
  - une pub plein écran entre deux parties, au plus toutes les 2 parties et 90 s d'écart (jamais pendant une question) ;
  - une vidéo facultative « +XP » sur les écrans de résultat (double l'XP de la partie) ;
  - « Gérer mes choix publicitaires » dans le profil quand la loi l'exige.
- **Actuellement en mode TEST** (identifiants de test officiels de Google). Pour passer en vrai : remplace les identifiants d'app dans `app.json` et ceux des emplacements dans `src/ads/adConfig.ts`, puis `USE_TEST_ADS = false`.
- Les pubs n'existent pas dans Expo Go ni sur le web : il faut une version compilée (`eas build --profile development`).

## Achat « Supprimer les pubs »
- Achat unique (non consommable) via `expo-iap`, identifiant `quizzit_remove_ads` (`src/purchases/purchasesConfig.ts`).
- Crée ce produit avec **exactement** cet identifiant dans la Play Console (Monétiser → Produits intégrés) et dans App Store Connect (Achats intégrés → Non consommable), et fixes-y le prix : l'app affiche celui de la boutique.
- Une fois acheté : plus aucune pub ni demande de consentement, et le bonus d'XP est offert sans vidéo. L'achat est mémorisé sur le téléphone, restauré automatiquement à la réinstallation, et via « Restaurer mes achats » dans le profil (exigé par Apple).
- Le bouton n'apparaît que sur une version compilée de l'app, une fois le produit créé dans la boutique.
- Logique testée avec une fausse boutique : `npm run test:achats`.

## Profil, amis, parties privées et chat
- **Profil** : après le pseudo, le joueur peut ajouter une **photo** (recadrée et réduite à 160 px, ~5 Ko) et une **bio** de 80 caractères. Modifiables dans Profil.
- **Amis** : ajout par pseudo, demandes à accepter, statut en ligne. Bouton « 👥 Amis » sur l'accueil avec une pastille quand une demande ou une invitation arrive.
- **Parties privées** : dans la salle d'attente, « Inviter des amis » envoie une invitation ; l'ami voit un bandeau « Rejoindre » où qu'il soit dans l'app (sauf en pleine partie). Invitations valables 10 min.
- **Chat écrit** dans les parties en ligne (salle d'attente, questions via le bouton 💬, podium), avec messages rapides. Pas de chat en mode classé.
- **Modération** (exigée par Apple et Google) : filtre de mots et de liens (`src/online/moderation.ts`) sur le pseudo, la bio et le chat ; fiche joueur avec **Bloquer** et **Signaler**. Les signalements arrivent dans `reports` (console Firebase) : il faut les consulter et agir (supprimer un contenu ou un compte).
- Règles de sécurité testées : `npm run test:regles` (34 cas, avec l'émulateur Firebase).

## Sons et musique
- 11 effets sonores (toucher, bonne/mauvaise réponse, tic-tac des 3 dernières secondes, temps écoulé, arrivée de la question, face-à-face, victoire, défaite, promotion, message) et 2 musiques en boucle (menus : calme, partie : rythmée).
- **Tous composés par programme** (`tools/generate_sounds.py`, numpy + ffmpeg) : 100 % originaux, libres de droits. Pour les modifier : éditer le script puis `python3 tools/generate_sounds.py`.
- Les musiques sont en WAV (boucle sans coupure), les effets en MP3 (2,5 Mo au total).
- Gestion : `src/audio/sound.ts` (expo-audio). Respecte le bouton silencieux de l'iPhone, laisse la musique du joueur continuer, se coupe en arrière-plan. Réglages « Effets sonores » / « Musique » dans le profil, et bouton 🔊 sur l'accueil.
- Écoute rapide de tous les sons : `store/ecoute-sons-quizz-it.mp3`.
