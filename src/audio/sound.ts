/**
 * Sons et musique de Quizz It (générés par tools/generate_sounds.py, 100 % originaux).
 * - play('correct') joue un effet ;
 * - setMusic('menu' | 'game' | null) change de musique avec un fondu ;
 * - les réglages Sons / Musique sont mémorisés sur le téléphone.
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const SFX = {
  tap: require('../../assets/sounds/tap.mp3'),
  correct: require('../../assets/sounds/correct.mp3'),
  wrong: require('../../assets/sounds/wrong.mp3'),
  tick: require('../../assets/sounds/tick.mp3'),
  timeout: require('../../assets/sounds/timeout.mp3'),
  whoosh: require('../../assets/sounds/whoosh.mp3'),
  victory: require('../../assets/sounds/victory.mp3'),
  defeat: require('../../assets/sounds/defeat.mp3'),
  promotion: require('../../assets/sounds/promotion.mp3'),
  message: require('../../assets/sounds/message.mp3'),
  versus: require('../../assets/sounds/versus.mp3'),
};
export type SoundName = keyof typeof SFX;

/** Volume de chaque effet (équilibrage à l'oreille : les sons graves paraissent plus forts). */
const SFX_VOLUME: Record<SoundName, number> = {
  tap: 0.35,
  correct: 0.8,
  wrong: 0.55,
  tick: 0.45,
  timeout: 0.55,
  whoosh: 0.3,
  victory: 0.75,
  defeat: 0.6,
  promotion: 0.8,
  message: 0.5,
  versus: 0.7,
};

const MUSIC = {
  menu: require('../../assets/sounds/music_menu.wav'),
  game: require('../../assets/sounds/music_game.wav'),
};
export type MusicName = keyof typeof MUSIC;
const MUSIC_VOLUME = 0.32;

const SETTINGS_KEY = 'quizzit.audio.v1';
type Settings = { sound: boolean; music: boolean };
let settings: Settings = { sound: true, music: true };
const listeners = new Set<() => void>();

const players = new Map<SoundName, AudioPlayer>();
const musicPlayers = new Map<MusicName, AudioPlayer>();
let currentMusic: MusicName | null = null;
let wantedMusic: MusicName | null = null;
let started = false;
let inBackground = false;

function safe(fn: () => void) {
  try {
    fn();
  } catch {
    // l'audio ne doit jamais faire planter le jeu
  }
}

/** À appeler une fois au lancement : charge les réglages et prépare les sons. */
export async function initAudio() {
  if (started) return;
  started = true;
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (raw) settings = { ...settings, ...JSON.parse(raw) };
  } catch {}
  // Respecte le bouton silencieux de l'iPhone, et laisse la musique du joueur continuer s'il en écoute
  await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  for (const [name, src] of Object.entries(SFX) as [SoundName, number][]) {
    safe(() => {
      const p = createAudioPlayer(src);
      p.volume = SFX_VOLUME[name];
      players.set(name, p);
    });
  }
  // Coupe la musique quand l'app passe en arrière-plan
  AppState.addEventListener('change', (st) => {
    inBackground = st !== 'active';
    if (inBackground) musicPlayers.forEach((p) => safe(() => p.pause()));
    else applyMusic();
  });
  notify();
  applyMusic();
}

export function play(name: SoundName) {
  if (!settings.sound) return;
  const p = players.get(name);
  if (!p) return;
  safe(() => {
    p.seekTo(0);
    p.play();
  });
}

/* ---------- Musique ---------- */

function getMusicPlayer(name: MusicName) {
  let p = musicPlayers.get(name);
  if (!p) {
    p = createAudioPlayer(MUSIC[name]);
    p.loop = true;
    p.volume = 0;
    musicPlayers.set(name, p);
  }
  return p;
}

function fade(p: AudioPlayer, to: number, ms: number, done?: () => void) {
  const from = p.volume;
  const steps = 12;
  let i = 0;
  const id = setInterval(() => {
    i++;
    safe(() => {
      p.volume = from + ((to - from) * i) / steps;
    });
    if (i >= steps) {
      clearInterval(id);
      done?.();
    }
  }, ms / steps);
}

function applyMusic() {
  if (!started || inBackground) return;
  const target = settings.music ? wantedMusic : null;
  if (target === currentMusic) {
    if (target) safe(() => getMusicPlayer(target).play());
    return;
  }
  const old = currentMusic ? musicPlayers.get(currentMusic) : null;
  if (old) fade(old, 0, 500, () => safe(() => old.pause()));
  currentMusic = target;
  if (target) {
    const p = getMusicPlayer(target);
    safe(() => {
      p.seekTo(0);
      p.play();
    });
    fade(p, MUSIC_VOLUME, 700);
  }
}

/** Musique d'ambiance voulue pour l'écran courant (null = silence). */
export function setMusic(name: MusicName | null) {
  wantedMusic = name;
  applyMusic();
}

/* ---------- Réglages ---------- */

function notify() {
  listeners.forEach((l) => l());
}

export function setAudioSettings(next: Partial<Settings>) {
  settings = { ...settings, ...next };
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)).catch(() => {});
  applyMusic();
  notify();
}

export function useAudioSettings(): Settings {
  const [s, setS] = useState(settings);
  useEffect(() => {
    const l = () => setS({ ...settings });
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return s;
}
