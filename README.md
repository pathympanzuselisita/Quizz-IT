# Quizz It 🧠

Jeu de quiz mobile (Android / iOS) fait avec Expo + React Native.

## Modes de jeu
- **Duel 1 contre 1** : 7 questions contre un adversaire, 10 s par question. Plus tu réponds vite, plus tu marques (10 à 20 pts), dernière question x2.
- **Entraînement solo** : 10 questions, record par thème.
- **Mode soirée (2-8 joueurs)** : chacun répond à tour de rôle sur le même téléphone, classement après chaque question et podium final.
- **Profil** : pseudo, niveau, XP, victoires/défaites (sauvegardés sur le téléphone).

9 thèmes : Mix, Culture G, Géographie, Histoire, Sciences, Sport, Cinéma, Musique, Jeux vidéo.
Les questions sont dans `src/data/questions.ts` (format : question, bonne réponse, 3 mauvaises).

## Tester sur ton téléphone
1. `npm install`
2. `npx expo start`
3. Scanne le QR code avec l'app **Expo Go** (Play Store).

## Publier sur Google Play
1. Crée un compte développeur Google Play (25 $ une fois) : https://play.google.com/console
2. Crée un compte Expo gratuit puis : `npm install -g eas-cli` et `eas login`
3. `eas build --platform android --profile production` → produit un fichier `.aab`
4. Dans la Play Console : créer l'application « Quizz It », remplir la fiche (description, captures, icône 512×512, bannière 1024×500), la classification du contenu et la politique de confidentialité.
5. Envoyer le `.aab` (ou `eas submit --platform android`) sur le canal de test interne, puis production.
   ⚠️ Les nouveaux comptes personnels doivent faire un test fermé avec au moins 12 testeurs pendant 14 jours avant la production.

Package Android : `com.quizzit.app` (dans `app.json`, à changer si déjà pris — il ne peut plus changer après publication).
