/**
 * Every line of the "Zeref's Last Lap" story (see game/zerefLore.ts for how it works).
 *
 * Each character's voice is from Khoi's descriptions (2026-12-02), noted above their lines.
 * Narration (the opening card, toasts, the quest log) is plain game text.
 * All lines are in English. Zeref is "he".
 *
 * Placeholders: {token} item name, {from} / {to} NPC names.
 */

export const ZEREF_STORY = {
  /** Shown once on the first visit, over the campus. Narration, not a character line. */
  opening: [
    'Christmas Eve, VinUni.',
    "It's Zeref's last Christmas on campus before he graduates.",
    'Back in Wow Week 26 he was the one who knew every building, every fact and every shortcut.',
    'Tonight the snow is falling, and everyone he tutored seems to need him one more time...',
  ],
  openingHint: 'Talk to people. Level 1 of their game gets you something to deliver and their polaroid, level 2 upgrades it. Q: quest log.',

  /** Act 1: the first talk with Chau at the gate (prepended to her usual lines). */
  // Chau (Khoi, 2026-12-02): quiet, gentle. Moved to another team during Wow Week, but Zeref still helped her a lot.
  chauCover: [
    'Oh... Zeref. Hi.',
    'Everyone is getting ready for a little Christmas show tonight. I think they need your help.',
    'Khoi is at the P Building. He has a list.',
    '...Even after I moved teams, you still helped me. So, um. Thank you. In advance.',
  ],
  /** Act 3: the first talk with Khoi at P: the "to-do list" (the four crews). */
  // Khoi (Khoi, 2026-12-02): talkative, TikTok slang, 💔 😭, "wtf"/"wth", long ":)))))". Deep late-night talks with Zeref.
  khoiList: [
    'ZEREF. perfect timing wth :))))))',
    'okay so everyone is prepping this Christmas show thing and lowkey nobody knows what they are doing 😭',
    "so... one last tutor session? for old times' sake? here's the list of who needs help 💔",
    "oh and if anyone hands you stuff just pass it on. don't ask questions. trust the process :)))))))",
  ],

  /** After an NPC's game reaches the medium rank, the next time Zeref is on campus. Narration toast. */
  gotToken: 'Level 1 cleared! {from} handed you: {token}. Take it to {to}!',
  gotGuidebook: 'Level 1 cleared! Chi Anh is wrapping something big... he says he will bring it to the stage himself.',

  /**
   * Said by the giver right after Zeref clears level 1 of their game: they hand over their item and say who it is
   * for (keyed by token id). Kiet's notebook is handed over inside his hunt lines, so it has none here.
   */
  handoff: {
    // Khoi: talkative, TikTok slang, 💔 😭, "wtf"/"wth", long ":)))))"
    banhchung: [
      'LEVEL 1 DONE?? ok you ate that :))))))))',
      "here, a banh chung box. take it to Quan at the S block, he's been running on zero sleep 😭",
      "don't open it. it's literally just food. trust 💔",
    ],
    // Quan: default, polite researcher
    report: [
      'Thanks, Zeref. That helped a lot.',
      "Could you take this field report to Chinh by the A Building? He needs to know when the snow stops.",
    ],
    // Chinh: kind, chill, encouraging
    robin: [
      'You got it! Nice work.',
      "Here, a print of the Santa Robin. Could you give it to Nam by the I Building? He'll know what it's for. No rush.",
    ],
    // Nam: few words, no exclamation marks
    shades: ['...Not bad.', 'Shades. For Long. On the stage.', 'Go.'],
    // Long: confident, chill, anime energy
    setlist: [
      'Clean run. You still got it, Zeref.',
      "Here's the setlist. Get it to Huy by the lake, he's running the crowd tonight.",
      'Main character move. Go.',
    ],
    // Huy: bold, mom jokes, 67, "are u down"
    stickers: [
      "W. Okay, you're him.",
      '67 sticker pack. Take it to Duy (D) at the D Building. Are u down?',
      'Your mom already said yes.',
    ],
    // Duy (D): introverted, weird, philosophical, dad jokes
    sketch: [
      '...You finished. Like a snowflake finishes falling.',
      'This sketch is for Bach, at the F Building. Do not look too closely. Or do. Meaning is a construct.',
      'I would make a joke about drawing, but I do not know where to draw the line.',
    ],
    // Bach: kind, chill test ace
    blueprint: [
      'Passed. Nicely done, Zeref.',
      'Could you take this stage blueprint to Jimmy at the K gym? He is doing the heavy lifting. Literally.',
    ],
    // Jimmy: larping show-off (not rich), mom jokes, taught Linear Algebra
    kitkat: [
      'Look at that form. I trained you well. Spiritually.',
      "Matcha KitKat. Take it to Hieu at the J dorm. Tell him it's from a professional.",
      'Your mom already had two.',
    ],
    // Hieu: swears with the team, warm and respectful with Zeref
    floorcard: [
      'Hell yeah, Zeref. You still got it.',
      'Here. The whole J floor signed this card. Took me a week to chase those clowns down for signatures.',
      "Take it to Duy at the stadium. Tell him if he loses it, it's burpees till New Year.",
    ],
    // Duy: very chill, soft "hehe"
    courier: ['Hehe. Nice.', "Can you take this bag to Chau at the main gate? It's sealed. I didn't look. Didn't care. Hehe."],
    // Chau: quiet, gentle
    postcard: [
      'Thank you, Zeref...',
      'Could you bring this postcard to Kiet, on the riverside walk behind J?',
      'He does not come out much. I think it would make him happy.',
    ],
    // Chi Anh: funny, repeats phrases, "lay bo"
    guidebook: [
      'Jimmy Truong, Jimmy Truong! You did it!',
      'Now go away, go away. I have something big to wrap. Lay bo.',
      "I'll bring it to the stage myself. Don't peek. Don't peek.",
    ],
  } as Record<string, string[]>,
  /** Talking to someone whose level 2 is still locked: who has their item. */
  level2Locked: '(Level 2 opens once you bring {name} the {token} from {from}.)',
  level2LockedChianh: '(Level 2 opens after {n} deliveries. Done so far: {done}.)',

  /** Talking to someone Zeref is carrying a delivery for. */
  deliverPrompt: 'You have something for {to}: {token}.',
  deliverChoices: { yes: 'Hand it over', no: 'Not yet' },
  delivered: 'Delivered the {token} to {to}.',
  /** The lore talk each delivery unlocks, keyed by the token id. Hints at the surprise; Zeref stays oblivious. */
  lore: {
    notebook: [
      "wait is that your notebook?? from Wow Week?? 😭",
      'can I borrow it real quick. I just need to check something. nothing suspicious. at all :))))))',
      'bro remember those 2am talks after the sessions... you were literally our therapist 💔',
    ],
    banhchung: [
      "Banh chung from Khoi? Thank you. That's tonight's fuel.",
      'I am finishing a report. Snow forecast for this evening. Someone needs it for... timing.',
      'You once told us to always check the source. I still do. Every time.',
    ],
    report: [
      "Quan's forecast? Thanks, Zeref. Now I know when the snow stops.",
      'I need the light right for... some photos. Nothing big. Probably.',
      "You always checked on us before tests in Wow Week. It's nice to help you back, even a little.",
    ],
    robin: [
      '...',
      'Good photo. It is the cover.',
      'Of what. You will see.',
    ],
    shades: [
      "Nam's shades? ...Perfect. An MC needs a look.",
      'Remember the S.CECS welcome day? You and me on the mic. We carried that whole hall.',
      "Tonight's show is a sequel. Don't worry about it. You'll see.",
    ],
    setlist: [
      "Long's setlist? Bet. I'm running the crowd tonight. Leader of the front row.",
      "Chant's already decided. Six... SEVEN. Every song. Are u down?",
      "Don't ask what the show is for. Your mom asked too. She's coming.",
    ],
    stickers: [
      '...oh. Zeref. *hides a big rolled-up banner behind his back*',
      'This? A banner. For nothing. Is anything really for something?',
      "Thanks for the stickers. I'd tell you a joke about paper, but it's tearable.",
    ],
    sketch: [
      "Duy (D)'s banner sketch? Thanks, Zeref. I can turn this into a proper frame.",
      'Measure twice, build once. Like checking your answers before handing in.',
      'You taught us that in Wow Week, actually.',
    ],
    blueprint: [
      'A stage blueprint? Say less. Someone has to lift the truss, and that someone is a professional.',
      "Remember Wow Week? You taught me Linear Algebra. I still don't get eigenvalues, but I get this.",
      "This truss is basically a matrix. I'm basically a transformation. Your mom would be proud.",
    ],
    // Hieu (Khoi, 2026-12-06): swears with the team, good to Zeref.
    kitkat: [
      "Matcha KitKat? From Jimmy? That clown said he'd bring it himself. Lazy ass.",
      "Thanks, Zeref. Seriously. You're the only one who actually shows up.",
      "Back in Wow Week you carried the whole team and still checked if we'd eaten. Don't think I forgot that.",
    ],
    floorcard: [
      'A card from the J floor? Hehe. Thanks.',
      "I'm supposed to carry a bag across campus later. Don't know what's in it. Don't really care. Hehe.",
    ],
    courier: ['Oh. The bag.', 'Please do not open it... It is nothing. Just letters.', 'Thank you, Zeref.'],
    // Kiet (Khoi, 2026-12-02): introvert, polite, short and a bit apologetic.
    postcard: [
      '...a postcard? For me?',
      'Everyone signed it. Even people I have never really talked to... "See you at the stage."',
      'Sorry. I just need a minute. ...Thank you, Zeref.',
    ],
  } as Record<string, string[]>,
  crewDone: 'The {crew} is done! Everyone seems weirdly busy...',

  /** Kiet, once every crew is done (he joins the finale crowd). */
  // Kiet (Khoi, 2026-12-02): introvert, polite, short and a bit apologetic.
  kietAsk: [
    'Oh... hi, Zeref. Everyone is going to the stage tonight, right?',
    'Crowds are a lot for me. I was going to stay here by the river.',
    '...but if you think I should come, I could stand at the back. Maybe.',
  ],
  kietChoices: { yes: 'Come with me', no: 'Never mind' },
  kietYes: 'Kiet will come to the show!',

  /** Long, once the finale is ready. */
  // Long (Khoi, 2026-12-02): very confident, anime fan, chill. MC with Zeref at the S.CECS welcome day.
  longFinale: [
    "Zeref. You're right on time.",
    "I need a co-MC for the last act. Like the S.CECS welcome day. Final episode, you and me.",
  ],
  longFinaleChoices: { yes: 'Go on stage', no: 'Not yet' },
  /** Tab on Long's talk once the finale has played: run the show again. */
  longReplayLabel: 'Replay the show',
  /** Long, before the finale is ready but after the to-do list (a nudge). */
  longNotYet: "Stage isn't ready yet. Keep helping everyone. Trust me.",

  /** Hidden spots and secrets. */
  secretPrompt: 'Look closer',
  secretFound: 'Hidden spot found!',
  quizPrompt: "Zeref's last tutor session",
  quizLocked: 'Find {n} more hidden spots first.',

  /** The finale (FinaleScene). */
  finale: {
    callUp: [
      'VinUni. Can I get some noise?',
      "Tonight's last act needs its main character. Get up here, Zeref.",
    ],
    banner: 'THANK YOU, ZEREF',
    reveal: [
      "okay okay OKAY. surprise?? 😭😭",
      'the Christmas show was for YOU the whole time. everything you carried around today? that was your gift wtf :))))))))',
      "you looked after all of us in Wow Week. the sessions, the dinners, the 2am talks. so it's our turn now 💔",
    ],
    gift: [
      'Okay, okay! Special delivery, special delivery!',
      'Wrapped it myself. Took three tries. Lay bo. Open it, open it!',
    ],
    // Zeref (Khoi, 2026-12-02): emotional, responsible, wins every award; hyped, short sentences, sometimes a long
    // explanation; says "em có thương anh không" and "em tệ"; always took the team out to dinner.
    reply: [
      'Wait. WAIT. This is for me?',
      'I carried half of this across campus myself and had no idea. Em tệ. All of you. Em tệ.',
      'Wow Week was the most tiring week of my life. Every session, every late night, every dinner after... I would do all of it again. Every single one.',
      "I'm graduating, okay, but I'm not done buying you dinner.",
      'One question. Em có thương anh không?',
      '...Yeah. I can tell. Thank you, everyone.',
    ],
    /** Credits: [role, names]. PLACEHOLDER: the team's real names and roles. */
    credits: [
      ['Wow Week 26 Publicity Team', '[team member names]'],
      ['Team leader', 'Zeref'],
      ['Game', '[credits coming soon]'],
    ] as [string, string][],
    closing: 'Thank you, Zeref, for showing us VinUni.',
  },
};

/** Zeref's last tutor session (epic 4): the freshmen quiz him on the facts he finds at the hidden spots. */
export const QUIZ: { q: string; options: string[]; answer: number }[] = [
  { q: 'How tall is the I Building tower?', options: ['72 m', '108 m', '150 m'], answer: 1 },
  { q: 'What stands at the fountain?', options: ['An Apollo statue', 'A clock tower', 'A reindeer'], answer: 0 },
  { q: 'What is on top of the library (A Building)?', options: ['A helipad', 'A swimming pool', 'A roof garden'], answer: 2 },
  { q: 'About how many people fit in the Auditorium?', options: ['1,500', '300', '5,000'], answer: 0 },
  { q: 'What shape is the main gate?', options: ['A pagoda', 'A triumphal arch', 'A dome'], answer: 1 },
];
export const QUIZ_PASS = 4;
