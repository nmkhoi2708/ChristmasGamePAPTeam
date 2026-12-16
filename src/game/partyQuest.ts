import { NPC_NAMES, type ZerefState } from './zerefLore';

/**
 * Side quest "Last Class & Christmas Party" (legendary 1, Khoi 2026-12-06): Zeref hosts one final class and a
 * Christmas party for everyone. A branch off the main story: it never blocks the deliveries or the finale, and it is
 * only listed in the quest log's "Side quest" tab (nothing on the main screen).
 *
 *   1. Unlocks once Zeref has talked to all 14 people at least once (lore.talkedTo).
 *   2. Khoi (P Building) helps plan it: an extra "Plan a party" choice in his talk.
 *   3. Invite everyone: an extra "Invite to the party" choice in each person's talk (their usual talk stays).
 *   4. Everyone said yes: the A Building door starts the last class and the party, in a white VinUni
 *      classroom (scenes/LastClassScene.ts), which unlocks the card.
 */

export const PARTY_PEOPLE = Object.keys(NPC_NAMES);

export const partyUnlocked = (s: ZerefState) => PARTY_PEOPLE.every((n) => s.talkedTo.includes(n));
export const invitedCount = (s: ZerefState) => PARTY_PEOPLE.filter((n) => s.invited.includes(n)).length;
export const partyReady = (s: ZerefState) => s.partyPlanned && invitedCount(s) === PARTY_PEOPLE.length && !s.partyDone;

/** What the talk with this person offers for the side quest, if anything. */
export function partyOffer(s: ZerefState, npc: string): 'plan' | 'invite' | null {
  if (!partyUnlocked(s) || s.partyDone) return null;
  if (!s.partyPlanned) return npc === 'khoi' ? 'plan' : null;
  return s.invited.includes(npc) ? null : 'invite';
}

/** Lines for the quest log's Side quest tab. */
export function partyLog(s: ZerefState): string[] {
  const tick = (b: boolean) => (b ? '[x]' : '[ ]');
  const n = invitedCount(s);
  const out = [
    'LAST CLASS & CHRISTMAS PARTY',
    'One last class for everyone Zeref tutored, then a Christmas party. A side quest: take your time.',
    '',
    `${tick(s.partyPlanned)} Tell Khoi your idea at the P Building`,
    `${tick(n === PARTY_PEOPLE.length)} Invite everyone (talk to them): ${n}/${PARTY_PEOPLE.length}`,
  ];
  if (s.partyPlanned && n < PARTY_PEOPLE.length) {
    const left = PARTY_PEOPLE.filter((p) => !s.invited.includes(p)).map((p) => NPC_NAMES[p]);
    out.push(`      Still to invite: ${left.join(', ')}`);
  }
  out.push(`${tick(s.partyDone)} Host the last class and the party at the A Building`);
  if (s.partyDone) out.push('      Replay it any time at the A Building door.');
  return out;
}
