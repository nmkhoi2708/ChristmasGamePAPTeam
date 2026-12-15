/**
 * The Memory Board beside the giant Christmas tree: a cork board of polaroids the player collects.
 * Collected cards show face up; the rest show their back with a "?".
 *
 * EDIT THE LIST BELOW to add the team's real memories. Every card is one entry:
 *   id       unique, never change it once players have collected the card (progress is saved by id)
 *   title    big handwritten line under the photo
 *   caption  the story shown when the card is opened
 *   image    the REAL version: a full polaroid page in public/ (portrait, about 4:5), e.g. 'assets/polaroids/bench-press.jpg'.
 *            The board never shows it: cards sit there as pixel-art examples (gfx/polaroidCard.ts), and the real page is
 *            revealed when the card comes out of a pack or is opened on the board. Most cards get it from REAL_PAGES below.
 *   npc      whose face goes on the placeholder art (optional, only used while image is '')
 * Minigame cards (common) come in pairs per person, see snap() and memory() below: clearing level 1 of their game
 * (game/levels.ts, which also gives the character's item for Zeref to deliver) unlocks a simple SNAPSHOT card, and
 * clearing level 2 (the harder version) unlocks the full MEMORY card. The score that clears a level is CLEAR_SCORE there.
 *   rarity   common | rare | epic | legendary: sets the colour of the card back (see RARITIES)
 *   unlock   how the card is earned, see Unlock
 *   hint     what a locked card says (optional: game cards get "Play Jimmy's Bench Press" automatically)
 * The board lays itself out for any number of cards (pages of 14), so just keep adding entries.
 *
 * Rarity plan (Khoi, 2026-12-02):
 *   common     blue    minigame cards: a snapshot (level 1) and a memory (level 2) per person
 *   rare       green   interacting with hidden features on the map (10)
 *   epic       purple  side quests (7), listed only in the quest log's Epic quests tab (game/epicQuests.ts)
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
  /** A game's level cleared (game/levels.ts): the minigame cards. `level` 1 = the snapshot, 2 (default) = the memory. */
  | { type: 'level'; game: string; level?: 1 | 2 }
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
  // level 1 snapshots: Jimmy, Huy, Chinh, Duy, Chi Anh, Duy (D), Nam (top row of their page)
  snap('bench-press', 'jimmy', 'Jimmy', 'Placeholder memory for Jimmy.'),
  snap('six-seven', 'huy', 'Huy', 'Placeholder memory for Huy.'),
  snap('bird-photo', 'chinh', 'Chinh', 'Placeholder memory for Chinh.'),
  snap('snowman-dash', 'duy', 'Duy', 'Placeholder memory for Duy.'),
  snap('gift-drop', 'chianh', 'Chi Anh', 'Placeholder memory for Chi Anh.'),
  snap('doodle-noel', 'duyd', 'Duy (D)', 'Placeholder memory for Duy (D).'),
  snap('aura-farm', 'nam', 'Nam', 'Placeholder memory for Nam.'),
  // level 2 memories: the same people, right below their snapshot
  memory('bench-press', 'jimmy', 'Gym Day', 'Placeholder memory for Jimmy.'),
  memory('six-seven', 'huy', 'Six Seven', 'Placeholder memory for Huy.'),
  memory('bird-photo', 'chinh', 'Say Cheese', 'Placeholder memory for Chinh.'),
  memory('snowman-dash', 'duy', 'Track Day', 'Placeholder memory for Duy.'),
  memory('gift-drop', 'chianh', 'Gift Wrapped', 'Placeholder memory for Chi Anh.'),
  memory('doodle-noel', 'duyd', 'Doodles', 'Placeholder memory for Duy (D).'),
  memory('aura-farm', 'nam', 'Main Character', 'Placeholder memory for Nam.'),
  // level 1 snapshots: Long, Kiet, Bach, Chau, Quan, Khoi, Hieu (top row of their page)
  snap('hype-night', 'long', 'Long', 'Placeholder memory for Long.'),
  snap('kiet-hunt', 'kiet', 'Kiet', 'Placeholder memory for Kiet.'),
  snap('block-exam', 'bach', 'Bach', 'Placeholder memory for Bach.'),
  snap('postcards', 'chau', 'Chau', 'Placeholder memory for Chau.'),
  snap('snow-forecast', 'quan', 'Quan', 'Placeholder memory for Quan.'),
  snap('feast-fall', 'khoi', 'Khoi', 'Placeholder memory for Khoi.'),
  snap('mirror-check', 'hieu', 'Hieu', 'Placeholder memory for Hieu.'),
  // level 2 memories: the same people, right below their snapshot
  memory('hype-night', 'long', 'Hype Night', 'Placeholder memory for Long.'),
  memory('kiet-hunt', 'kiet', 'Lost & Found', 'Placeholder memory for Kiet.'),
  memory('block-exam', 'bach', 'Exam Season', 'Placeholder memory for Bach.'),
  memory('postcards', 'chau', 'Postcards', 'Placeholder memory for Chau.'),
  memory('snow-forecast', 'quan', 'Lab Night', 'Placeholder memory for Quan.'),
  memory('feast-fall', 'khoi', 'Feast', 'Placeholder memory for Khoi.'),
  memory('mirror-check', 'hieu', 'Pump Check', 'Placeholder memory for Hieu.'),

  // ---- rare: "Zeref's facts", hidden spots on the map (HubScene.SECRETS sets rare-N) ----
  rare(1, 'The Gate', 'Move-In Day started here. The main gate is a triumphal arch.'),
  rare(2, 'Library Window', 'Through the A Building window: the whole team, hunched over one book. Everyone ducked. The library has a roof garden up top.'),
  rare(3, 'Apollo', 'The fountain in front of the gate has an Apollo statue in the middle.'),
  rare(4, 'The Tower', 'The I Building tower is 108 m tall. You can see it from almost anywhere on campus.'),
  rare(5, 'Usual Order', "There's a Highlands cafe inside the I Building. The team's usual order: [PLACEHOLDER]."),
  rare(6, 'Auditorium', 'The Wow Week 26 auditorium sessions happened here, in the B Building. It seats about 1,500.'),
  rare(7, 'Ice-Cream Night', 'Ice-Cream Night, Wow Week 26. [PLACEHOLDER: a real moment from that night]'),
  rare(8, 'Club Fair', "The team's own Club Fair booth. [PLACEHOLDER: what the booth was like]"),
  rare(9, 'The Round Hall', 'JC, the round hall of the J dorm.'),
  rare(10, 'Pinned Note', "A note pinned to the back of the Memory Board: [PLACEHOLDER: Zeref's favourite fact about VinUni]"),

  // ---- epic: hidden quests and achievements (game/zerefLore.ts) ----
  epic(1, 'First Delivery', 'The first thing Zeref passed along. [PLACEHOLDER: real memory]', 'Hand any item to the person it is meant for'),
  epic(2, 'Say Hi to Everyone', 'Zeref stopped to chat with every single person on campus. [PLACEHOLDER: real memory]', 'Talk to all 14 people on campus'),
  epic(3, 'Warm-Up', 'Three tutor sessions down, the night is young. [PLACEHOLDER: real memory]', 'Clear level 1 in any 3 games'),
  epic(4, 'Treasure Hunter', 'Zeref knows every corner of this campus. [PLACEHOLDER: real memory]', 'Find 3 hidden spots'),
  epic(5, 'Top of the Class', "Zeref's last tutor session, on the Auditorium steps. The freshmen asked the questions this time.", 'Find 3 hidden spots, then visit the Auditorium steps'),
  epic(6, 'All-Nighter', 'Top rank in a game. Nobody slept.', 'Reach the top rank in any game'),
  epic(7, 'Campus Tour', 'Tree, stage, gate, stadium, library: one last lap. [PLACEHOLDER: real memory]', 'Visit 5 landmarks around campus'),

  { id: 'legendary-1', title: 'Last Class', caption: "Zeref's last class, then a Christmas party under the giant tree. Everyone came. [PLACEHOLDER: real memory]", image: '', rarity: 'legendary', unlock: { type: 'flag', flag: 'legendary-1' }, hint: 'Side quest: talk to everyone once, then see Khoi' },
  { id: 'legendary-2', title: 'Dinner Together', caption: 'Everyone at one table at the E Building canteen. Zeref paid, like always. [PLACEHOLDER: real team photo]', image: '', rarity: 'legendary', unlock: { type: 'flag', flag: 'legendary-2' }, hint: 'Side quest: reach 50 friendship with everyone' },
];

