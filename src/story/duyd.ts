/**
 * Lines for the second Duy, "Duy (D)", who hangs out at the D Building. Not the stadium Duy
 * (that one is src/story/duy.ts). `{best}` is replaced with the player's Doodle Noel high score.
 * Voice (Khoi, 2026-12-02): introverted, a bit weird, very philosophical, dad jokes.
 */
export const DUYD_STORY = {
  name: 'Duy (D)',

  /** Shown when you talk to him outside the D Building. The last line offers the choice. */
  intro: [
    '...Zeref. Have you ever wondered if a snowman knows it is temporary?',
    'Anyway. They are coming for me. Each one has signs over its head. Draw that sign anywhere and it pops off.',
    'Lines, curves, stars. Pop all its signs and it melts. If 3 reach me, I become one of them. 60 seconds.',
  ],
  introWithBest: 'Your best is {best}. Is a record still a record if nobody beats it?',
  choices: { yes: 'Draw!', no: 'Later' },
  declined: 'Okay. I will stand here. Very still. Like a snowman. Becoming one, maybe.',

  start: 'Here they come. As all things do.',
  /** Bubble lines. */
  melt: ['Melted.', 'Water again. The cycle.', 'Bye, snowy.', 'Puddle.'],
  multi: ['Double melt.', 'Two at once. Snow way.', 'Combo.'],
  hit: ['Brrr. Cold hug.', 'Frostbite. I am bitten.', 'Get it off me.'],
  miss: ['That sign belongs to no one.', 'Huh. Draw the signs.', 'Nobody has that sign. Like my dad jokes.'],
  wave: ['More coming.', 'They are getting faster. Snow-mentum.', 'Stars now. Careful.'],
  lastSeconds: '10 seconds. Time is a construct. Hold on anyway.',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Snow Snack', line: 'I am a snowman now. Honestly, it is peaceful.' },
    { min: 2500, title: 'Doodler', line: 'Not bad. You drew a few of them right out of existence.' },
    { min: 5000, title: 'Sketch Guard', line: 'Clean lines. Nobody got through. Ice work.' },
    { min: 8000, title: 'North Pole Artist', line: 'They never stood a chance. Neither did gravity, probably.' },
  ],
};
