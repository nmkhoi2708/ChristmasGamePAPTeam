import { NPC_NAMES } from './zerefLore';

/**
 * Friendship (Khoi, 2026-12-06): every NPC has a value from 0 to 100.
 *   +30 each time Zeref plays their game (or finishes Kiet's hunt),
 *   +10 for each item delivered to them,
 *   +10 for each present given to them (presents are hidden around campus).
 * Once everyone is at DINNER_NEEDS or more, the Evening Dinner side quest opens at the E Building canteen
 * (scenes/DinnerScene.ts), which unlocks legendary 2. Shown in dialogue boxes and the quest log's Side quests
 * tab only. Saved in localStorage `quest:friends`, so the Memory Board's "reset quests" wipes it.
 */

export const FRIEND_MAX = 100;
export const FRIEND_GAME = 30;
export const FRIEND_ITEM = 10;
export const FRIEND_GIFT = 10;
export const DINNER_NEEDS = 50;
/** Presents hidden around campus (one pickup each, never respawn). */
export const PRESENT_COUNT = 20;

export interface FriendState {
  points: Record<string, number>;
  /** Present spots (tiles), picked once; `found` holds the indexes already picked up. */
  spots: { x: number; y: number }[];
  found: number[];
  /** Presents in Zeref's bag. */
  held: number;
  dinnerDone: boolean;
}

const KEY = 'quest:friends';
export const FRIENDS = Object.keys(NPC_NAMES);

export function loadFriends(): FriendState {
  const base: FriendState = { points: {}, spots: [], found: [], held: 0, dinnerDone: false };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...(JSON.parse(raw) as Partial<FriendState>) };
  } catch {
    /* storage blocked or corrupt */
  }
  return base;
}

export function saveFriends(s: FriendState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
}

export const friendOf = (s: FriendState, npc: string) => s.points[npc] ?? 0;

/** Adds friendship (capped at 100) and saves. Returns the new value. */
export function addFriend(npc: string, n: number): number {
  if (!(npc in NPC_NAMES)) return 0;
  const s = loadFriends();
  s.points[npc] = Math.min(FRIEND_MAX, friendOf(s, npc) + n);
  saveFriends(s);
  return s.points[npc];
}

export const dinnerReady = (s: FriendState) => !s.dinnerDone && FRIENDS.every((n) => friendOf(s, n) >= DINNER_NEEDS);
export const friendsAtGoal = (s: FriendState) => FRIENDS.filter((n) => friendOf(s, n) >= DINNER_NEEDS).length;

/** The quest log's Evening Dinner section: lines above the friendship grid, the grid, and the last line. */
export function friendLog(s: FriendState): { head: string[]; grid: { name: string; value: number; ok: boolean }[]; foot: string } {
  const tick = (b: boolean) => (b ? '[x]' : '[ ]');
  const all = FRIENDS.length, at = friendsAtGoal(s);
  return {
    head: [
      'EVENING DINNER',
      `Get everyone to ${DINNER_NEEDS} friendship, then have dinner together at the E Building canteen.`,
      `Play their game +${FRIEND_GAME} · deliver to them +${FRIEND_ITEM} · give a present +${FRIEND_GIFT}`,
      `Presents: ${s.held} in your bag · found ${s.found.length}/${PRESENT_COUNT} around campus`,
    ],
    grid: FRIENDS.map((n) => ({ name: NPC_NAMES[n], value: friendOf(s, n), ok: friendOf(s, n) >= DINNER_NEEDS })),
    foot: `${tick(s.dinnerDone)} Dinner at the E Building: ${s.dinnerDone ? 'done (replay it any time at the E Building)' : at === all ? 'everyone is ready, go!' : `${at}/${all} friends at ${DINNER_NEEDS}`}`,
  };
}
