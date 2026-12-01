/**
 * Chinh's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * `{best}` is replaced with the player's bird photo high score.
 */
export const CHINH_STORY = {
  name: 'Chinh',

  /** Shown when you talk to him outside the library. The last line offers the choice. */
  intro: [
    'Shh... the birds are out. First snow brings them all to the library roof garden.',
    "I'm making a bird album. Wanna borrow the camera? 40 seconds, 8 shots of film.",
    'Aim with the mouse or arrows, snap with click or Space. Centre the bird for a Perfect.',
  ],
  introWithBest: 'Your best album scored {best}. Rumour says a robin in a Santa hat lives up there...',
  choices: { yes: 'Snap!', no: 'Later' },
  declined: "Okay. Don't scare the birds on your way out.",

  /** Bubble lines after each photo, by quality. */
  shot: {
    perfect: ['PERFECT shot!', 'Frame that one!', 'Album cover!'],
    good: ['Nice!', 'Got it!', 'Not bad!'],
    blurry: ['Bit blurry...', 'Edge of the frame...', 'Hmm, wobbly.'],
    miss: ['Just snow...', 'Empty sky!', 'Where bird?'],
  },
  /** Said when the Santa robin flies in, and when you photograph it. */
  robinAppears: 'THE SANTA ROBIN!!',
  robinCaught: 'NO WAY. You got it!',
  lastShot: 'Last shot, make it count!',

  /** Final verdict by rank (album score). */
  ranks: [
    { min: 0, title: 'Tourist', line: 'Mostly sky and thumbs. We all start somewhere.' },
    { min: 800, title: 'Hobbyist', line: 'A few keepers! The magpies like you.' },
    { min: 1800, title: 'Nat Geo', line: 'This could go on the library wall. Seriously.' },
    { min: 3000, title: 'Bird Whisperer', line: "The birds pose for you. I'm retiring." },
  ],
};
