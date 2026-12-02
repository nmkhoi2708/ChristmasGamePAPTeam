/**
 * Chi Anh's lines. `{best}` is replaced with the player's total snowflakes in Gift Drop.
 * Voice (Khoi, 2026-12-02): funny, repeats a phrase twice ("Jimmy Truong, Jimmy Truong"), says "lay bo".
 * He is the one wrapping the team's guidebook for Zeref.
 */
export const CHIANH_STORY = {
  name: 'Chi Anh',

  /** Shown when you talk to him outside the T dorm. The last line offers the choice. */
  intro: [
    'Zeref! Zeref! Perfect, perfect. I need help, I need help.',
    'I hung my stocking up and the presents got stuck on the candy-cane ropes. Lay bo.',
    'Swipe across a rope to cut it and drop the gift into the stocking. Grab the snowflakes on the way.',
    '3 levels, 3 snowflakes each. R restarts a level if you mess it up. Mess up, mess up. It happens.',
  ],
  introWithBest: 'You have {best}/9 snowflakes. Nine, nine. Go for all of them?',
  choices: { yes: 'Cut!', no: 'Later' },
  declined: 'Okay, okay. The gifts are not going anywhere. Literally, literally.',

  /** Bubble lines. */
  start: ['Careful, careful...', 'You got this, you got this.', 'Think first, cut second.'],
  flake: ['Snowflake, snowflake!', 'Nice one!', 'Shiny, shiny!'],
  win: ['In the stocking!', 'Yesss, yesss!', 'Merry Christmas to me!'],
  fell: ['Noooo, my gift!', 'Lay bo... it fell.', 'Gone, gone. Try again?'],
  icicle: ['It broke on the icicles! Lay bo!', 'Ouch, the wrapping, the wrapping...'],
  hook: 'The holly hook got it!',
  balloon: 'Up it goes!',

  /** Final verdict by rank (total snowflakes out of 9). */
  ranks: [
    { min: 0, title: 'Elf', line: 'Every gift counts, every gift counts. Even without snowflakes.' },
    { min: 3, title: 'Helper', line: 'Not bad, not bad! Santa could use a hand like yours.' },
    { min: 6, title: "Santa's Pick", line: 'Clean cuts. My stocking has never been this full. Lay bo.' },
    { min: 9, title: 'North Star', line: 'All nine?! Gift master, gift master. Jimmy Truong could never.' },
  ],
};
