/**
 * Friendship side quest lines (legendary 2, game/friendship.ts): one line per person when Zeref gives them a
 * present, and the Evening Dinner (scenes/DinnerScene.ts). Voices from Khoi's descriptions (memory:
 * character-voices). All lines in English.
 */
export const FRIEND_STORY = {
  giftLabel: 'Give a present',
  giftYes: "You're welcome",
  /** The present's thank-you, keyed by NPC id. */
  gift: {
    // Jimmy: larps the pro lifter, "your mom" jokes, not rich
    jimmy: "A present? For me? Bro, I'm gonna bench it first. Then open it. Thanks, Zeref.",
    // Huy: bold, mom jokes, 67, "are u down"
    huy: "Yo, a present? W. My mom's gonna be jealous. Your mom too.",
    // Chinh: kind, chill, encouraging
    chinh: "Oh, you didn't have to! Thank you, Zeref. This really made my day.",
    // Duy: very chill, soft laughs
    duy: 'hehe. for me? thanks. hehe',
    // Chi Anh (he): repeats phrases twice, "lay bo"
    chianh: 'A present! A present! Lay bo, thank you, thank you!',
    // Duy (D): introverted, philosophical, dad jokes
    duyd: 'A gift is just a box until someone cares. Then it is a present. ...I care. Thank you.',
    // Nam: few words, no exclamation marks
    nam: '...Thanks. Appreciate it.',
    // Long: confident, chill, anime references
    long: "A gift from the main character himself? This is a filler episode I'll actually rewatch. Thanks.",
    // Kiet: polite, soft-spoken, apologetic
    kiet: "Oh... for me? You didn't have to. Sorry, I don't have anything for you. Thank you, Zeref.",
    // Bach: kind, chill test ace
    bach: 'For me? That is really kind. Thank you, Zeref.',
    // Chau: quiet, gentle, soft short lines
    chau: 'Oh... thank you. I will keep it.',
    // Quan: polite researcher
    quan: "Thank you, Zeref. I'll note this down as the best data point of the day.",
    // Khoi: talkative, TikTok slang, 💔 😭, "wtf"/"wth", long ":)))))"
    khoi: 'WAIT a present?? wth zeref you are actually so real 😭😭 thank you :))))))',
    // Hieu: swears with the team, warm and respectful with Zeref
    hieu: "A present? Damn, Zeref. You didn't have to. ...I'm keeping this forever. Don't tell the others.",
  } as Record<string, string>,
  giftFull: '(You are already the best of friends.)',
  foundPresent: 'Found a present! ({n} in your bag)',

  /** At the E Building once everyone is at 50 friendship. */
  dinnerPrompt: 'Have dinner together',
  /** Same spot once the dinner is done: have it again. */
  replayPrompt: 'Replay the evening dinner',
  dinnerTitle: 'THE E BUILDING CANTEEN · EVENING DINNER',
  // Zeref: emotional, hyped, short sentences; took the team to dinner many times; "em có thương anh không", "em tệ"
  dinnerOpen: [
    'Okay. Everyone sit. Dinner is on me tonight.',
    'Do not argue. I always pay. That is the rule. It was the rule in Wow Week, it is the rule now.',
  ],
  // a few people around the table
  dinnerTalk: [
    { who: 'jimmy', line: "Zeref, can I get a second plate? It's for the gains. Not for me. For the gains." },
    { who: 'chianh', line: 'This is so good. This is so good. Lay bo!' },
    { who: 'long', line: 'Everyone at one table. This is the scene in the anime where the music gets soft.' },
    { who: 'hieu', line: "Zeref paying again? Damn. Next one's on me. I mean it this time." },
    { who: 'khoi', line: 'ok who is crying. not me. definitely not me 😭💔' },
  ],
  dinnerClose: [
    'You know what I will miss? Not the awards. This. All of you at one table, talking too loud.',
    'Em có thương anh không? ...Yeah. Eat. Your food is getting cold. Em tệ.',
  ],
};
