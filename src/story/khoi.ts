/**
 * Khoi's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * Khoi is waiting outside the P Building canteen, and the Christmas dinner is literally falling from the sky.
 * `{best}` is replaced with the player's Feast Fall high score.
 */
export const KHOI_STORY = {
  name: 'Khoi',

  /** Shown when you talk to him in front of the P Building. The last line offers the choice. */
  intro: [
    "...you see that too, right? The canteen's Christmas dinner is falling out of the sky.",
    'Catch it on the plate. Drag it with the mouse, or use A/D or the arrow keys.',
    'Coal costs you a heart, burnt cookies cost points. Three hearts, 45 seconds.',
    'Catch 5 in a row for double points, 10 for triple. Dinner is on you.',
  ],
  introWithBest: 'Your best is {best}. Still hungry?',
  choices: { yes: 'Grab the plate', no: 'Later' },
  declined: "Fine. More pudding for me.",

  start: 'Plates up!',
  /** Bubble lines for combos (x2, x3). */
  combo: ['x2! Keep going.', 'x3! Feast mode.'],
  pudding: ['THE PUDDING!', 'Pudding secured.'],
  coal: ['Coal?? Who ordered coal.', 'Not edible.', 'Santa is mad at you.'],
  burnt: ['Burnt. Ew.', 'Who left the oven on.'],
  lastSeconds: '10 seconds, eat fast!',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Snack Taster', line: 'That was a snack, not a dinner.' },
    { min: 700, title: 'Hungry Elf', line: 'Decent plate. The elves would approve.' },
    { min: 1400, title: 'Feast Master', line: 'Okay, that is a proper Christmas dinner.' },
    { min: 2100, title: "Santa's Chef", line: 'Santa wants your number. Seriously.' },
  ],
};
