/**
 * Kiet's Lost & Found: a long quest on the campus map itself (no timer, no separate scene).
 * Kiet's bag was open on the way across campus and his Christmas things fell out all over VinUni.
 * The player picks them up whenever they pass by, in between other games; progress is saved
 * in localStorage so it survives minigames and page reloads.
 */

export interface HuntItemDef {
  id: string;
  /** Shown when you pick it up: "Found Kiet's {name}!" */
  name: string;
}

/** Everything that fell out of Kiet's bag. Art for each is in gfx/kiet.ts (texture `kiet-item-<id>`). */
export const HUNT_ITEMS: HuntItemDef[] = [
  { id: 'earbuds', name: 'earbuds' },
  { id: 'cane', name: 'candy cane' },
  { id: 'ginger', name: 'gingerbread man' },
  { id: 'mitten', name: 'red mitten' },
  { id: 'card', name: 'Christmas card' },
  { id: 'bell', name: 'jingle bell' },
  { id: 'star', name: 'tree-top star' },
  { id: 'globe', name: 'snow globe' },
  { id: 'cocoa', name: 'cocoa cup' },
  { id: 'stocking', name: 'stocking' },
];

export interface HuntItem {
  id: string;
  /** Tile coordinates on the campus map. */
  tx: number;
  ty: number;
  found: boolean;
}

export interface HuntState {
  /** 'idle' before you meet Kiet, 'active' while searching, 'done' after handing everything back. */
  status: 'idle' | 'active' | 'done';
  items: HuntItem[];
  /** How many full hunts you have finished (the hunt can be replayed with new hiding spots). */
  completed: number;
  startedAt?: number;
  /** The item Kiet is currently hinting at. He repeats that hint until it is found, then picks the next one. */
  hintId?: string;
}

const KEY = 'quest:kiet-hunt';

export function loadHunt(): HuntState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as HuntState;
      if (s && Array.isArray(s.items) && (s.status === 'idle' || s.status === 'active' || s.status === 'done')) return s;
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return { status: 'idle', items: [], completed: 0 };
}

export function saveHunt(s: HuntState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: progress lasts for this session only */
  }
}

export const foundCount = (s: HuntState) => s.items.filter((i) => i.found).length;
export const allFound = (s: HuntState) => s.items.length > 0 && s.items.every((i) => i.found);
export const itemDef = (id: string) => HUNT_ITEMS.find((d) => d.id === id)!;

/**
 * Picks hiding spots for every item: `candidates` are reachable tiles already filtered by the hub.
 * Spots are spread out across the campus (greedy, with the minimum gap shrinking until they all fit).
 */
export function pickSpots(candidates: { x: number; y: number }[], count: number, rnd = Math.random): { x: number; y: number }[] {
  const pool = candidates.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  for (let gap = 30; gap >= 0; gap -= 3) {
    const out: { x: number; y: number }[] = [];
    for (const c of pool) {
      if (out.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= gap)) out.push(c);
      if (out.length === count) return out;
    }
  }
  return pool.slice(0, count);
}

export function newHunt(prev: HuntState, spots: { x: number; y: number }[]): HuntState {
  return {
    status: 'active',
    completed: prev.completed,
    startedAt: Date.now(),
    items: HUNT_ITEMS.slice(0, spots.length).map((d, i) => ({ id: d.id, tx: spots[i].x, ty: spots[i].y, found: false })),
  };
}
