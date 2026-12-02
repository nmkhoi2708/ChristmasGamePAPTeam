/**
 * Chau's lines. `{best}` is replaced with the player's Christmas Postcards high score.
 * Voice (Khoi, 2026-12-02): not talkative, gentle. Short, soft lines, few exclamation marks.
 * She loves travelling. In Wow Week 26 she was moved to another team, but Zeref still helped her a lot.
 */
export const CHAU_STORY = {
  name: 'Chau',

  /** Shown when you talk to her by the main gate. The last line offers the choice. */
  intro: [
    'Hi, Zeref.',
    'I brought back some Christmas postcards from my trips. Do you want to guess where they are from?',
    'Click the map to drop a pin (click again to move it), then Enter or SEND. 20 seconds each.',
    'Six postcards. Closer is better... but no pressure.',
  ],
  introWithBest: 'Your best is {best}. One more trip?',
  choices: { yes: 'Take off', no: 'Later' },
  declined: "That's okay. I'll be here.",

  /** Said as each postcard is dealt. */
  deal: ['Here is the first one.', 'Next one.', 'I like this one.', 'This one was cold.', 'Almost done.', 'Last one.'],
  /** Said after each reveal, by how close you were. */
  reveal: {
    perfect: ['Right on it. Have you been there?', 'Oh... exactly there.'],
    close: ['So close. Same neighbourhood.', 'You were nearly there.'],
    near: ['The right region, at least.', 'Only a short flight off.'],
    far: ['Hmm... that is a long flight away.', 'Other side of the sea, I think.'],
    lost: ['A few connecting flights away...', 'A different continent. It happens.'],
  } as Record<string, string[]>,
  timeUp: 'Time is up... it flew away.',
  lastSeconds: '5 seconds left.',

  /** Final verdict by total score (max 6000). */
  ranks: [
    { min: 0, title: 'Tourist', line: 'Everyone starts somewhere. I can lend you a map.' },
    { min: 2000, title: 'Backpacker', line: 'Not bad. You would find the airport, at least.' },
    { min: 3500, title: 'Frequent Flyer', line: 'You know your way around. You can have the window seat.' },
    { min: 4800, title: 'Globetrotter', line: 'Where have you not been? ...Take me with you next time.' },
  ],
};
