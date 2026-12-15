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
 * Minigame cards (common), one per person, see npcCard() below: clearing level 1 of their game (game/levels.ts, which
 * also gives the character's item for Zeref to deliver) unlocks the card in its FIRST version (`first`: the plain photo),
 * and clearing level 2 (the harder version) upgrades the same card to the full one (the decorated page with the letter).
 * The score that clears a level is CLEAR_SCORE there.
 *   rarity   common | rare | epic | legendary: sets the colour of the card back (see RARITIES)
 *   unlock   how the card is earned, see Unlock
 *   hint     what a locked card says (optional: game cards get "Play Jimmy's Bench Press" automatically)
 * The board lays itself out for any number of cards (pages of 14), so just keep adding entries.
 *
 * Rarity plan (Khoi, 2026-12-02):
 *   common     blue    minigame cards: one per person, first version at level 1, upgraded at level 2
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
  /** A game's level cleared (game/levels.ts): the minigame cards (`level` 1, then level 2 upgrades them, see npcCard). */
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
  /** Minigame cards: the first version, shown from level 1 until clearing level 2 upgrades the card to the one above. */
  first?: { title: string; caption: string; image: string };
}

export const POLAROIDS: Polaroid[] = [
  npcCard('bench-press', 'jimmy', 'Jimmy', 'Gym Day'),
  npcCard('six-seven', 'huy', 'Huy', 'Six Seven'),
  npcCard('bird-photo', 'chinh', 'Chinh', 'Say Cheese'),
  npcCard('snowman-dash', 'duy', 'Duy', 'Track Day'),
  npcCard('gift-drop', 'chianh', 'Chi Anh', 'Gift Wrapped'),
  npcCard('doodle-noel', 'duyd', 'Duy (D)', 'Doodles'),
  npcCard('aura-farm', 'nam', 'Nam', 'Main Character'),
  npcCard('hype-night', 'long', 'Long', 'Hype Night'),
  npcCard('kiet-hunt', 'kiet', 'Kiet', 'Lost & Found'),
  npcCard('block-exam', 'bach', 'Bach', 'Exam Season'),
  npcCard('postcards', 'chau', 'Chau', 'Postcards'),
  npcCard('snow-forecast', 'quan', 'Quan', 'Lab Night'),
  npcCard('feast-fall', 'khoi', 'Khoi', 'Feast'),
  npcCard('mirror-check', 'hieu', 'Hieu', 'Pump Check'),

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
 * NPC cards: the plain photo + signature is the first version (`<game>-snap.jpg`), the decorated page with the letter is
 * the upgraded one (`<game>.jpg`).
 * The group photos (pages 27-42) go to the rare, epic and legendary cards by frame colour. To swap a picture, replace its .jpg.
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
  // group photos, sorted by frame colour (Khoi, 2026-12-15): green = rare, red and green = epic, yellow = legendary.
  // (rare-7, rare-8 and epic-4 have none: those are the cards the trim cuts)
  'rare-1': 27, 'rare-2': 28, 'rare-3': 29, 'rare-4': 30, 'rare-5': 31, 'rare-6': 32, 'rare-9': 33, 'rare-10': 34,
  'epic-1': 35, 'epic-2': 36, 'epic-3': 37, 'epic-5': 38, 'epic-6': 39, 'epic-7': 40,
  'legendary-1': 42, 'legendary-2': 41,
};
for (const p of POLAROIDS) {
  if (!p.image && REAL_PAGES[p.id]) p.image = `assets/polaroids/${p.id}.jpg`;
  if (p.first && !p.first.image && REAL_PAGES[`${p.id}-snap`]) p.first.image = `assets/polaroids/${p.id}-snap.jpg`;
}

/**
 * One card per NPC that upgrades (Khoi, 2026-12-15): clearing level 1 of their game collects it in its first version
 * (their name, the plain photo), clearing level 2 swaps it for the full version (`title`, the decorated page + letter).
 * The card id is the game id, so saves from before keep their cards.
 */
function npcCard(game: string, npc: string, name: string, title: string): Polaroid {
  const caption = `Placeholder memory for ${name}.`;
  return { id: game, title, caption, image: '', rarity: 'common', npc, unlock: { type: 'level', game, level: 1 }, first: { title: name, caption, image: '' } };
}

