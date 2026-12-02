/**
 * Quan's lines. Voice (Khoi, 2026-12-02): he did not talk much in Wow Week, so a default, polite researcher voice.
 * Quan is the campus research ace: hypothesis, data, peer review, the whole thing.
 * `{best}` is replaced with the player's Snow Forecast high score.
 */
export const QUAN_STORY = {
  name: 'Quan',

  /** Shown when you talk to him in front of the S block. The last line offers the choice. */
  intro: [
    'Ah, Zeref. A fellow researcher. My question: how much snow will be on the ground on Christmas Eve?',
    'Pick a hypothesis, place 6 snow gauges on Dec 1-14, fit your model through the data, then forecast Dec 24.',
    'Drag the handles to fit. Click a dot to leave out a reading you do not trust. Set your error band with the band handle or +/-.',
    'Then the elves peer-review you. Three studies. Ready to publish?',
  ],
  introWithBest: 'Your best is {best}. Run another study?',
  choices: { yes: 'Start research', no: 'Later' },
  declined: 'No rush. Good research takes time.',

  /** Said as each study starts (gauge location comes from the study). */
  studies: [
    'Study 1. A nice clean field. Warm-up.',
    'Study 2. The car park. Watch out, the snowplows work here.',
    'Study 3. The riverside. Storms come and go here...',
  ],
  hypothesis: 'First: what is your hypothesis?',
  gauges: 'Now place your 6 gauges. Spread them out!',
  fit: 'Drag the handles to fit your model.',
  plowHint: 'Hmm, one reading looks suspicious... click a dot to leave it out.',
  forecast: 'Set your error band, then PUBLISH.',
  /** Study 3 (the curve): extrapolating a curve is risky. */
  forecastCurve: 'Careful: curves get wild far from the data. Maybe a wider band?',
  reveal: 'The fog lifts. Let us see the real data...',
  /** Said after the reviews, by how many accepted. */
  reviewed: [
    ['Rejected. Back to the lab.', 'Ouch. Reviewer 2 strikes again.'],
    ['Major revisions. We can fix this.', 'Hmm, mixed reviews.'],
    ['Minor revisions! Almost there.', 'Solid work.'],
    ['Accepted by all three! Publish it!', 'Flawless. Nature, here we come.'],
  ],

  /** Final verdict by total score. */
  ranks: [
    { min: 0, title: 'Freshman', line: 'Everyone starts somewhere. Read more papers.' },
    { min: 1000, title: 'Research Assistant', line: 'Not bad. You can help in my lab.' },
    { min: 1700, title: 'PhD', line: 'Proper science. I would cite you.' },
    { min: 2300, title: 'Nobel Laureate', line: '...okay, you might be better at this than me. Merry Christmas, Professor.' },
  ],
};