/**
 * Real pages from Khoi's Canva PDF (2026-12-15), page number in brackets, exported as public/assets/polaroids/<id>.jpg.
 * NPC cards: the plain photo + signature is the level 1 snapshot, the decorated page with the letter is the level 2 memory.
 * The group photos (pages 27-42) go to the rare, epic and legendary cards. To swap a picture, replace its .jpg.
 */
const REAL_PAGES: Record<string, number> = {
  'snowman-dash-snap': 2, 'snowman-dash': 1, // Duy
  'postcards-snap': 4, postcards: 3, // Chau
  'mirror-check-snap': 6, 'mirror-check': 5, // Hieu
  'bird-photo-snap': 10, 'bird-photo': 9, // Chinh
  'block-exam-snap': 14, 'block-exam': 13, // Bach
  'gift-drop-snap': 16, 'gift-drop': 15, // Chi Anh
  'six-seven-snap': 17, 'six-seven': 18, // Huy
  'hype-night-snap': 19, 'hype-night': 19, // Long (only one page: the "BLong" one is both)
  'snow-forecast-snap': 7, 'snow-forecast': 8, // Quan
  'aura-farm-snap': 12, 'aura-farm': 11, // Nam
  'bench-press-snap': 2, 'bench-press': 1, // Jimmy (his own 2-page PDF, sent separately)
  'feast-fall-snap': 21, 'feast-fall': 20, // Khoi
  'kiet-hunt-snap': 23, 'kiet-hunt': 22, // Kiet
  'doodle-noel-snap': 25, 'doodle-noel': 26, // Duy (D)
  'rare-1': 27, 'rare-10': 28, 'epic-1': 29, 'rare-3': 30, 'rare-6': 31, 'rare-5': 32, 'legendary-2': 33, 'rare-9': 34,
  'epic-6': 35, 'epic-3': 36, 'rare-4': 37, 'rare-2': 38, 'epic-2': 39, 'epic-5': 40, 'epic-7': 41, 'legendary-1': 42,
};
for (const p of POLAROIDS) if (!p.image && REAL_PAGES[p.id]) p.image = `assets/polaroids/${p.id}.jpg`;

