import { BN_TASKS } from "../bengali/content";
import { KN_TASKS } from "../kannada/content";
import { tr } from "../lang";
import { ML_TASKS } from "../malayalam/content";
import { MR_TASKS } from "../marathi/content";
import { TA_TASKS } from "../tamil/content";
import { TE_TASKS } from "../telugu/content";
// What each activity asks the child to do: spoken in Hindi, with English for the grown-up beside them.
const HINDI = {
  // lesson and arcade games
  intro: ["नया शब्द सुनो।", "Listen to the new word."],
  listen: ["सुनो और सही चित्र छुओ।", "Listen and tap the right picture."],
  match: ["चित्र छुओ, फिर उसका शब्द।", "Tap a picture, then its word."],
  memory: ["जोड़ी ढूँढो।", "Find the pairs."],
  build: ["अक्षर जोड़कर शब्द बनाओ।", "Join the letters to make the word."],
  missing: ["छूटा हुआ अक्षर चुनो।", "Choose the missing letter."],
  read: ["सुनो और सही शब्द चुनो।", "Listen and choose the right word."],
  sentence: ["शब्द जोड़कर वाक्य बनाओ।", "Join the words to make a sentence."],
  speak: ["सुनो और बोलो।", "Listen and say it."],
  chat: ["सही जवाब चुनो।", "Choose the right answer."],
  speed: ["जल्दी से तारे पकड़ो।", "Catch the stars quickly."],
  bubbles: ["जो सुनो, वही बुलबुला फोड़ो।", "Pop the bubble you hear."],
  catch: ["जो सुनो, उसे टोकरी में पकड़ो।", "Catch what you hear in the basket."],
  monster: ["भूखे राक्षस को खाना खिलाओ।", "Feed the hungry monster."],
  race: ["सही शब्द चुनो और दौड़ो।", "Choose the right word and run."],
  simon: ["जो सुनो, वही चित्र छुओ।", "Tap the picture you hear."],
  treasure: ["जो सुनो, उसे ढूँढो।", "Find what you hear."],
  count: ["एक एक को छूकर गिनो।", "Touch each one and count."],
  adventure: ["मेरे दोस्त को रास्ता दिखाओ।", "Show my friend the way."],
  puzzle: ["हर शब्द को उसके चित्र पर रखो।", "Put each word on its picture."],
  detective: ["टॉर्च घुमाओ और ढूँढो।", "Move the torch and search."],
  jungle: ["जंगल में जानवर ढूँढो।", "Find the animals in the jungle."],
  slice: ["जो सुनो, उस फल पर उँगली चलाओ।", "Swipe the fruit you hear."],
  echo: ["मिट्ठू को सुनो, फिर बोलो।", "Listen to Mithu, then say it."],
  smriti: ["शब्द याद करो, फिर ढूँढो।", "Remember the words, then find them."],
  // the adventure map, by the kind of puzzle
  "map-matra": ["अक्षर छुओ, फिर मात्रा लगाओ।", "Tap a letter, then add the vowel sign."],
  "map-sort": ["हर एक को सही जगह पर रखो।", "Put each one in the right place."],
  "map-transform": ["टुकड़े जोड़कर नया शब्द बनाओ।", "Join the pieces to make a new word."],
  "map-repair": ["गलत शब्द छुओ और ठीक करो।", "Tap the wrong word and mend it."],
  "map-room": ["दादी की बात सुनो और सामान रखो।", "Listen to Dadi and place the things."],
  "map-pet": ["सुनो और पिल्ले को सही चीज़ दो।", "Listen and give the puppy the right thing."],
  "map-parrot": ["सुनो और तोते से बोलो।", "Listen and say it to the parrot."],
  "map-spell": ["अक्षर सही क्रम में छुओ।", "Tap the letters in order."],
  "map-clue": ["पहले जवाब छुओ, फिर सबूत वाली पंक्ति।", "Tap your answer, then the line that proves it."],
  "map-talk": ["बात सुनो और वैसा ही करो।", "Listen and do what they say."],
  "map-scene": ["दोस्त को जगह पर रखो, फिर वाक्य बनाओ।", "Place a friend, then build the sentence."],
  "map-order": ["सही क्रम में छुओ।", "Tap them in order."],
  "map-match": ["हर चीज़ को उसके जोड़े पर रखो।", "Put each one on its partner."],
  "map-punct": ["चिह्न सही जगह पर लगाओ।", "Put each mark in its place."],
  trace: ["अक्षर पर उँगली चलाओ।", "Trace the letter with your finger"],
  letter: ["सुनो और सही अक्षर चुनो।", "Listen and pick the letter"],
} as const satisfies Record<string, readonly [string, string]>;
export const TASKS = Object.fromEntries(Object.entries(HINDI).map(([id, [hi, en]]) => [id, [tr<string>(hi, KN_TASKS[id], TE_TASKS[id], TA_TASKS[id], ML_TASKS[id], BN_TASKS[id], MR_TASKS[id]), en]])) as unknown as Record<keyof typeof HINDI, readonly [string, string]>;

export type TaskId = keyof typeof HINDI;
