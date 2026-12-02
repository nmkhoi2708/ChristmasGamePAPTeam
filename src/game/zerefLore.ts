import { POLAROIDS } from './polaroids';

/**
 * "Zeref's Last Lap": the story layer over the campus (design doc: https://claude.ai/artifact/7jdG2Aejv9U7RE8A9ZudDb).
 *
 * You play as Zeref on his last Christmas Eve at VinUni. Every NPC asks him for one more tutor session (their
 * minigame). Reaching a game's MEDIUM rank (the same score that unlocks its polaroid) hands Zeref a token, and the
 * NPC asks him to drop it off with someone else. Without knowing it, Zeref is carrying the pieces of the team's
 * thank-you guidebook around campus. 12 deliveries in 4 crews of 3; finishing a crew unlocks an epic polaroid.
 * When every crew is done and Chi Anh has wrapped the guidebook, Long calls Zeref onto the Christmas stage.
 *
 * Nothing here is strict: every game can be played at any time, deliveries can happen in any order, and the
 * story just reacts to whatever the player has done. Saved in localStorage `quest:zeref` (so the Memory Board's
 * "reset quests" wipes it), while the cards it unlocks are lore flags on the board.
 */

export type Crew = 'research' | 'pages' | 'stage' | 'messages';

export interface TokenDef {
  id: string;
  name: string;
  /** Who hands it to Zeref (after their game reaches the medium rank). */
  from: string;
  /** The `best:<game>` key that earns it. */
  game: string;
  /** Who it has to be delivered to; null = kept for the finale (Chi Anh's guidebook). */
  to: string | null;
  crew: Crew | null;
}

export const TOKENS: TokenDef[] = [
  { id: 'notebook', name: "Zeref's Notebook", from: 'kiet', game: 'kiet-hunt', to: 'khoi', crew: 'research' },
  { id: 'banhchung', name: 'Banh Chung Box', from: 'khoi', game: 'feast-fall', to: 'quan', crew: 'research' },
  { id: 'report', name: 'Field Report', from: 'quan', game: 'snow-forecast', to: 'chinh', crew: 'research' },
  { id: 'robin', name: 'Santa Robin Print', from: 'chinh', game: 'bird-photo', to: 'nam', crew: 'pages' },
  { id: 'shades', name: 'Aura Shades', from: 'nam', game: 'aura-farm', to: 'long', crew: 'pages' },
  { id: 'setlist', name: 'Setlist', from: 'long', game: 'hype-night', to: 'huy', crew: 'pages' },
  { id: 'stickers', name: '67 Sticker Pack', from: 'huy', game: 'six-seven', to: 'duyd', crew: 'stage' },
  { id: 'sketch', name: 'Banner Sketch', from: 'duyd', game: 'doodle-noel', to: 'bach', crew: 'stage' },
  { id: 'blueprint', name: 'Stage Blueprint', from: 'bach', game: 'block-exam', to: 'jimmy', crew: 'stage' },
  { id: 'kitkat', name: 'Matcha KitKat', from: 'jimmy', game: 'bench-press', to: 'duy', crew: 'messages' },
  { id: 'courier', name: 'Sealed Courier Bag', from: 'duy', game: 'snowman-dash', to: 'chau', crew: 'messages' },
  { id: 'postcard', name: 'Team Postcard', from: 'chau', game: 'postcards', to: 'chianh', crew: 'messages' },
  { id: 'guidebook', name: 'Wrapped Guidebook', from: 'chianh', game: 'gift-drop', to: null, crew: null },
];

export const CREWS: { id: Crew; name: string; epic: string }[] = [
  { id: 'research', name: 'Research crew', epic: 'epic-1' },
  { id: 'pages', name: 'Pages crew', epic: 'epic-2' },
  { id: 'stage', name: 'Stage crew', epic: 'epic-3' },
  { id: 'messages', name: 'Messages crew', epic: 'epic-4' },
];

export const NPC_NAMES: Record<string, string> = {
  jimmy: 'Jimmy', huy: 'Huy', chinh: 'Chinh', duy: 'Duy', chianh: 'Chi Anh', duyd: 'Duy (D)', nam: 'Nam',
  long: 'Long', kiet: 'Kiet', bach: 'Bach', chau: 'Chau', quan: 'Quan', khoi: 'Khoi',
};

/** Top rank (the fourth of four) per game, for the "Wrap Party" epic. Snowman Dash's top grade is A. */
export const TOP_SCORES: Record<string, number> = {
  'bench-press': 1700, 'six-seven': 67, 'bird-photo': 3000, 'snowman-dash': 4500, 'gift-drop': 9, 'doodle-noel': 8000,
  'aura-farm': 22000, 'hype-night': 58000, 'block-exam': 4500, postcards: 4800, 'snow-forecast': 2300, 'feast-fall': 2100,
};
export const WRAP_PARTY_GAMES = 5;
/** Hidden spots (rare cards) needed before Zeref's last tutor session opens on the B steps. */
export const QUIZ_NEEDS_RARES = 5;

// ---- saved state ----------------------------------------------------------------------

export interface ZerefState {
  /** Opening card shown (first visit). */
  introSeen: boolean;
  /** Talked to Chau at the gate (Move-In Day) / to Khoi at P (the to-do list). */
  metChau: boolean;
  metKhoi: boolean;
  /** Token ids already announced with a toast (so each new token is announced once). */
  announced: string[];
  /** Token ids delivered to their NPC. */
  delivered: string[];
  /** Kiet agreed to come to the show (epic 7). */
  kietComing: boolean;
  /** The finale has played at least once. */
  finaleSeen: boolean;
}

const KEY = 'quest:zeref';

export function loadZeref(): ZerefState {
  const base: ZerefState = { introSeen: false, metChau: false, metKhoi: false, announced: [], delivered: [], kietComing: false, finaleSeen: false };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...(JSON.parse(raw) as Partial<ZerefState>) };
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return base;
}

export function saveZeref(s: ZerefState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: lasts for this session */
  }
}

// ---- derived --------------------------------------------------------------------------

function best(game: string): number {
  try {
    return Number(localStorage.getItem(`best:${game}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** The medium-rank score for a game: the `min` on its common polaroid. */
export function mediumScore(game: string): number {
  const p = POLAROIDS.find((c) => c.unlock.type === 'best' && c.unlock.game === game);
  return p && p.unlock.type === 'best' ? p.unlock.min ?? 1 : 1;
}

export const tokenDef = (id: string) => TOKENS.find((t) => t.id === id)!;
export const isEarned = (t: TokenDef) => best(t.game) >= mediumScore(t.game);
/** Tokens Zeref is carrying: earned and not delivered yet (the guidebook stays until the finale). */
export const bag = (s: ZerefState) => TOKENS.filter((t) => isEarned(t) && !s.delivered.includes(t.id));
/** What Zeref is carrying for this NPC, if anything. */
export const tokenFor = (s: ZerefState, npc: string) => bag(s).find((t) => t.to === npc);
export const crewTokens = (c: Crew) => TOKENS.filter((t) => t.crew === c);
export const crewDone = (s: ZerefState, c: Crew) => crewTokens(c).every((t) => s.delivered.includes(t.id));
export const allCrewsDone = (s: ZerefState) => CREWS.every((c) => crewDone(s, c.id));
export const deliveredCount = (s: ZerefState) => s.delivered.length;
export const DELIVERIES = TOKENS.filter((t) => t.to).length;
export const finaleReady = (s: ZerefState) => allCrewsDone(s) && isEarned(tokenDef('guidebook'));
export const topRankCount = () => Object.entries(TOP_SCORES).filter(([g, min]) => best(g) >= min).length;
