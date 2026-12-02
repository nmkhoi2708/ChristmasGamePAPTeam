/**
 * Long's lines. `{best}` is replaced with the player's Hype Night high score.
 * Voice (Khoi, 2026-12-02): very confident, loves anime, chill. Calm, cool, anime references.
 * He was the MC alongside Zeref at the S.CECS welcome day. Now he runs the Christmas market stage.
 */
export const LONG_STORY = {
  name: 'Long',

  /** Shown when you talk to him in front of the stage. The last line offers the choice. */
  intro: [
    'Zeref. Relax, I got the mic. This is my arc.',
    "Crowd's a little sleepy though. Every good episode needs a hype scene.",
    'Notes slide down three lanes. Hit them on the line with Left / Down / Right (or A S D, or tap the lane).',
    'Every hit pumps the Hype meter: lights, crowd, tree, fireworks. Miss and it cools off. 45 seconds. Easy.',
  ],
  introWithBest: 'Last time: {best}. Run it back. Sequel energy.',
  choices: { yes: "Let's go", no: 'Later' },
  declined: "All good. Stage isn't going anywhere.",

  start: 'Opening theme. Go.',
  /** Bubble lines every 10-note combo. */
  combo: ['Clean.', 'Main character energy.', 'Hands up.', 'Power up.', 'VinUni!!'],
  miss: ['Filler episode. Move on.', 'Stay with me.', 'Back on the beat.'],
  /** Said when the hype reaches each tier (warm, lively, rocking, max). */
  tiers: ['Lights on.', 'Now they are moving.', 'Light up the tree.', 'FINAL EPISODE. MERRY CHRISTMAS VINUNI!!'],
  lastSeconds: 'Last 10 seconds. Full power.',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Quiet Night', line: 'Every hero loses the first fight. Training arc, then we go again.' },
    { min: 15000, title: 'Jingle Jam', line: 'Front row was vibing. Not bad.' },
    { min: 35000, title: 'Crowd Pleaser', line: 'Whole market was singing. Told you. Easy.' },
    { min: 58000, title: 'Christmas Legend', line: 'Fireworks, snow, everything. That was a season finale.' },
  ],
};
