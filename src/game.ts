import { useEffect, useRef, useState } from 'react';

export const QUESTION_TIME_MS = 10_000;
export const REVEAL_MS = 1600;

/** Score façon "quiz de vitesse" : 10 à 20 pts selon la rapidité, doublé au dernier round. */
export function computePoints(correct: boolean, elapsedMs: number, isLast: boolean) {
  if (!correct) return 0;
  const remaining = Math.max(0, QUESTION_TIME_MS - elapsedMs) / QUESTION_TIME_MS;
  const pts = Math.round(10 + 10 * remaining);
  return isLast ? pts * 2 : pts;
}

/** Compte à rebours qui renvoie la progression restante (1 → 0). */
export function useCountdown(running: boolean, resetKey: unknown, onEnd: () => void) {
  const [progress, setProgress] = useState(1);
  const start = useRef(Date.now());
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    start.current = Date.now();
    setProgress(1);
  }, [resetKey]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const p = 1 - (Date.now() - start.current) / QUESTION_TIME_MS;
      if (p <= 0) {
        setProgress(0);
        clearInterval(id);
        endRef.current();
      } else {
        setProgress(p);
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, resetKey]);

  return { progress, elapsed: () => Date.now() - start.current };
}

const BOT_NAMES = ['Léa', 'Hugo', 'Inès', 'Yanis', 'Chloé', 'Malik', 'Zoé', 'Nathan', 'Sofia', 'Rayan'];

export function makeBot() {
  return {
    name: BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)],
    accuracy: 0.55 + Math.random() * 0.25,
    minThinkMs: 1500,
    maxThinkMs: 8000,
  };
}
