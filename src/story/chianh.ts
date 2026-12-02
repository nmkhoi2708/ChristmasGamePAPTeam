/**
 * Chi Anh's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * `{best}` is replaced with the player's total snowflakes in Gift Drop.
 */
export const CHIANH_STORY = {
  name: 'Chi Anh',

  /** Shown when you talk to him outside the T dorm. The last line offers the choice. */
  intro: [
    "Oh, hey. I hung my stocking up and the presents got stuck on the candy-cane ropes.",
    'Swipe across a rope to cut it and drop the gift into the stocking. Grab the snowflakes on the way.',
    '3 levels, 3 snowflakes each. R restarts a level if you mess it up.',
  ],
  introWithBest: 'You have {best}/9 snowflakes so far. Go for all of them?',
  choices: { yes: 'Cut!', no: 'Later' },
  declined: 'Okay. The gifts are not going anywhere. Literally.',

  /** Bubble lines. */
  start: ['Careful...', 'You got this.', 'Think first, cut second.'],
  flake: ['Snowflake!', 'Nice one!', 'Shiny!'],
  win: ['In the stocking!', 'Yesss!', 'Merry Christmas to me!'],
  fell: ['Noooo, my gift!', 'It fell...', 'Gone. Try again?'],
  icicle: ['It broke on the icicles!', 'Ouch, the wrapping...'],
  hook: 'The holly hook got it!',
  balloon: 'Up it goes!',

  /** Final verdict by rank (total snowflakes out of 9). */
  ranks: [
    { min: 0, title: 'Elf', line: 'Every gift counts. Even the ones without snowflakes.' },
    { min: 3, title: 'Helper', line: 'Not bad! Santa could use a hand like yours.' },
    { min: 6, title: "Santa's Pick", line: 'Clean cuts. My stocking has never been this full.' },
    { min: 9, title: 'North Star', line: 'All nine snowflakes?! Okay, you are officially the gift master.' },
  ],
};
