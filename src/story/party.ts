/**
 * Lines for the side quest "Last Class & Christmas Party" (legendary 1, game/partyQuest.ts).
 * Voices from Khoi's descriptions (2026-12-02, memory: character-voices). All lines in English.
 */
export const PARTY_STORY = {
  /** Extra choice labels in a person's talk. */
  planLabel: 'Plan a party',
  inviteLabel: 'Invite to party',

  /** Khoi at P: Zeref pitches the idea (narration first, then Khoi). */
  // Khoi: talkative, TikTok slang, 💔 😭, "wtf"/"wth", long ":)))))"
  plan: [
    '(You tell Khoi your idea: one last class for everyone you tutored, then a Christmas party. Your treat.)',
    'WAIT. a last class AND a party?? zeref you are so real for this 😭',
    "ok ok i'm in obviously. go invite everyone, i'll sort out the Auditorium :))))))",
    "once everyone says yes, meet us at the A Building. don't be late, teacher 💔",
  ],
  planDone: 'Khoi is in! Now invite everyone.',

  /** Each person's yes (keyed by NPC id). Khoi is invited by the plan talk. */
  invite: {
    // Jimmy: larps the pro lifter, "your mom" jokes, not rich
    jimmy: ['A party? Bro, I was born for parties. Warm-up sets at the door.', "I'm in. Your mom's in too. She told me."],
    // Huy: bold, mom jokes, 67, "are u down"
    huy: ['Last class and a party? Are u down? ...Wait, you asked me. Yes. Obviously.', "I'll bring 67 snacks. Your mom's bringing 68."],
    // Chinh: kind, chill, encouraging
    chinh: ["That sounds really nice. I'll be there!", "I'll bring my camera. Someone has to take the group photo."],
    // Duy: very chill, soft laughs
    duy: ['hehe. a party?', "sure. i'll come. hehe"],
    // Chi Anh (he): repeats phrases twice, "lay bo"
    chianh: ['Party? Party party! Lay bo!', "I'm coming. I'm coming. Jimmy Truong is coming too, Jimmy Truong."],
    // Duy (D): introverted, philosophical, dad jokes
    duyd: [
      'A last class. Then a party. Every ending is a beginning wearing a scarf.',
      "I'll come. I'll bring cookies. They are crumb-believably good.",
    ],
    // Nam: few words, no exclamation marks
    nam: ['...A party.', "I'll be there."],
    // Long: confident, chill, anime references
    long: ["A final class, then a Christmas party? That's a season finale.", "I'm in. Wouldn't miss the last episode."],
    // Kiet: polite, soft-spoken, apologetic
    kiet: [
      'Oh... a party. Everyone will be there?',
      "...Okay. I'll come. Sorry if I just stand near the back. Thank you for asking me, Zeref.",
    ],
    // Bach: kind, chill test ace
    bach: ['A last class with you? I am definitely coming.', "I'll even take notes. Old habits."],
    // Chau: quiet, gentle, soft short lines
    chau: ['Oh... you are inviting me?', "Thank you. I'll come."],
    // Quan: polite researcher
    quan: ["Thank you for the invitation, Zeref. I'll be there.", "I'll finish my report early. The data can wait one night."],
    // Hieu: swears with the team, warm and respectful with Zeref
    hieu: ['A party? Hell yes. For you, Zeref, anything.', "I'll drag the whole J floor there. Those clowns are coming whether they like it or not."],
  } as Record<string, string[]>,
  inviteYes: 'See you there',
  invited: '{name} is coming! ({n}/{total})',
  allInvited: 'Everyone said yes! Head to the A Building.',

  /** Prompt at the A Building door once everyone said yes. */
  partyPrompt: 'Start the last class',
  /** Same spot once the party is done: watch it again. */
  replayPrompt: 'Replay the last class & party',

  /** LastClassScene. */
  classTitle: 'THE A BUILDING · ZEREF\'S LAST CLASS',
  board: 'LAST CLASS:\nHOW TO SURVIVE VINUNI',
  boardParty: 'CLASS DISMISSED.\nMERRY CHRISTMAS!',
  // Zeref: emotional, hyped, short sentences, sometimes long explanations; "em có thương anh không", "em tệ"
  lesson: [
    'Okay, everyone sit down. Last class. For real this time.',
    'Lesson one. The library is open 24/7. That does NOT mean you live there. Sleep. Please.',
    'Lesson two. Eat dinner. With people. I will still pay, do not worry about that.',
    'Lesson three. When a freshman looks lost, you help them. Like you all helped me tonight. Every single one of you.',
    "That's it. That's the whole class. No homework. ...Okay, one homework: stay in touch. Em tệ if you don't.",
    'Class dismissed! ...Kidding. Nobody leaves. Party time, right here!',
  ],
  // Khoi
  partyKhoi: ['ok this is actually the best night ever 😭', 'someone tell Jimmy to stop doing pull-ups on the whiteboard :))))))'],
  // Chi Anh
  partyChianh: ['Merry Christmas! Merry Christmas!'],
  // Zeref
  partyZeref: [
    'Look at all of you. Wow Week feels like yesterday.',
    'Em có thương anh không? ...Yeah. I know.',
    'Merry Christmas, everyone. Thank you for my last class.',
  ],
};
