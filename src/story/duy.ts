/**
 * Duy's lines. `{best}` is replaced with the player's Snowman Dash high score.
 * Voice (Khoi, 2026-12-02): very chill, doesn't care too much about anything. Laughs a lot, but softly ("hehe").
 */
export const DUY_STORY = {
  name: 'Duy',

  /** Shown when you talk to him at the stadium. The last line offers the choice. */
  intro: [
    'Oh, Zeref. Hehe. Somebody built snowmen all over the running track. Whatever.',
    "30 seconds. Grab the points. Up/Down to switch lanes, Space to hop the small snowmen.",
    "Tall ones you can't jump, just go round. Crash and you slow down. No big deal. Hehe.",
  ],
  introWithBest: 'Your best is {best}. Wanna try for an A? Or not. Up to you.',
  choices: { yes: 'Run!', no: 'Later' },
  declined: "Sure. I'll be here. *jogs on the spot, kind of*",

  /** Bubble lines when you crash into a snowman. */
  hit: ['Hehe. Bonk.', 'Snowface.', 'Oops. Whatever.', 'Bonk.', 'He was standing there.'],
  /** Bubble lines when your combo multiplier goes up. */
  combo: ['Nice.', 'Okay, running.', 'Hehe, fast.', 'Keep going, I guess.'],
  /** Said when a gold star shows up. */
  star: 'Gold star. Jump, maybe.',
  lastSeconds: 'Last 5 seconds. Sprint if you want.',

  /** Final verdict by grade (score thresholds are set in the scene after playtesting). */
  grades: [
    { grade: 'F', title: 'Snowed In', line: 'Hehe. You hugged every snowman. It\'s fine.' },
    { grade: 'D', title: 'Jogger', line: 'A pass is a pass. Hehe.' },
    { grade: 'C', title: 'Sprinter', line: 'Decent. Crash less and you\'re there. Or don\'t.' },
    { grade: 'B', title: 'Track Star', line: 'Clean running. A is right there. No pressure.' },
    { grade: 'A', title: 'Snow Bolt', line: 'An A. Hehe. Okay, that was actually cool.' },
  ],
};
