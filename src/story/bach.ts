/**
 * Bach's lines. PLACEHOLDER: Khoi will write the real story, so edit freely.
 * Bach is the class's test ace: always confident, treats everything like an exam.
 * `{best}` is replaced with the player's Block Exam high score.
 */
export const BACH_STORY = {
  name: 'Bach',

  /** Shown when you talk to him outside the F Building. The last line offers the choice. */
  intro: [
    'Hey. Tests? Easy. I have never failed one. So I made my own: the Block Exam.',
    'I hand you a blueprint, you rebuild it block by block. Igloo, Christmas tree, snowman. 30 seconds each.',
    'Pick a block with 1-6 (or click it), then click or drag on the grid. Right-click erases. Enter hands it in early for bonus points.',
    'Last question is closed-book: you only see the blueprint for 5 seconds. Good luck. You will need it.',
  ],
  introWithBest: 'Your best is {best}. Retake?',
  choices: { yes: 'Start exam', no: 'Later' },
  declined: 'Scared of a little test? Come back when you have studied.',

  /** Said as each build starts (igloo, tree, snowman). */
  builds: ['Question 1. Pens down, blocks up.', 'Question 2. Do not forget the star.', 'Final question. Closed-book. Look closely...'],
  memorised: 'Time is up for looking. Build it from memory.',
  /** Said after a hand-in, by grade. */
  graded: {
    'A+': ['Full marks. Okay, I am impressed.', 'Perfect. Are you copying me?'],
    A: ['Almost perfect. Almost.', 'Solid A.'],
    B: ['Not bad. Check your edges.', 'B. Respectable.'],
    C: ['Hmm. Average.', 'C. You can do better.'],
    D: ['That is... a shape.', 'D. Barely.'],
    F: ['Did you even read the question?', 'F. See me after class.'],
  } as Record<string, string[]>,
  lastSeconds: '10 seconds. Hand it in!',

  /** Final verdict by total score. */
  ranks: [
    { min: 0, title: 'Retake', line: 'You can retake it anytime. I will still be here. Winning.' },
    { min: 1500, title: 'Pass', line: 'A pass is a pass. Merry Christmas.' },
    { min: 3000, title: 'Honours', line: 'Clean builds. You might have studied after all.' },
    { min: 4500, title: 'Valedictorian', line: '...okay. Fine. You beat my exam. Just this once.' },
  ],
};
