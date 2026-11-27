export type Question = {
  q: string;
  answers: [string, string, string, string];
  correct: number; // index de la bonne réponse
};

export type Category = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  questions: Question[];
};

export type Profile = {
  name: string;
  xp: number;
  wins: number;
  losses: number;
  played: number;
  bestByCategory: Record<string, number>;
  rp: number; // points de classement
  bestRp: number;
  rankedWins: number;
  rankedLosses: number;
  /** Étape « personnalise ton profil » déjà vue */
  setupDone?: boolean;
};

export type Screen =
  | { name: 'home' }
  | { name: 'categories'; mode: 'duel' | 'solo' }
  | { name: 'duel'; categoryId: string }
  | { name: 'solo'; categoryId: string }
  | { name: 'duelResult'; categoryId: string; me: number; bot: number; botName: string; correct: number; total: number }
  | { name: 'soloResult'; categoryId: string; score: number; correct: number; total: number }
  | { name: 'partySetup' }
  | { name: 'party'; players: string[]; categoryId: string }
  | { name: 'online'; joinCode?: string; startCreating?: boolean }
  | { name: 'friends' }
  | { name: 'ranked' }
  | { name: 'leaderboard' }
  | { name: 'rankedMatch' }
  | ({ name: 'rankedResult'; before: number; after: number; xpGained?: number } & import('./screens/RankedScreens').RankedOutcome)
  | { name: 'profile' };