/** Whether an upgradable card is on its full version (level 2 cleared and seen by refreshBoard). */
export const isUpgraded = (s: BoardState, p: Polaroid) => !p.first || s.upgraded.includes(p.id);

/**
 * The card as the player has it right now: the first version until it is upgraded. The view's `unlock.level` is 1 or 2
 * for minigame cards (see cardLevel), so the drawing code can tell the two apart.
 */
export function cardView(p: Polaroid, s: BoardState): Polaroid {
  if (!p.first || p.unlock.type !== 'level') return p;
  return isUpgraded(s, p)
    ? { ...p, unlock: { ...p.unlock, level: 2 } }
    : { ...p, ...p.first, unlock: { ...p.unlock, level: 1 } };
}

/** For a view: 1 = a minigame card's first version, 2 = its upgraded version, 0 = any other card. */
export function cardLevel(p: Polaroid): 0 | 1 | 2 {
  return p.unlock.type === 'level' ? (p.unlock.level ?? 2) : 0;
}

/** What a card on its first version needs to upgrade (undefined once it has, or for other cards). */
export function upgradeHint(p: Polaroid, s: BoardState): string | undefined {
  if (!p.first || p.unlock.type !== 'level' || isUpgraded(s, p)) return undefined;
  return `Clear level 2 of ${GAME_NAMES[p.unlock.game] ?? p.unlock.game} to upgrade it`;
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
  /** Minigame cards upgraded to their full version (level 2 cleared). */
  upgraded: string[];
}

/** A card refreshBoard just handed out; `before` is set when it was an upgrade (the version it replaces). */
export type FreshCard = Polaroid & { before?: Polaroid };

const KEY = 'lore:polaroids';

export function loadBoard(): BoardState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<BoardState>;
      if (s && Array.isArray(s.collected)) {
        const collected = s.collected;
        // saves from before upgrades: a minigame card they hold already had both levels cleared, so it starts upgraded
        const upgraded = Array.isArray(s.upgraded) ? s.upgraded
          : POLAROIDS.filter((p) => p.first && collected.includes(p.id) && levelDone(p, 2)).map((p) => p.id);
        return { collected, seen: Array.isArray(s.seen) ? s.seen : [], flags: Array.isArray(s.flags) ? s.flags : [], upgraded };
      }
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return { collected: [], seen: [], flags: [], upgraded: [] };
}

const levelDone = (p: Polaroid, level: number) => p.unlock.type === 'level' && clearedLevel(p.unlock.game) >= level;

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

/**
 * Collects every card whose condition is now met, and upgrades minigame cards whose level 2 is now cleared.
 * Returns them as the player now has them (upgrades carry `before`), and saves.
 */
export function refreshBoard(s: BoardState): FreshCard[] {
  const fresh: FreshCard[] = [];
  // repeat so a combo card unlocked by cards collected in this same pass is picked up too
  for (let more = true; more;) {
    const next = POLAROIDS.filter((p) => !s.collected.includes(p.id) && isMet(p.unlock, s));
    for (const p of next) {
      s.collected.push(p.id);
      // both levels already cleared (e.g. an old save): it simply arrives upgraded
      if (p.first && levelDone(p, 2) && !s.upgraded.includes(p.id)) s.upgraded.push(p.id);
      fresh.push(cardView(p, s));
    }
    more = next.length > 0;
  }
  for (const p of POLAROIDS) {
    if (!p.first || !s.collected.includes(p.id) || s.upgraded.includes(p.id) || !levelDone(p, 2)) continue;
    const before = cardView(p, s);
    s.upgraded.push(p.id);
    s.seen = s.seen.filter((id) => id !== p.id); // NEW sticker again on the board
    fresh.push({ ...cardView(p, s), before });
  }
  if (fresh.length) saveBoard(s);
  return fresh;
}

/** For later unlock types (tokens, easter eggs): raise a flag and collect whatever it unlocks. */
export function setLoreFlag(flag: string): FreshCard[] {
  const s = loadBoard();
  if (!s.flags.includes(flag)) s.flags.push(flag);
  saveBoard(s);
  return refreshBoard(s);
}

export const isCollected = (s: BoardState, id: string) => s.collected.includes(id);
export const unseenCount = (s: BoardState) => s.collected.filter((id) => !s.seen.includes(id) && POLAROIDS.some((p) => p.id === id)).length;
export const collectedCount = (s: BoardState) => POLAROIDS.filter((p) => s.collected.includes(p.id)).length;
