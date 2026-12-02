/**
 * Jimmy's lines. `{best}` is replaced with the player's bench press high score.
 * Voice (Khoi, 2026-12-02): loves to larp and show off (acts like a pro lifter / big shot), but he is NOT rich,
 * so no money flexes. Tells "your mom" jokes. Zeref tutored him in Linear Algebra during Wow Week 26.
 */
export const JIMMY_STORY = {
  name: 'Jimmy',

  /** Shown when you talk to him in front of the K Building. The last line offers the choice. */
  intro: [
    'Ah. Zeref. Welcome to my gym. I mean, the K Building. But spiritually, my gym.',
    "Professional lifter here. Off-season. Don't ask which competition.",
    'Ten reps. Hit the gold zone. Grab the matcha KitKats, never the chocolate ones.',
  ],
  introWithBest: 'Your PR is {best}. Your mom lifts more. Again?',
  choices: { yes: "Let's lift", no: 'Later' },
  declined: "Skipping chest day? That's what your mom said too.",

  /** Quick shout after every press. */
  reactions: {
    excellent: ['LIGHT WEIGHT!', 'That one was competition grade.', 'Coach Jimmy approves.', 'Clean. Textbook. My textbook.'],
    good: ['Solid.', 'Not bad, rookie.', 'Okay, I see you.'],
    normal: ['Your mom pushes harder than that.', 'Warm-up rep. I hope.', 'Push harder!'],
    bad: ["I got it, I got it!", 'Bro... I had to spot that.', 'Your mom called. She wants her form back.'],
    matcha: ['Matcha! Pro athlete fuel.', 'Green tea gains!'],
    choco: ['Chocolate? Cheat meal, bro.', 'No discipline...'],
  },

  /** Final verdict by rank. */
  ranks: [
    { min: 0, title: 'Elf', line: "Even your mom out-benches you. And she's never been to K." },
    { min: 500, title: 'Reindeer', line: 'Respectable. You can be my training partner. Unpaid.' },
    { min: 1100, title: "Santa's Spotter", line: 'Okay, okay. I would let you spot me at a real competition.' },
    { min: 1700, title: 'Santa', line: 'Bro... are YOU the professional? ...Asking for a friend.' },
  ],
  failedOut: 'Three fails. I racked it for you. You owe me a protein shake.',
};
