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
 *   unlock   how the card is earned, see Unlock
 *   hint     what a locked card says (optional: game cards get "Play Jimmy's Bench Press" automatically)
 * The board lays itself out for any number of cards (pages of 14), so just keep adding entries.
 */

export type Unlock =
  /** A best score for a game (the `best:<game>` key) of at least `min` (default 1 = finished a run). */
  | { type: 'best'; game: string; min?: number }
  /** A named lore flag, set from code with setLoreFlag(). For later: tokens given to NPCs, easter eggs. */
  | { type: 'flag'; flag: string }
  /** Collected from the start. */
  | { type: 'free' };

export interface Polaroid {
  id: string;
  title: string;
  caption: string;
  image: string;
  npc?: string;
  unlock: Unlock;
  hint?: string;
}

export const POLAROIDS: Polaroid[] = [
  { id: 'bench-press', title: 'Gym Day', caption: 'Placeholder memory for Jimmy. Write the real story here.', image: '', npc: 'jimmy', unlock: { type: 'best', game: 'bench-press' } },
  { id: 'six-seven', title: 'Six Seven', caption: 'Placeholder memory for Huy. Write the real story here.', image: '', npc: 'huy', unlock: { type: 'best', game: 'six-seven' } },
  { id: 'bird-photo', title: 'Say Cheese', caption: 'Placeholder memory for Chinh. Write the real story here.', image: '', npc: 'chinh', unlock: { type: 'best', game: 'bird-photo' } },
  { id: 'snowman-dash', title: 'Track Day', caption: 'Placeholder memory for Duy. Write the real story here.', image: '', npc: 'duy', unlock: { type: 'best', game: 'snowman-dash' } },
  { id: 'gift-drop', title: 'Gift Wrapped', caption: 'Placeholder memory for Chi Anh. Write the real story here.', image: '', npc: 'chianh', unlock: { type: 'best', game: 'gift-drop' } },
  { id: 'doodle-noel', title: 'Doodles', caption: 'Placeholder memory for Duy (D). Write the real story here.', image: '', npc: 'duyd', unlock: { type: 'best', game: 'doodle-noel' } },
  { id: 'aura-farm', title: 'Main Character', caption: 'Placeholder memory for Nam. Write the real story here.', image: '', npc: 'nam', unlock: { type: 'best', game: 'aura-farm' } },
  { id: 'hype-night', title: 'Hype Night', caption: 'Placeholder memory for Long. Write the real story here.', image: '', npc: 'long', unlock: { type: 'best', game: 'hype-night' } },
  { id: 'kiet-hunt', title: 'Lost & Found', caption: 'Placeholder memory for Kiet. Write the real story here.', image: '', npc: 'kiet', unlock: { type: 'best', game: 'kiet-hunt' } },
  { id: 'block-exam', title: 'Exam Season', caption: 'Placeholder memory for Bach. Write the real story here.', image: '', npc: 'bach', unlock: { type: 'best', game: 'block-exam' } },
  { id: 'postcards', title: 'Postcards', caption: 'Placeholder memory for Chau. Write the real story here.', image: '', npc: 'chau', unlock: { type: 'best', game: 'postcards' } },
  { id: 'snow-forecast', title: 'Lab Night', caption: 'Placeholder memory for Quan. Write the real story here.', image: '', npc: 'quan', unlock: { type: 'best', game: 'snow-forecast' } },
  { id: 'feast-fall', title: 'Feast', caption: 'Placeholder memory for Khoi. Write the real story here.', image: '', npc: 'khoi', unlock: { type: 'best', game: 'feast-fall' } },
];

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
};

export function lockedHint(p: Polaroid): string {
  if (p.hint) return p.hint;
  const u = p.unlock;
  if (u.type === 'best') {
    const name = GAME_NAMES[u.game] ?? u.game;
    return (u.min ?? 1) > 1 ? `Score ${u.min} in ${name}` : `Play ${name}`;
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
    case 'flag': return s.flags.includes(u.flag);
  }
}

/** Collects every card whose condition is now met. Returns the newly collected ones (and saves). */
export function refreshBoard(s: BoardState): Polaroid[] {
  const fresh = POLAROIDS.filter((p) => !s.collected.includes(p.id) && isMet(p.unlock, s));
  if (fresh.length) {
    s.collected.push(...fresh.map((p) => p.id));
    saveBoard(s);
  }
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
