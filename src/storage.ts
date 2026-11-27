import AsyncStorage from '@react-native-async-storage/async-storage';
import { Profile } from './types';

const KEY = 'quizzit.profile.v1';

export const defaultProfile: Profile = {
  name: 'Joueur',
  xp: 0,
  wins: 0,
  losses: 0,
  played: 0,
  bestByCategory: {},
  rp: 0,
  bestRp: 0,
  rankedWins: 0,
  rankedLosses: 0,
};

export async function loadProfile(): Promise<Profile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...defaultProfile, ...JSON.parse(raw) } : defaultProfile;
  } catch {
    return defaultProfile;
  }
}

export async function saveProfile(p: Profile): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // stockage indisponible : on ignore, le jeu continue
  }
}

/** Niveau : chaque niveau demande 100 XP de plus que le précédent. */
export function levelFromXp(xp: number) {
  let level = 1;
  let need = 100;
  let rest = xp;
  while (rest >= need) {
    rest -= need;
    level++;
    need += 100;
  }
  return { level, progress: rest / need, current: rest, need };
}
