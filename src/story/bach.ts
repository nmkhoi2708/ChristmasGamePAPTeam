/**
 * Bach's lines. Voice (Khoi, 2026-12-02): "similar to Chinh": kind, chill, good at tests.
 * Friendly test ace: treats things like an exam, but encouraging, never smug.
 * `{best}` is replaced with the player's Block Exam high score.
 */
export const BACH_STORY = {
  name: 'Bach',

  /** Shown when you talk to him outside the F Building. The last line offers the choice. */
  intro: [
    'Hey Zeref. I made a little test for fun. The Block Exam. Relax, it is open-book. Mostly.',
    'I hand you a blueprint, you rebuild it block by block. Igloo, Christmas tree, snowman. 45 seconds each.',
    'Pick a block with 1-6 (or click it), then click or drag on the grid. Right-click erases. Enter hands it in early for bonus points.',
    'Last question is closed-book: you only see the blueprint for 8 seconds. You will do fine.',
  ],
  introWithBest: 'Your best is {best}. Want a retake? No pressure.',
  choices: { yes: 'Start exam', no: 'Later' },
  declined: 'All good. The exam room is always open.',

  /** Said as each build starts (igloo, tree, snowman). */
  builds: ['Question 1. Pens down, blocks up.', 'Question 2. Do not forget the star.', 'Final question. Closed-book. Look closely...'],
  memorised: 'Time is up for looking. Build it from memory.',
  /** Said after a hand-in, by grade. */
  graded: {
    'A+': ['Full marks. Nice.', 'Perfect. Teach me sometime.'],
    A: ['Almost perfect.', 'Solid A.'],
    B: ['Not bad. Check the edges.', 'B. Respectable.'],
    C: ['Okay. Average. Next one will be better.', 'C. You are close.'],
    D: ['That is... a shape. It counts.', 'D. Still a pass.'],
    F: ['Happens to everyone. Read it again.', 'F. We can review it together.'],
  } as Record<string, string[]>,
  lastSeconds: '10 seconds. Hand it in when you are ready.',

  /** Final verdict by total score. */
  ranks: [
    { min: 0, title: 'Retake', line: 'Retake anytime. I will help you study.' },
    { min: 1200, title: 'Pass', line: 'A pass is a pass. Merry Christmas.' },
    { min: 2400, title: 'Honours', line: 'Clean builds. Honours, well earned.' },
    { min: 3600, title: 'Valedictorian', line: 'Valedictorian. Of course. You are Zeref.' },
  ],
};
