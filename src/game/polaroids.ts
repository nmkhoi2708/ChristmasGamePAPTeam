/**
 * The Memory Board beside the giant Christmas tree: a cork board of polaroids the player collects.
 * Collected cards show face up; the rest show their back with a "?".
 *
 * EDIT THE LIST BELOW to add the team's real memories. Every card is one entry:
 *   id       unique, never change it once players have collected the card (progress is saved by id)
 *   title    big handwritten line under the photo
 *   caption  the story shown when the card is opened
 *   image    a photo in public/, e.g. 'assets/polaroids/bench-press.jpg' (any size, it is cropped to fit).
 *            Leave it '' to use the placeholder art (the NPC's face on snow).
 *   npc      whose face goes on the placeholder art (optional, only used while image is '')
 * Minigame cards (common) unlock when BOTH levels of that game are cleared (game/levels.ts: level 1 gives the
 * character's item for Zeref to deliver, level 2 is the harder version). The score that clears a level is CLEAR_SCORE there.
 *   rarity   common | rare | epic | legendary: sets the colour of the card back (see RARITIES)
 *   unlock   how the card is earned, see Unlock
 *   hint     what a locked card says (optional: game cards get "Play Jimmy's Bench Press" automatically)
 * The board lays itself out for any number of cards (pages of 14), so just keep adding entries.
 *
 * Rarity plan (Khoi, 2026-12-02):
 *   common     blue    basic cards from finishing minigames
 *   rare       green   interacting with hidden features on the map (8)
 *   epic       purple  side quests (6), listed only in the quest log's Epic quests tab (game/epicQuests.ts)
 *   legendary  yellow  earned by collecting a certain combo of other cards
 * Rare and epic cards are earned through the story layer (game/zerefLore.ts, HubScene secrets).
 */

import { clearedLevel } from './levels';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** Display name and card-back colours per rarity (the board and the card backs read these). */
export const RARITIES: Record<Rarity, { label: string; back: string; stripe: string; trim: string }> = {
  common: { label: 'Common', back: '#1e4a9a', stripe: '#2f6fd6', trim: '#cfe3ff' },
  rare: { label: 'Rare', back: '#1d6b3c', stripe: '#2f9e57', trim: '#d6ffe2' },
  epic: { label: 'Epic', back: '#4b2a86', stripe: '#7a45c9', trim: '#ecdcff' },
  legendary: { label: 'Legendary', back: '#c98a12', stripe: '#f2c14e', trim: '#fff6c9' },
};
export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

export type Unlock =
  /** A best score for a game (the `best:<game>` key) of at least `min` (default 1 = finished a run). */
  | { type: 'best'; game: string; min?: number }
  /** Both levels of a game cleared (game/levels.ts): the minigame cards. */
  | { type: 'level'; game: string }
  /** A named lore flag, set from code with setLoreFlag(). For later: tokens given to NPCs, easter eggs. */
  | { type: 'flag'; flag: string }
  /** Owning every one of these card ids (legendary combos), plus a lore flag if `flag` is set. */
  | { type: 'cards'; ids: string[]; flag?: string }
  /** Collected from the start. */
  | { type: 'free' };

export interface Polaroid {
  id: string;
  title: string;
  caption: string;
  image: string;
  npc?: string;
  rarity: Rarity;
  unlock: Unlock;
  hint?: string;
}

