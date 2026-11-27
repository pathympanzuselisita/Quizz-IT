/**
 * Mode classé : points de classement (PC) et rangs de Bronze à Champion.
 * Chaque rang (sauf Champion) est découpé en 3 divisions : III → II → I.
 */

export type Tier = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  min: number; // PC minimum pour atteindre ce rang
  win: number; // PC gagnés par victoire (avant bonus)
  loss: number; // PC perdus par défaite
};

export const TIERS: Tier[] = [
  { id: 'bronze', name: 'Bronze', emoji: '🥉', color: '#CD7F32', min: 0, win: 30, loss: 10 },
  { id: 'argent', name: 'Argent', emoji: '🥈', color: '#C0C7D0', min: 300, win: 28, loss: 14 },
  { id: 'or', name: 'Or', emoji: '🥇', color: '#FFD23F', min: 700, win: 26, loss: 18 },
  { id: 'platine', name: 'Platine', emoji: '💠', color: '#5FE0D8', min: 1200, win: 25, loss: 20 },
  { id: 'diamant', name: 'Diamant', emoji: '💎', color: '#4FA3FF', min: 1800, win: 24, loss: 22 },
  { id: 'maitre', name: 'Maître', emoji: '🔮', color: '#B46CFF', min: 2500, win: 22, loss: 24 },
  { id: 'champion', name: 'Champion', emoji: '👑', color: '#FF4D6D', min: 3300, win: 20, loss: 25 },
];

const DIVS = ['III', 'II', 'I'];

export type RankInfo = {
  tier: Tier;
  tierIndex: number;
  division: string | null; // null pour Champion
  label: string; // ex. "Or II" ou "Champion"
  progress: number; // 0 → 1 vers la division / le rang suivant
  toNext: number | null; // PC restants avant la prochaine étape
};

export function rankFromRp(rp: number): RankInfo {
  let i = TIERS.length - 1;
  while (i > 0 && rp < TIERS[i].min) i--;
  const tier = TIERS[i];
  const next = TIERS[i + 1];
  if (!next) {
    return { tier, tierIndex: i, division: null, label: tier.name, progress: 1, toNext: null };
  }
  const size = (next.min - tier.min) / 3;
  const d = Math.min(2, Math.floor((rp - tier.min) / size));
  const start = tier.min + d * size;
  return {
    tier,
    tierIndex: i,
    division: DIVS[d],
    label: `${tier.name} ${DIVS[d]}`,
    progress: (rp - start) / size,
    toNext: Math.ceil(start + size - rp),
  };
}

/** Variation de PC après un match classé. */
export function rpDelta(rp: number, myScore: number, oppScore: number, perfect: boolean) {
  const { tier } = rankFromRp(rp);
  if (myScore === oppScore) return 5;
  if (myScore > oppScore) {
    const marginBonus = Math.min(5, Math.floor((myScore - oppScore) / 20));
    return tier.win + marginBonus + (perfect ? 5 : 0);
  }
  // Bouclier : une défaite ramène d'abord au plancher du rang, la suivante fait rétrograder
  if (rp > tier.min && rp - tier.loss < tier.min) return -(rp - tier.min);
  return -Math.min(tier.loss, rp); // on ne descend jamais sous 0
}

/** Niveau de l'adversaire simulé selon le rang (0 = Bronze … 6 = Champion). */
export function botForTier(tierIndex: number) {
  return {
    accuracy: Math.min(0.92, 0.5 + tierIndex * 0.07),
    minThinkMs: Math.max(900, 2200 - tierIndex * 200),
    maxThinkMs: Math.max(3500, 8000 - tierIndex * 650),
  };
}

export const RANKED_QUESTIONS = 7;
export const RANKED_CATEGORY = 'mix';
