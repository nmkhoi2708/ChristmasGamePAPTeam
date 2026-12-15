import { noteRun } from '../game/levels';

export const SCENES = {
  boot: 'Boot',
  hub: 'Hub',
  hud: 'Hud',
  benchPress: 'BenchPress',
  sixSeven: 'SixSeven',
  birdPhoto: 'BirdPhoto',
  snowmanDash: 'SnowmanDash',
  giftDrop: 'GiftDrop',
  doodleNoel: 'DoodleNoel',
  auraFarm: 'AuraFarm',
  hypeNight: 'HypeNight',
  blockExam: 'BlockExam',
  postcards: 'Postcards',
  snowForecast: 'SnowForecast',
  feastFall: 'FeastFall',
  mirrorCheck: 'MirrorCheck',
  board: 'MemoryBoard',
  pack: 'PackOpen',
  quiz: 'TutorQuiz',
  finale: 'Finale',
  lastClass: 'LastClass',
  dinner: 'Dinner',
  backpack: 'Backpack',
  guide: 'Guide',
} as const;

/** Best scores live in localStorage for now; swap for a real leaderboard later. */
export function loadBest(game: string): number {
  try {
    return Number(localStorage.getItem(`best:${game}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}
export function saveBest(game: string, score: number): boolean {
  noteRun(game, score); // a run past the bar clears the level being played (game/levels.ts)
  if (score <= loadBest(game)) return false;
  try {
    localStorage.setItem(`best:${game}`, String(score));
  } catch {
    /* storage blocked: still report it as a new best for this session */
  }
  return true;
}

/** Body text: Pixelify Sans. Headings / scores: Press Start 2P (use sizes that are multiples of 8). */
export const FONT = '"Pixelify Sans", monospace';
export const TITLE_FONT = '"Press Start 2P", monospace';
