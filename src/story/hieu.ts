/**
 * Hieu's lines. Voice (Khoi, 2026-12-06): older than most of the team (younger than Zeref), a gym guy from the
 * J dorm. Swears casually with the team ("damn", "wtf", "what the hell", calls them clowns) but is warm and
 * respectful with Zeref, and blames himself when Zeref slips. Lines in English.
 * `{best}` is replaced with the player's Mirror Check high score.
 */
export const HIEU_STORY = {
  name: 'Hieu',

  /** Shown when you talk to him outside the J Building. The last line offers the choice. */
  intro: [
    'Zeref! Damn, perfect timing.',
    'These J floor clowns skipped arm day, leg day, every day. I need someone who actually listens.',
    'Mirror Check. I hit a pose, you copy it. Arrows or WASD: left and right flex, up double biceps, down mirror selfie.',
    'Every round I add one more pose. Mess up, you lose a heart. Three hearts. Just copy me, don\'t overthink it.',
  ],
  introWithBest: 'Your best: {best}. Not bad for a guy who lives in the library.',
  choices: { yes: 'Pump it', no: 'Later' },
  declined: "All good. The mirror's not going anywhere.",

  start: 'Watch me first.',
  /** Bubble while he shows the sequence. */
  watch: ['Watch.', 'Eyes on me.', 'One more. Watch.', 'Longer now. Focus.'],
  /** Bubble when it's Zeref's turn. */
  yourTurn: ['Your turn.', 'Go.', 'Copy that.', 'Show me.'],
  /** Bubble after a clean round. */
  good: ['Clean.', "That's it!", 'Look at those arms.', 'Damn, okay!', 'Light weight.'],
  /** Bubble after a wrong pose: he takes the blame (he's good to Zeref). */
  miss: ['Damn, my bad. I went too fast.', "Nah, that's on me. Again.", 'Close. Watch the arms.'],
  timeout: 'You froze. Breathe. Again.',
  /** Level 2 reminder at the start. */
  lv2: "Mirror mode. My left is your right. Don't let it mess with you.",
  perfect: 'WHAT THE HELL. Full set, no breaks. Respect, Zeref.',

  /** Final verdict by score. */
  ranks: [
    { min: 0, title: 'Noodle Arms', line: "Hey, everyone starts somewhere. I'll get you a protein shake." },
    { min: 2000, title: 'Gym Bro', line: "Okay, gym bro. Come to the J gym anytime, I'll spot you." },
    { min: 5000, title: 'Shredded', line: "Damn, Zeref. Who's been training you? ...Don't say Jimmy." },
    { min: 9000, title: 'Mirror King', line: "Mirror King. I'm taking a selfie with you right now. No arguing." },
  ],
};
