import { loadBoard } from './polaroids';
import { CLEAR_SCORE, clearedLevel } from './levels';
import { NPC_NAMES, QUIZ_NEEDS_RARES, WRAP_PARTY_GAMES, type ZerefState, deliveredCount, topRankCount } from './zerefLore';

/**
 * The quest behind each of the 7 epic polaroids (Khoi's easy set, 2026-12-06).
 *
 * Shown ONLY on the quest log's "Epic quests" tab (Q, then Tab): nothing about these quests is drawn on the main
 * screen, and progress gives no toasts. The card itself still drops in a Memory Pack when a quest is done.
 * HubScene.checkEpics() unlocks every quest that is ready (epic 5 is the Auditorium quiz, unlocked by the quiz).
 */
export interface EpicQuest {
  /** Card id on the Memory Board (epic-1 .. epic-7) and the lore flag that unlocks it. */
  id: string;
  title: string;
  /** What to do, in one line. */
  goal: string;
  /** How far along, out of `need`. */
  have: number;
  need: number;
  /** Progress text for the quest log. */
  progress: string;
  /** Collected on the board. */
  done: boolean;
  /** The quest's condition is met (HubScene unlocks it). Epic 5 is never "ready" here: the quiz unlocks it. */
  ready: boolean;
}

/** Spots for the Campus Tour (epic 7). HubScene places a check zone at each one. */
export const TOUR_SPOTS: { id: string; name: string }[] = [
  { id: 'tree', name: 'giant Christmas tree' },
  { id: 'stage', name: 'Christmas stage' },
  { id: 'gate', name: 'main gate' },
  { id: 'stadium', name: 'stadium' },
  { id: 'library', name: 'library (A Building)' },
];

export const WARM_UP_GAMES = 3;
export const TREASURE_SPOTS = 3;

export function epicQuests(lore: ZerefState): EpicQuest[] {
  const board = loadBoard();
  const has = (id: string) => board.collected.includes(id);
  const rares = board.collected.filter((id) => id.startsWith('rare-')).length;
  const npcs = Object.keys(NPC_NAMES);
  const games = Object.keys(CLEAR_SCORE);

  const q = (id: string, title: string, goal: string, have: number, need: number, unit: string): EpicQuest => {
    const n = Math.min(have, need);
    return { id, title, goal, have: n, need, progress: `${unit} ${n}/${need}`, done: has(id), ready: n >= need };
  };

  const quiz = q('epic-5', 'Top of the Class', `Find ${QUIZ_NEEDS_RARES} hidden spots, then pass Zeref's tutor quiz on the Auditorium steps`, rares, QUIZ_NEEDS_RARES, 'hidden spots');
  quiz.ready = false;
  if (rares >= QUIZ_NEEDS_RARES) quiz.progress = 'the Auditorium steps are calling...';

  return [
    q('epic-1', 'First Delivery', 'Hand any item to the person it is meant for', deliveredCount(lore), 1, 'delivered'),
    q('epic-2', 'Say Hi to Everyone', `Talk to all ${npcs.length} people on campus`, npcs.filter((n) => lore.talkedTo.includes(n)).length, npcs.length, 'talked to'),
    q('epic-3', 'Warm-Up', `Clear level 1 in any ${WARM_UP_GAMES} games`, games.filter((g) => clearedLevel(g) >= 1).length, WARM_UP_GAMES, 'games'),
    q('epic-4', 'Treasure Hunter', `Find ${TREASURE_SPOTS} hidden spots around campus`, rares, TREASURE_SPOTS, 'spots'),
    quiz,
    q('epic-6', 'All-Nighter', `Reach the top rank in any ${WRAP_PARTY_GAMES} game`, topRankCount(), WRAP_PARTY_GAMES, 'top ranks'),
    q('epic-7', 'Campus Tour', `Visit the ${TOUR_SPOTS.map((s) => s.name).join(', ')}`, TOUR_SPOTS.filter((s) => lore.toured.includes(s.id)).length, TOUR_SPOTS.length, 'visited'),
  ];
}
