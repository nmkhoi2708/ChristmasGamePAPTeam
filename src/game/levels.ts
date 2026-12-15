/**
 * Two levels per minigame (Khoi, 2026-12-03: "makes the lore tighter").
 *
 *   Level 1  the normal game. Clearing it makes that character hand Zeref their item to deliver.
 *            It also unlocks their polaroid, first version (game/polaroids.ts).
 *   Level 2  a harder version, open once level 1 is cleared. Clearing it upgrades their polaroid to the full version.
 *
 * A level is cleared by finishing a run at or above CLEAR_SCORE (the game's medium rank, the same bar the
 * polaroids used before). Kiet's Lost & Found has no score: level 1 = the first hunt, level 2 = his own game,
 * packing his backpack (scenes/BackpackScene.ts).
 * Level 2 also stays locked until Zeref has delivered that person's item to them (zerefLore.level2Open).
 *
 * The hub sets the level right before it starts a game (setPlayLevel); scenes read it with playLevel(game) to
 * tune themselves, and saveBest() reports each run here (noteRun), so scenes don't track clears themselves.
 * Saved in localStorage `level:<game>` = highest level cleared (the Memory Board's polaroid reset wipes it).
 */
import type Phaser from 'phaser';

/** Score that clears a level (either level) per game. */
export const CLEAR_SCORE: Record<string, number> = {
  'bench-press': 500, 'six-seven': 30, 'bird-photo': 800, 'snowman-dash': 2200, 'gift-drop': 3, 'doodle-noel': 2500,
  'aura-farm': 5000, 'hype-night': 15000, 'kiet-hunt': 1, 'block-exam': 1200, postcards: 2000, 'snow-forecast': 1000,
  'feast-fall': 700, 'mirror-check': 2000,
};

/** What changes in level 2, shown in the NPC talk and on the game's HUD. */
export const LEVEL2_TWIST: Record<string, string> = {
  'bench-press': 'heavier bar, faster pointer',
  'six-seven': '6.7 seconds instead of 10',
  'bird-photo': '6 shots of film, faster birds',
  'snowman-dash': 'faster track, tighter gaps',
  'gift-drop': 'three new tricky rooms',
  'doodle-noel': 'faster snowmen with more signs',
  'aura-farm': 'faster orbs, more yapping',
  'hype-night': 'faster notes',
  'kiet-hunt': 'a new game, pack his backpack (3 bags)',
  'block-exam': 'every question closed-book, 35 seconds',
  postcards: '12 seconds per card',
  'snow-forecast': 'noisier gauges, a snowplow every study',
  'feast-fall': 'faster food, more bad bites',
  'mirror-check': 'mirror mode: no arrows, left and right swapped, faster poses',
};

let current: { game: string; level: 1 | 2 } | null = null;

/** Called by the hub before it starts a minigame. */
export function setPlayLevel(game: string, level: 1 | 2): void {
  current = { game, level };
}

/** The level being played for this game (1 unless the hub started level 2). */
export function playLevel(game: string): 1 | 2 {
  return current?.game === game ? current.level : 1;
}

function read(game: string): number {
  try {
    return Number(localStorage.getItem(`level:${game}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** Highest level cleared for this game: 0, 1 or 2. */
export function clearedLevel(game: string): number {
  const saved = Math.max(0, Math.min(2, read(game)));
  if (saved) return saved;
  // saves from before levels existed: a best score past the bar counts as level 1
  let best = 0;
  try {
    best = Number(localStorage.getItem(`best:${game}`) ?? 0) || 0;
  } catch {
    /* storage blocked */
  }
  return CLEAR_SCORE[game] !== undefined && best >= CLEAR_SCORE[game] ? 1 : 0;
}

export function markCleared(game: string, level: 1 | 2): boolean {
  if (clearedLevel(game) >= level) return false;
  // level 2 can only count once level 1 is done (it is only offered then anyway)
  if (level === 2 && clearedLevel(game) < 1) return false;
  try {
    localStorage.setItem(`level:${game}`, String(level));
  } catch {
    /* storage blocked: lasts for this session */
  }
  return true;
}

/** Every finished run goes through saveBest(), which reports it here. True when it cleared a new level. */
export function noteRun(game: string, score: number): boolean {
  const need = CLEAR_SCORE[game];
  if (need === undefined || score < need) return false;
  return markCleared(game, playLevel(game));
}

/** The level the NPC offers by default: the first one not cleared yet (level 2 once both are done). */
export function nextLevel(game: string): 1 | 2 {
  return clearedLevel(game) >= 1 ? 2 : 1;
}

/** Small "LEVEL 2" tag in the bottom-right corner of a game (the twist itself is told in the NPC's talk). */
export function levelTag(scene: Phaser.Scene, game: string): void {
  if (playLevel(game) !== 2) return;
  const { width, height } = scene.scale;
  scene.add.text(width - 6, height - 6, 'LEVEL 2', {
    fontFamily: '"Press Start 2P", monospace', fontSize: '8px', color: '#ffd77a', backgroundColor: '#0b1626cc', padding: { x: 6, y: 4 },
  }).setOrigin(1, 1).setDepth(2000);
}
