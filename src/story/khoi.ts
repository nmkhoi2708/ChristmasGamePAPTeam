/**
 * Khoi's lines. `{best}` is replaced with the player's Feast Fall high score.
 * Voice (Khoi, 2026-12-02): talkative, lots of TikTok slang, 💔 and 😭 everywhere, says "wtf" / "wth",
 * long ":))))))". He and Zeref had a lot of deep late-night talks during Wow Week 26.
 * Khoi is waiting outside the P Building canteen, and the Christmas dinner is literally falling from the sky.
 */
export const KHOI_STORY = {
  name: 'Khoi',

  /** Shown when you talk to him in front of the P Building. The last line offers the choice. */
  intro: [
    "wth... Zeref you see this too right?? the canteen's Christmas dinner is literally falling out of the sky 😭",
    'catch it on the plate. drag it with the mouse, or A/D, or the arrow keys :))))))',
    'coal = you lose a heart, burnt cookies = you lose points. 3 hearts, 45 seconds. no cap',
    '5 in a row is x2, 10 in a row is x3. lock in bro 💔',
  ],
  introWithBest: 'your best is {best}. we going again?? :)))))))',
  choices: { yes: 'Grab the plate', no: 'Later' },
  declined: 'nah fr?? 💔 more pudding for me then',

  start: 'plates up!!',
  /** Bubble lines for combos (x2, x3). */
  combo: ['x2 it\'s giving chef', 'x3 ATE. no crumbs'],
  pudding: ['THE PUDDING 😭', 'pudding secured fr'],
  coal: ['wtf who ordered coal', 'not edible bro 💔', 'Santa is mad at you :)))'],
  burnt: ['burnt. ew 😭', 'wth who left the oven on'],
  lastSeconds: '10 seconds EAT FAST',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Snack Taster', line: 'bro that was a snack not a dinner 💔' },
    { min: 700, title: 'Hungry Elf', line: 'okay decent plate. the elves would approve :))))' },
    { min: 1400, title: 'Feast Master', line: "now THAT's a Christmas dinner. you ate. literally" },
    { min: 2100, title: "Santa's Chef", line: 'wtf. Santa wants your number. no cap 😭' },
  ],
};
