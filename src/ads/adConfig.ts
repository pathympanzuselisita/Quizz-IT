/**
 * ⚙️ Réglages des publicités (AdMob).
 *
 * Tant que USE_TEST_ADS vaut true, l'app affiche uniquement les pubs de TEST de Google :
 * aucun revenu, mais aucun risque pour ton compte AdMob. Ne clique jamais sur tes vraies pubs.
 *
 * Pour passer en production :
 *  1. Crée l'app Android et l'app iOS dans AdMob (admob.google.com).
 *  2. Remplace les identifiants d'app dans app.json (plugin "react-native-google-mobile-ads").
 *  3. Remplace les identifiants d'emplacements ci-dessous, puis mets USE_TEST_ADS à false.
 */
export const USE_TEST_ADS = true;

export const REAL_AD_UNITS = {
  android: {
    interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    banner: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
  },
  ios: {
    interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    banner: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
  },
};

/** Une pub plein écran au plus toutes les N parties terminées… */
export const INTERSTITIAL_EVERY_N_GAMES = 3;
/** …et jamais deux pubs plein écran à moins de 90 secondes d'écart. */
export const MIN_SECONDS_BETWEEN_FULLSCREEN_ADS = 90;