/**
 * The two cards per NPC (Khoi, 2026-12-15). Clearing level 1 of their game gives the SNAPSHOT, a simple card (their
 * name, one short line); clearing level 2 gives the MEMORY, the full story. Each page of the board puts seven people's
 * snapshots on the top row and their memories right below. The memory keeps the game id as its card id (older saves
 * already hold it); the snapshot is `<game>-snap`.
 */
function snap(game: string, npc: string, title: string, caption: string): Polaroid {
  return { id: `${game}-snap`, title, caption, image: '', rarity: 'common', npc, unlock: { type: 'level', game, level: 1 } };
}
function memory(game: string, npc: string, title: string, caption: string): Polaroid {
  return { id: game, title, caption, image: '', rarity: 'common', npc, unlock: { type: 'level', game, level: 2 } };
}

/** The level a minigame card needs (0 for any other card). The board marks snapshots and memories with it. */
export function cardLevel(p: Polaroid): 0 | 1 | 2 {
  return p.unlock.type === 'level' ? (p.unlock.level ?? 2) : 0;
}

/** A snapshot's level 2 memory card (undefined for any other card). */
export function memoryOf(p: Polaroid): Polaroid | undefined {
  const u = p.unlock;
  if (u.type !== 'level' || (u.level ?? 2) !== 1) return undefined;
  return POLAROIDS.find((q) => q.unlock.type === 'level' && q.unlock.game === u.game && cardLevel(q) === 2);
}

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
    if ((u.level ?? 2) === 1) return `Clear level 1 of ${name}`;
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

export function loadBoard(): BoardState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<BoardState>;
      if (s && Array.isArray(s.collected)) {
        return { collected: s.collected, seen: Array.isArray(s.seen) ? s.seen : [], flags: Array.isArray(s.flags) ? s.flags : [] };
      }
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return { collected: [], seen: [], flags: [] };
}

export function saveBoard(s: BoardState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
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
    case 'level': return clearedLevel(u.game) >= (u.level ?? 2);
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
