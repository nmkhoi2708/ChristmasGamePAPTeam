/**
 * Huy's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * `{best}` is replaced with the player's 6-7 high score.
 */
export const HUY_STORY = {
  name: 'Huy',

  /** Shown when you talk to him on the lakeside path. The last line offers the choice. */
  intro: [
    'Ayyy. Six... SEVEN. *hands go up and down*',
    'Lake froze over so I made my own sport. Ten seconds. Press 6, press 7, repeat.',
    "Gotta alternate though. Spam one key and it doesn't count. Hit 67 and you're him.",
  ],
  introWithBest: 'Your best is {best}. Not 67 yet. Run it back?',
  choices: { yes: '6 7!', no: 'Nah' },
  declined: "Fine. I'll be here. Doing this. *6 7*",

  /** Bubble lines when your count passes a milestone. */
  milestones: [
    { at: 6, line: 'SIX...' },
    { at: 7, line: 'SEVEN!!' },
    { at: 20, line: 'Okay okay!' },
    { at: 40, line: 'Hands are cooking' },
    { at: 60, line: 'Almost there!!' },
    { at: 67, line: 'SIX SEVENNN!!!' },
  ],
  /** When you break the combo by pressing the same key twice. */
  broke: ['Alternate bro!', 'That was the same key', '6 THEN 7', 'Combo gone...'],

  /** Final verdict by rank (count of correct presses in 10 seconds). */
  ranks: [
    { min: 0, title: 'Mid', line: 'Mid. Straight up mid. My grandma does more on a phone.' },
    { min: 30, title: '6-7', line: "Okay that's a solid 6-7. Like, a 6-7 out of 10." },
    { min: 50, title: 'Sigma', line: 'Sigma hands. So close to the number though.' },
    { min: 67, title: 'SIX SEVENNN', line: 'SIX SEVENNNNN!!! You are literally the meme now.' },
  ],
};
