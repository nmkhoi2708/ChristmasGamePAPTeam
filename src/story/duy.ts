/**
 * Duy's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * `{best}` is replaced with the player's Snowman Dash high score.
 */
export const DUY_STORY = {
  name: 'Duy',

  /** Shown when you talk to him at the stadium. The last line offers the choice. */
  intro: [
    'Bleh. *tongue out* Somebody built snowmen all over my running track.',
    "30 seconds. Grab every point on the track. Up/Down to switch lanes, Space to hop the small snowmen.",
    "Tall ones you can't jump, go round them. Crash into one and you slow right down, so less points.",
  ],
  introWithBest: 'Your best is {best}. Think you can get an A this time?',
  choices: { yes: 'Run!', no: 'Later' },
  declined: "Alright. I'll keep warming up. *jogs on the spot*",

  /** Bubble lines when you crash into a snowman. */
  hit: ['Ouch!', 'Snowface!', 'Eyes on the track!', 'Bonk!', 'Who put that there??'],
  /** Bubble lines when your combo multiplier goes up. */
  combo: ['Nice streak!', "Now you're running!", 'Speed demon!', 'Keep it going!'],
  /** Said when a gold star shows up. */
  star: 'Gold star! Jump for it!',
  lastSeconds: 'Last 5 seconds, SPRINT!',

  /** Final verdict by grade (score thresholds are set in the scene after playtesting). */
  grades: [
    { grade: 'F', title: 'Snowed In', line: 'Bro you hugged every snowman. Retake next semester.' },
    { grade: 'D', title: 'Jogger', line: 'A pass is a pass. Barely.' },
    { grade: 'C', title: 'Sprinter', line: "Decent! Now stop crashing and you're there." },
    { grade: 'B', title: 'Track Star', line: 'Clean running. One more push for the A.' },
    { grade: 'A', title: 'Snow Bolt', line: 'A!! Okay you can have my spot on the team.' },
  ],
};
