/**
 * Long's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * Long is the MC on the Christmas market stage north of the fountain: loud, warm, all hype.
 * `{best}` is replaced with the player's Hype Night high score.
 */
export const LONG_STORY = {
  name: 'Long',

  /** Shown when you talk to him in front of the stage. The last line offers the choice. */
  intro: [
    'Yooo! Welcome to the VinUni Christmas Market!',
    'Problem is, the crowd is kinda sleepy tonight. We gotta wake them up.',
    'Notes slide down three lanes. Hit them right on the line with Left / Down / Right (or A S D, or tap the lane).',
    'Every hit pumps the Hype meter: lights, crowd, tree, fireworks. Misses and it cools off. 45 seconds. Ready?',
  ],
  introWithBest: 'Last time you got {best}. Run it back?',
  choices: { yes: "Let's go!", no: 'Later' },
  declined: 'No worries, the stage is open all night!',

  start: 'Make some noise!',
  /** Bubble lines every 10-note combo. */
  combo: ['Yeah!', 'Keep it going!', 'Hands up!', 'Louder!', 'VinUni!!'],
  miss: ['Oops, stay with me!', 'Shake it off!', 'Back on the beat!'],
  /** Said when the hype reaches each tier (warm, lively, rocking, max). */
  tiers: ['Lights on!', 'Now they are moving!', 'Light up the tree!', 'MERRY CHRISTMAS VINUNI!!'],
  lastSeconds: 'Last 10 seconds, everything you got!',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Quiet Night', line: 'Hey, a quiet night is still a Christmas night. Come back and we go again.' },
    { min: 15000, title: 'Jingle Jam', line: 'The front row was vibing! Not bad at all.' },
    { min: 35000, title: 'Crowd Pleaser', line: 'Did you hear them? The whole market was singing!' },
    { min: 58000, title: 'Christmas Legend', line: 'Fireworks, snow, the works. You ARE Christmas.' },
  ],
};
