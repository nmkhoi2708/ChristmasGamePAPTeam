/**
 * Lines for the second Duy, "Duy (D)", who hangs out at the D Building. Not the stadium Duy
 * (that one is src/story/duy.ts). PLACEHOLDER: Khoi will write the real story, so edit freely.
 * `{best}` is replaced with the player's Doodle Noel high score.
 */
export const DUYD_STORY = {
  name: 'Duy (D)',

  /** Shown when you talk to him outside the D Building. The last line offers the choice. */
  intro: [
    "Yo! Not the running Duy, the other one. The tall one. Help, the snowmen are coming for me!",
    'Each snowman has signs over its head. Draw that sign anywhere on screen and it pops off.',
    'Lines, curves, stars. Pop all its signs and it melts. 3 snowmen reach me and I am a snowman too. Hold them off for 60 seconds!',
  ],
  introWithBest: 'Your best is {best}. Beat it?',
  choices: { yes: 'Draw!', no: 'Later' },
  declined: 'Okay... I will just stand here. Very still. Like a snowman.',

  start: 'Here they come!',
  /** Bubble lines. */
  melt: ['Melted!', 'Nice!', 'Bye snowy!', 'Puddle!'],
  multi: ['Double melt!', 'Two at once?!', 'Combo!'],
  hit: ['Brrr! Cold hug!', 'Ow, frosty!', 'Get it off me!'],
  miss: ['That one is not on anyone...', 'Huh? Draw the signs!', "Nobody has that sign."],
  wave: ['More coming!', 'They are getting faster!', 'Stars now! Careful!'],
  lastSeconds: '10 seconds left, hold on!',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Snow Snack', line: 'I am basically a snowman now. Thanks anyway...' },
    { min: 2500, title: 'Doodler', line: 'Not bad! You drew a few of them right off the map.' },
    { min: 5000, title: 'Sketch Guard', line: 'Clean lines! Nobody got through without a fight.' },
    { min: 8000, title: 'North Pole Artist', line: 'They did not stand a chance. Frame that pencil.' },
  ],
};
