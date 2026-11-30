/**
 * Jimmy's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * `{best}` is replaced with the player's bench press high score.
 */
export const JIMMY_STORY = {
  name: 'Jimmy',

  /** Shown when you talk to him in front of the K Building. The last line offers the choice. */
  intro: [
    'Yo. You see these arms? Custom made. Same as my watch.',
    'My bench at home is gold-plated. The one in K is... fine, I guess.',
    'Ten reps. Hit the gold zone. Grab the matcha KitKats, never the chocolate ones.',
  ],
  introWithBest: 'Your PR is {best}. Cute. Wanna try again?',
  choices: { yes: "Let's lift", no: 'Later' },
  declined: 'Come back when your wallet AND your chest are bigger.',

  /** Quick shout after every press. */
  reactions: {
    excellent: ['LIGHT WEIGHT!', 'That rep was worth a Rolex.', 'Now THAT is premium.', 'Clean. Like my Lambo.'],
    good: ['Solid.', 'Not bad, for a broke guy.', 'Okay, I see you.'],
    normal: ['My personal chef lifts more.', 'Meh. Economy class rep.', 'Push harder!'],
    bad: ["I got it, I got it!", 'Bro... I had to spot that.', 'That one cost you.'],
    matcha: ['Matcha! Imported, of course.', 'Green tea gains!'],
    choco: ['Chocolate? Cheat meal, bro.', 'No discipline...'],
  },

  /** Final verdict by rank. */
  ranks: [
    { min: 0, title: 'Elf', line: 'Even my butler out-benches you.' },
    { min: 500, title: 'Reindeer', line: 'Respectable. You can carry my shopping bags.' },
    { min: 1100, title: "Santa's Spotter", line: 'Okay, okay. You can train at my private gym.' },
    { min: 1700, title: 'Santa', line: 'Bro... you are richer in muscle than I am in money.' },
  ],
  failedOut: 'Three fails. I racked it for you. You owe me a protein shake.',
};