export const POLAROIDS: Polaroid[] = [
  { id: 'bench-press', title: 'Gym Day', caption: 'Placeholder memory for Jimmy. Write the real story here.', image: '', rarity: 'common', npc: 'jimmy', unlock: { type: 'level', game: 'bench-press' } },
  { id: 'six-seven', title: 'Six Seven', caption: 'Placeholder memory for Huy. Write the real story here.', image: '', rarity: 'common', npc: 'huy', unlock: { type: 'level', game: 'six-seven' } },
  { id: 'bird-photo', title: 'Say Cheese', caption: 'Placeholder memory for Chinh. Write the real story here.', image: '', rarity: 'common', npc: 'chinh', unlock: { type: 'level', game: 'bird-photo' } },
  { id: 'snowman-dash', title: 'Track Day', caption: 'Placeholder memory for Duy. Write the real story here.', image: '', rarity: 'common', npc: 'duy', unlock: { type: 'level', game: 'snowman-dash' } },
  { id: 'gift-drop', title: 'Gift Wrapped', caption: 'Placeholder memory for Chi Anh. Write the real story here.', image: '', rarity: 'common', npc: 'chianh', unlock: { type: 'level', game: 'gift-drop' } },
  { id: 'doodle-noel', title: 'Doodles', caption: 'Placeholder memory for Duy (D). Write the real story here.', image: '', rarity: 'common', npc: 'duyd', unlock: { type: 'level', game: 'doodle-noel' } },
  { id: 'aura-farm', title: 'Main Character', caption: 'Placeholder memory for Nam. Write the real story here.', image: '', rarity: 'common', npc: 'nam', unlock: { type: 'level', game: 'aura-farm' } },
  { id: 'hype-night', title: 'Hype Night', caption: 'Placeholder memory for Long. Write the real story here.', image: '', rarity: 'common', npc: 'long', unlock: { type: 'level', game: 'hype-night' } },
  { id: 'kiet-hunt', title: 'Lost & Found', caption: 'Placeholder memory for Kiet. Write the real story here.', image: '', rarity: 'common', npc: 'kiet', unlock: { type: 'level', game: 'kiet-hunt' } },
  { id: 'block-exam', title: 'Exam Season', caption: 'Placeholder memory for Bach. Write the real story here.', image: '', rarity: 'common', npc: 'bach', unlock: { type: 'level', game: 'block-exam' } },
  { id: 'postcards', title: 'Postcards', caption: 'Placeholder memory for Chau. Write the real story here.', image: '', rarity: 'common', npc: 'chau', unlock: { type: 'level', game: 'postcards' } },
  { id: 'snow-forecast', title: 'Lab Night', caption: 'Placeholder memory for Quan. Write the real story here.', image: '', rarity: 'common', npc: 'quan', unlock: { type: 'level', game: 'snow-forecast' } },
  { id: 'feast-fall', title: 'Feast', caption: 'Placeholder memory for Khoi. Write the real story here.', image: '', rarity: 'common', npc: 'khoi', unlock: { type: 'level', game: 'feast-fall' } },
  { id: 'mirror-check', title: 'Pump Check', caption: 'Placeholder memory for Hieu. Write the real story here.', image: '', rarity: 'common', npc: 'hieu', unlock: { type: 'level', game: 'mirror-check' } },

  // ---- rare: "Zeref's facts", hidden spots on the map (HubScene.SECRETS sets rare-N) ----
  rare(1, 'The Gate', 'Move-In Day started here. The main gate is a triumphal arch.'),
  rare(2, 'Library Window', 'Through the A Building window: the whole team, hunched over one book. Everyone ducked. The library has a roof garden up top.'),
  rare(3, 'Apollo', 'The fountain in front of the gate has an Apollo statue in the middle.'),
  rare(4, 'The Tower', 'The I Building tower is 108 m tall. You can see it from almost anywhere on campus.'),
  rare(5, 'Usual Order', "There's a Highlands cafe inside the I Building. The team's usual order: [PLACEHOLDER]."),
  rare(6, 'Auditorium', 'The Wow Week 26 auditorium sessions happened here, in the B Building. It seats about 1,500.'),
  rare(7, 'The Round Hall', 'JC, the round hall of the J dorm.'),
  rare(8, 'Pinned Note', "A note pinned to the back of the Memory Board: [PLACEHOLDER: Zeref's favourite fact about VinUni]"),

  // ---- epic: hidden quests and achievements (game/zerefLore.ts) ----
  epic(1, 'First Delivery', 'The first thing Zeref passed along. [PLACEHOLDER: real memory]', 'Hand any item to the person it is meant for'),
  epic(2, 'Say Hi to Everyone', 'Zeref stopped to chat with every single person on campus. [PLACEHOLDER: real memory]', 'Talk to all 14 people on campus'),
  epic(3, 'Warm-Up', 'Three tutor sessions down, the night is young. [PLACEHOLDER: real memory]', 'Clear level 1 in any 3 games'),
  epic(4, 'Top of the Class', "Zeref's last tutor session, on the Auditorium steps. The freshmen asked the questions this time.", 'Find 3 hidden spots, then visit the Auditorium steps'),
  epic(5, 'All-Nighter', 'Top rank in a game. Nobody slept.', 'Reach the top rank in any game'),
  epic(6, 'Campus Tour', 'Tree, stage, gate, stadium, library: one last lap. [PLACEHOLDER: real memory]', 'Visit 5 landmarks around campus'),

  { id: 'legendary-1', title: 'Last Class', caption: "Zeref's last class, then a Christmas party under the giant tree. Everyone came. [PLACEHOLDER: real memory]", image: '', rarity: 'legendary', unlock: { type: 'flag', flag: 'legendary-1' }, hint: 'Side quest: talk to everyone once, then see Khoi' },
  { id: 'legendary-2', title: 'Dinner Together', caption: 'Everyone at one table at the E Building canteen. Zeref paid, like always. [PLACEHOLDER: real team photo]', image: '', rarity: 'legendary', unlock: { type: 'flag', flag: 'legendary-2' }, hint: 'Side quest: reach 50 friendship with everyone' },
];

/** A rare card: a hidden spot on the map; unlocked by the lore flag `rare-N`. */
function rare(n: number, title: string, caption: string): Polaroid {
  return { id: `rare-${n}`, title, caption, image: '', rarity: 'rare', unlock: { type: 'flag', flag: `rare-${n}` }, hint: 'Something on campus is worth a closer look...' };
}
/** An epic card: a hidden quest or achievement; unlocked by the lore flag `epic-N`. */
function epic(n: number, title: string, caption: string, hint: string): Polaroid {
  return { id: `epic-${n}`, title, caption, image: '', rarity: 'epic', unlock: { type: 'flag', flag: `epic-${n}` }, hint };
}

