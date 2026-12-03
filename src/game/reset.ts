import { POLAROIDS } from './polaroids';

/**
 * Wiping saved progress (the Reset button on the Memory Board). Everything lives in localStorage.
 *
 * Polaroids are earned from best scores, so resetting the polaroids also clears the best scores that
 * unlock them (otherwise every card would come straight back the next time the board checks).
 */

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage blocked: nothing saved anyway */
  }
}

function keysStartingWith(prefix: string): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) out.push(k);
    }
  } catch {
    /* storage blocked */
  }
  return out;
}

/** Every collected polaroid, lore flag and NEW sticker, plus the minigame best scores that unlock cards. */
export function resetPolaroids(): void {
  remove('lore:polaroids');
  for (const p of POLAROIDS) if (p.unlock.type === 'best' || p.unlock.type === 'level') remove(`best:${p.unlock.game}`);
  remove('gift-drop:levels'); // Chi Anh's best is the sum of these, so it would come back otherwise
  remove('gift-drop:levels2');
  remove('kiet-pack:solved'); // Kiet's backpack bags (his level 2)
  for (const k of keysStartingWith('level:')) remove(k); // cleared levels (game/levels.ts) unlock cards too
}

/** Every quest (any `quest:*` key, e.g. Kiet's Lost & Found) back to "not started", with its completion count. */
export function resetQuests(): void {
  for (const k of keysStartingWith('quest:')) remove(k);
  remove('best:kiet-hunt');
  remove('level:kiet-hunt');
}
