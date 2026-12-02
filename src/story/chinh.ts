/**
 * Chinh's lines. `{best}` is replaced with the player's bird photo high score.
 * Voice (Khoi, 2026-12-02): kind, chill, good at tests too. Easygoing, encouraging, never harsh.
 */
export const CHINH_STORY = {
  name: 'Chinh',

  /** Shown when you talk to him outside the library. The last line offers the choice. */
  intro: [
    'Hey Zeref. Shh... the birds are out. First snow brings them all out round the I tower.',
    "I'm making a bird album. Want to borrow the camera? 40 seconds, 8 shots of film. Take your time.",
    'Aim with the mouse or arrows, snap with click or Space. Centre the bird for a Perfect.',
  ],
  introWithBest: 'Your best album scored {best}. Rumour says a robin in a Santa hat nests on the spire...',
  choices: { yes: 'Snap!', no: 'Later' },
  declined: 'All good. The birds will still be here.',

  /** Bubble lines after each photo, by quality. */
  shot: {
    perfect: ['PERFECT shot!', 'Frame that one!', 'Album cover!'],
    good: ['Nice!', 'Got it!', 'Not bad!'],
    blurry: ['Bit blurry, still cute.', 'Edge of the frame...', 'Almost, almost.'],
    miss: ['Just snow... happens.', 'Empty sky, no worries.', 'Next one.'],
  },
  /** Said when the Santa robin flies in, and when you photograph it. */
  robinAppears: 'THE SANTA ROBIN!!',
  robinCaught: 'NO WAY. You got it!',
  lastShot: 'Last shot, make it count!',

  /** Final verdict by rank (album score). */
  ranks: [
    { min: 0, title: 'Tourist', line: 'Mostly sky. Totally fine, we all start somewhere.' },
    { min: 800, title: 'Hobbyist', line: 'A few keepers! The magpies like you. Pass grade, easy.' },
    { min: 1800, title: 'Nat Geo', line: 'This could go on the library wall. Seriously.' },
    { min: 3000, title: 'Bird Whisperer', line: "Full marks. The birds pose for you. I'm retiring." },
  ],
};
