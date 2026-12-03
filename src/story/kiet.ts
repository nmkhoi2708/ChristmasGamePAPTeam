/**
 * Kiet's lines. Voice (Khoi, 2026-12-02): introvert, polite (never rude or overly familiar), short, a bit apologetic.
 * In the Zeref story he also had Zeref's old Wow Week notebook in his bag; it turns up when everything is found. He hides on the riverside walk behind the J dorm.
 * His "game" is the Lost & Found hunt on the campus map (see game/kietHunt.ts): no timer, you pick his
 * things up whenever you pass them, even while playing everyone else's games.
 * Placeholders: {n} found so far, {total} items, {place} a building near a missing item,
 * {item} the item's name, {count} hunts finished.
 * In hints {place} reads like "north-east of the A Building" (side + closest building or landmark).
 */
export const KIET_STORY = {
  name: 'Kiet',

  /** First meeting. The last line offers the choice. */
  intro: [
    '...oh. Hi, Zeref.',
    'Sorry. I come out here because it is quiet. The market is a lot.',
    'My bag was open the whole way across campus. All my Christmas stuff fell out somewhere.',
    'Your notebook from Wow Week was in there too. I borrowed it to study... I am so sorry.',
    'I really do not want to go ask people if they have seen it... Could you keep an eye out? No rush. Just whenever you are walking around.',
  ],
  choices: { yes: 'I will look', no: 'Later' },
  declined: 'Oh. Okay. No worries.',
  started: "Kiet's things are scattered around VinUni. Keep an eye out!",

  /** While the hunt is on. */
  progress: 'You found {n} of {total} so far. Thank you...',
  /** One item at a time: a new hint once the last hinted item is found, the same one until then. */
  hint: 'I keep thinking about my {item}... I think it fell out {place}.',
  hintFound: 'That was the one Kiet hinted at. Ask him for the next hint!',
  hintRepeat: 'Still no {item}? Sorry. I am pretty sure it is {place}.',
  progressChoices: { yes: 'On it', no: 'Bye' },

  /** Picked up on campus. */
  found: "Found Kiet's {item}! ({n}/{total})",
  allFoundToast: "That's everything! Take it back to Kiet.",

  /** Coming back with everything. */
  allFound: [
    'Wait. You found all of it?',
    'Even the earbuds. I was not surviving the market without those.',
    'And your notebook was in the bag the whole time. Sorry... Khoi asked if he could borrow it next. Is that okay?',
    'Thank you. Really.',
  ],
  allFoundChoices: { yes: 'Hand it over', no: 'Not yet' },
  thanks: 'Kiet got all his things back!',

  /** After the hunt is finished: you can help him again with new hiding spots. */
  done: [
    'Hey. Thanks again for earlier.',
    '...I may have tripped on the way back. It all fell out again.',
  ],
  doneWithCount: 'That would be {count} times you have saved me. Sorry. And thank you.',
  doneChoices: { yes: 'Help again', no: 'Bye' },

  /** Level 2, once Zeref has brought him the team postcard: packing his backpack (scenes/BackpackScene.ts). */
  packAsk: [
    'If I am going to the stage tonight... my bag has to close properly this time.',
    'Could you help me pack it? I am really bad at this. Sorry.',
  ],
  packAskDone: 'You packed it perfectly last time. If you want to do it again... I can unpack it. Sorry, that is weird.',
  packChoices: { yes: 'Pack the bag', no: 'Later' },
  packStart: 'Everything has to fit. Sorry it is so much.',
  packDone: 'It all fits. I can actually go now. Thank you, Zeref.',
};