/** Names used for the automatic "Play ..." hint on locked game cards. */
const GAME_NAMES: Record<string, string> = {
  'bench-press': "Jimmy's Bench Press",
  'six-seven': "Huy's Six Seven",
  'bird-photo': "Chinh's Bird Photo",
  'snowman-dash': "Duy's Snowman Dash",
  'gift-drop': "Chi Anh's Gift Drop",
  'doodle-noel': "Duy (D)'s Doodle Noel",
  'aura-farm': "Nam's Aura Farm",
  'hype-night': "Long's Hype Night",
  'kiet-hunt': "Kiet's Lost & Found",
  'block-exam': "Bach's Block Exam",
  postcards: "Chau's Christmas Postcards",
  'snow-forecast': "Quan's Snow Forecast",
  'feast-fall': "Khoi's Feast Fall",
  'mirror-check': "Hieu's Mirror Check",
};

export function lockedHint(p: Polaroid): string {
  if (p.hint) return p.hint;
  const u = p.unlock;
  if (u.type === 'best') {
    const name = GAME_NAMES[u.game] ?? u.game;
    return (u.min ?? 1) > 1 ? `Score ${u.min}+ in ${name}` : `Finish ${name}`;
  }
  if (u.type === 'level') {
    const name = GAME_NAMES[u.game] ?? u.game;
    return clearedLevel(u.game) >= 1 ? `Clear level 2 of ${name}` : `Clear both levels of ${name}`;
  }
  return 'Keep exploring campus...';
}

// ---- saved progress -------------------------------------------------------------------

export interface BoardState {
  /** Card ids collected so far (stay collected even if the condition later changes). */
  collected: string[];
  /** Collected cards the player has already looked at on the board (the rest get a NEW sticker). */
  seen: string[];
  /** Lore flags for `flag` unlocks. */
  flags: string[];
}

const KEY = 'lore:polaroids';

/**
 * Save format version. v2 (2026-12-15, Khoi): cut rare 7 (Ice-Cream Night), rare 8 (Club Fair) and epic 4
 * (Treasure Hunter); the cards after them moved down. Older saves are renumbered so nobody loses a card.
 */
const BOARD_VERSION = 2;
const V2_RENAME: Record<string, string | null> = {
  'rare-7': null, 'rare-8': null, 'rare-9': 'rare-7', 'rare-10': 'rare-8',
  'epic-4': null, 'epic-5': 'epic-4', 'epic-6': 'epic-5', 'epic-7': 'epic-6',
};
function migrateBoard(b: BoardState): BoardState {
  const fix = (ids: string[]) => [...new Set(ids.flatMap((id) => (id in V2_RENAME ? (V2_RENAME[id] === null ? [] : [V2_RENAME[id] as string]) : [id])))];
  const out = { collected: fix(b.collected), seen: fix(b.seen), flags: fix(b.flags) };
  saveBoard(out);
  return out;
}

export function loadBoard(): BoardState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<BoardState>;
      if (s && Array.isArray(s.collected)) {
        const board = { collected: s.collected, seen: Array.isArray(s.seen) ? s.seen : [], flags: Array.isArray(s.flags) ? s.flags : [] };
        return (s as { v?: number }).v === BOARD_VERSION ? board : migrateBoard(board);
      }
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return { collected: [], seen: [], flags: [] };
}

export function saveBoard(s: BoardState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, v: BOARD_VERSION }));
  } catch {
    /* storage blocked: progress lasts for this session only */
  }
}

function bestScore(game: string): number {
  try {
    return Number(localStorage.getItem(`best:${game}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function isMet(u: Unlock, s: BoardState): boolean {
  switch (u.type) {
    case 'free': return true;
    case 'best': return bestScore(u.game) >= (u.min ?? 1);
    case 'level': return clearedLevel(u.game) >= 2;
    case 'flag': return s.flags.includes(u.flag);
    case 'cards': return u.ids.every((id) => s.collected.includes(id)) && (!u.flag || s.flags.includes(u.flag));
  }
}

/** Collects every card whose condition is now met. Returns the newly collected ones (and saves). */
export function refreshBoard(s: BoardState): Polaroid[] {
  const fresh: Polaroid[] = [];
  // repeat so a combo card unlocked by cards collected in this same pass is picked up too
  for (let more = true; more;) {
    const next = POLAROIDS.filter((p) => !s.collected.includes(p.id) && isMet(p.unlock, s));
    s.collected.push(...next.map((p) => p.id));
    fresh.push(...next);
    more = next.length > 0;
  }
  if (fresh.length) saveBoard(s);
  return fresh;
}

/** For later unlock types (tokens, easter eggs): raise a flag and collect whatever it unlocks. */
export function setLoreFlag(flag: string): Polaroid[] {
  const s = loadBoard();
  if (!s.flags.includes(flag)) s.flags.push(flag);
  saveBoard(s);
  return refreshBoard(s);
}

export const isCollected = (s: BoardState, id: string) => s.collected.includes(id);
export const unseenCount = (s: BoardState) => s.collected.filter((id) => !s.seen.includes(id) && POLAROIDS.some((p) => p.id === id)).length;
export const collectedCount = (s: BoardState) => POLAROIDS.filter((p) => s.collected.includes(p.id)).length;
