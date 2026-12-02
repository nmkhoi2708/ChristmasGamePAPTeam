/**
 * Nam's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * Nam is the quiet, unbothered "sigma" type: short lines, no exclamation marks.
 * `{best}` is replaced with the player's Aura Farm high score.
 */
export const NAM_STORY = {
  name: 'Nam',

  /** Shown when you talk to him outside the I Building. The last line offers the choice. */
  intro: [
    '...',
    'Aura is not given. It is farmed.',
    'Orbs show up anywhere. Click them before they fade. Every hit feeds the aura. Miss one, it fades. 30 seconds.',
    'Do not click the yapping. Sigmas do not yap.',
  ],
  introWithBest: 'Your best: {best}. Again.',
  choices: { yes: 'Farm', no: 'Later' },
  declined: 'Hm.',

  start: 'Lock in.',
  /** Bubble lines (he barely talks, so they show rarely). */
  combo: ['Hm.', 'Locked in.', 'Yeah.', 'Calm.'],
  yap: ['That was yapping.', 'Unserious.', '...no.'],
  /** Said when the aura reaches each tier (blue, purple, gold, max). */
  tiers: ['Warming up.', 'Now we are talking.', 'Golden.', 'Unbothered. Untouchable.'],
  lastSeconds: '10 seconds. Stay calm.',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'NPC', line: 'You are background. Farm more.' },
    { min: 5000, title: 'Lowkey Cool', line: 'Some aura. People are starting to notice.' },
    { min: 13000, title: 'Main Character', line: 'The plaza went quiet when you walked in. Respect.' },
    { min: 22000, title: 'Aura Lord', line: '...' },
  ],
};
