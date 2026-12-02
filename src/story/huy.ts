/**
 * Huy's lines. `{best}` is replaced with the player's 6-7 high score.
 * Voice (Khoi, 2026-12-02): bold, spams mom jokes and "67", natural leader. Habits: mom jokes, "are u down".
 */
export const HUY_STORY = {
  name: 'Huy',

  /** Shown when you talk to him on the lakeside path. The last line offers the choice. */
  intro: [
    'ZEREF. Six... SEVEN. *hands go up and down*',
    'Lake froze, so I made my own sport. Ten seconds. Press 6, press 7, repeat. Are u down?',
    "Gotta alternate. Spam one key and it doesn't count. Your mom alternates better than that. Hit 67 and you're him.",
  ],
  introWithBest: 'Your best is {best}. Not 67 yet. Are u down to run it back?',
  choices: { yes: '6 7!', no: 'Nah' },
  declined: "Not down? Your mom was down. *6 7*",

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
  broke: ['Alternate bro!', 'Same key. Your mom does that.', '6 THEN 7', 'Combo gone...'],

  /** Final verdict by rank (count of correct presses in 10 seconds). */
  ranks: [
    { min: 0, title: 'Mid', line: "Mid. Straight up mid. Your mom does more on her phone." },
    { min: 30, title: '6-7', line: "Okay that's a solid 6-7. Like, a 6-7 out of 10." },
    { min: 50, title: 'Sigma', line: 'Sigma hands. So close to the number though.' },
    { min: 67, title: 'SIX SEVENNN', line: 'SIX SEVENNNNN!!! You are literally the meme now.' },
  ],
};
