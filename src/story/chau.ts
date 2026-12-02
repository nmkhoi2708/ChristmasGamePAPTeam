/**
 * Chau's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * Chau loves travelling: she has a postcard from every Christmas she spent abroad.
 * `{best}` is replaced with the player's Christmas Postcards high score.
 */
export const CHAU_STORY = {
  name: 'Chau',

  /** Shown when you talk to her by the main gate. The last line offers the choice. */
  intro: [
    'Oh hi! Just back from a trip. I collect Christmas postcards from everywhere I travel.',
    "Bet you can't tell where they're from. I'll show you one, you drop a pin on the map.",
    'Click anywhere on the map to place your pin (click again to move it), then Enter or SEND. 20 seconds per card.',
    'The closer you land, the more points. Six postcards. Ready for takeoff?',
  ],
  introWithBest: 'Your best is {best}. Another trip?',
  choices: { yes: 'Take off', no: 'Later' },
  declined: "Okay! I'll be here, the shuttle's late anyway.",

  /** Said as each postcard is dealt. */
  deal: ['Here is the first one!', 'Next postcard!', 'Ooh, I love this one.', 'This one was cold.', 'Almost done!', 'Last one!'],
  /** Said after each reveal, by how close you were. */
  reveal: {
    perfect: ['Spot on! Have you been there?', 'Wow, right on top of it!'],
    close: ['So close! Same neighbourhood.', 'Nice, you were nearly there.'],
    near: ['Right region at least.', 'Not bad, a short flight off.'],
    far: ['Hmm, that is a long flight away.', 'Wrong side of the sea!'],
    lost: ['You would need a few connecting flights...', 'Totally different continent!'],
  } as Record<string, string[]>,
  timeUp: 'Time is up! The postcard flew away.',
  lastSeconds: '5 seconds, pick a spot!',

  /** Final verdict by total score (max 6000). */
  ranks: [
    { min: 0, title: 'Tourist', line: 'Everyone starts somewhere. Maybe start with a map!' },
    { min: 2000, title: 'Backpacker', line: 'Not bad! You could find your way to the airport, at least.' },
    { min: 3500, title: 'Frequent Flyer', line: 'You know your way around. Window seat is yours.' },
    { min: 4800, title: 'Globetrotter', line: 'Okay, where have you NOT been? Take me with you next time!' },
  ],
};
