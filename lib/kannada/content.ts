// Kannada words and sentences for the 12 lesson worlds. Ids, pictures and English come from the Hindi worlds.
// Not yet checked by a Kannada speaker.

/** id: [word, tiles joined by |, romanisation, English when it differs from Hindi's] */
export const KN_WORDS: Record<string, [string, string, string, string?]> = {
  namaste: ["ನಮಸ್ಕಾರ", "ನ|ಮ|ಸ್ಕಾ|ರ", "namaskara"], dhanyavaad: ["ಧನ್ಯವಾದ", "ಧ|ನ್ಯ|ವಾ|ದ", "dhanyavaada"], haan: ["ಹೌದು", "ಹೌ|ದು", "haudu"], nahin: ["ಇಲ್ಲ", "ಇ|ಲ್ಲ", "illa"],
  ek: ["ಒಂದು", "ಒಂ|ದು", "ondu"], do: ["ಎರಡು", "ಎ|ರ|ಡು", "eradu"], teen: ["ಮೂರು", "ಮೂ|ರು", "mooru"], chaar: ["ನಾಲ್ಕು", "ನಾ|ಲ್ಕು", "naalku"], paanch: ["ಐದು", "ಐ|ದು", "aidu"],
  maan: ["ಅಮ್ಮ", "ಅ|ಮ್ಮ", "amma"], papa: ["ಅಪ್ಪ", "ಅ|ಪ್ಪ", "appa"], bhaai: ["ಅಣ್ಣ", "ಅ|ಣ್ಣ", "anna", "big brother"], bahan: ["ಅಕ್ಕ", "ಅ|ಕ್ಕ", "akka", "big sister"], daadi: ["ಅಜ್ಜಿ", "ಅ|ಜ್ಜಿ", "ajji"],
  laal: ["ಕೆಂಪು", "ಕೆಂ|ಪು", "kempu"], neela: ["ನೀಲಿ", "ನೀ|ಲಿ", "neeli"], hara: ["ಹಸಿರು", "ಹ|ಸಿ|ರು", "hasiru"], peela: ["ಹಳದಿ", "ಹ|ಳ|ದಿ", "haladi"], kaala: ["ಕಪ್ಪು", "ಕ|ಪ್ಪು", "kappu"],
  billi: ["ಬೆಕ್ಕು", "ಬೆ|ಕ್ಕು", "bekku"], kutta: ["ನಾಯಿ", "ನಾ|ಯಿ", "naayi"], gaay: ["ಹಸು", "ಹ|ಸು", "hasu"], sher: ["ಸಿಂಹ", "ಸಿಂ|ಹ", "simha"], machhli: ["ಮೀನು", "ಮೀ|ನು", "meenu"],
  aam: ["ಮಾವು", "ಮಾ|ವು", "maavu"], seb: ["ಸೇಬು", "ಸೇ|ಬು", "sebu"], doodh: ["ಹಾಲು", "ಹಾ|ಲು", "haalu"], roti: ["ರೊಟ್ಟಿ", "ರೊ|ಟ್ಟಿ", "rotti"], paani: ["ನೀರು", "ನೀ|ರು", "neeru"],
  kitaab: ["ಪುಸ್ತಕ", "ಪು|ಸ್ತ|ಕ", "pustaka"], kalam: ["ಲೇಖನಿ", "ಲೇ|ಖ|ನಿ", "lekhani"], bag: ["ಚೀಲ", "ಚೀ|ಲ", "cheela"], kursi: ["ಕುರ್ಚಿ", "ಕು|ರ್ಚಿ", "kurchi"], mez: ["ಮೇಜು", "ಮೇ|ಜು", "meju"],
  aao: ["ಬಾ", "ಬಾ", "baa"], jaao: ["ಹೋಗು", "ಹೋ|ಗು", "hogu"], baitho: ["ಕೂರು", "ಕೂ|ರು", "kooru"], utho: ["ಏಳು", "ಏ|ಳು", "elu"], dekho: ["ನೋಡು", "ನೋ|ಡು", "nodu"],
  aankh: ["ಕಣ್ಣು", "ಕ|ಣ್ಣು", "kannu"], kaan: ["ಕಿವಿ", "ಕಿ|ವಿ", "kivi"], naak: ["ಮೂಗು", "ಮೂ|ಗು", "moogu"], pair: ["ಕಾಲು", "ಕಾ|ಲು", "kaalu"], haath: ["ಕೈ", "ಕೈ", "kai"],
  sooraj: ["ಸೂರ್ಯ", "ಸೂ|ರ್ಯ", "soorya"], chaand: ["ಚಂದ್ರ", "ಚಂ|ದ್ರ", "chandra"], baarish: ["ಮಳೆ", "ಮ|ಳೆ", "male"], ped: ["ಮರ", "ಮ|ರ", "mara"], phool: ["ಹೂವು", "ಹೂ|ವು", "hoovu"],
  yah: ["ಇದು", "ಇ|ದು", "idu"], mera: ["ನನ್ನ", "ನ|ನ್ನ", "nanna"], mujhe: ["ನನಗೆ", "ನ|ನ|ಗೆ", "nanage"], meri: ["ನಮ್ಮ", "ನ|ಮ್ಮ", "namma", "our"], hai: ["ಇದೆ", "ಇ|ದೆ", "ide"],
  dost: ["ಗೆಳೆಯ", "ಗೆ|ಳೆ|ಯ", "geleya"], ghar: ["ಮನೆ", "ಮ|ನೆ", "mane"], khel: ["ಆಟ", "ಆ|ಟ", "aata"], gaana: ["ಹಾಡು", "ಹಾ|ಡು", "haadu"], shaabaash: ["ಭೇಷ್", "ಭೇ|ಷ್", "bhesh"],
  kela: ["ಬಾಳೆಹಣ್ಣು", "ಬಾ|ಳೆ|ಹ|ಣ್ಣು", "baalehannu"], angoor: ["ದ್ರಾಕ್ಷಿ", "ದ್ರಾ|ಕ್ಷಿ", "draakshi"], santara: ["ಕಿತ್ತಳೆ", "ಕಿ|ತ್ತ|ಳೆ", "kittale"],
};
/** World id: its Kannada name, then its sentences in the order of the Hindi ones (which give English and picture). */
export const KN_WORLDS: Record<string, [string, ...string[]]> = {
  greetings: ["ನಮಸ್ಕಾರ", "ನಮಸ್ಕಾರ ಗೆಳೆಯ", "ಧನ್ಯವಾದ ಗೆಳೆಯ"], numbers: ["ಎಣಿಕೆ", "ಮೂರು ಮಾವು", "ಐದು ಹೂವು"], family: ["ಕುಟುಂಬ", "ಇವರು ನನ್ನ ಅಮ್ಮ", "ಇವನು ನನ್ನ ಅಣ್ಣ"],
  colours: ["ಬಣ್ಣಗಳು", "ಇದು ಕೆಂಪು", "ಇದು ನೀಲಿ"], animals: ["ಪ್ರಾಣಿಗಳು", "ಇದು ಬೆಕ್ಕು", "ನಾಯಿ ಕಪ್ಪು ಇದೆ"], food: ["ಊಟ", "ಇದು ಮಾವು", "ನನಗೆ ನೀರು ಬೇಕು"],
  school: ["ಶಾಲೆ", "ಇದು ನನ್ನ ಪುಸ್ತಕ", "ಇದು ನನ್ನ ಚೀಲ"], actions: ["ಕೆಲಸಗಳು", "ಇಲ್ಲಿ ಬಾ", "ಕೆಳಗೆ ಕೂರು"], body: ["ದೇಹ", "ಇದು ನನ್ನ ಮೂಗು", "ಇದು ನನ್ನ ಕೈ"],
  nature: ["ಪ್ರಕೃತಿ", "ಸೂರ್ಯ ಹಳದಿ ಇದೆ", "ಮರ ಹಸಿರು ಇದೆ"], sentences: ["ವಾಕ್ಯ", "ನನಗೆ ಮಾವು ಬೇಕು", "ಇದು ಚೆನ್ನಾಗಿದೆ", "ಇದು ನನ್ನ ನಾಯಿ"], show: ["ತಮಾಷೆ", "ಇದು ನನ್ನ ಮನೆ", "ನನಗೆ ಹಾಡು ಇಷ್ಟ"],
};
/** Instructions, in the order of lib/hindi/tasks. */
export const KN_TASKS: Record<string, string> = {
  intro: "ಹೊಸ ಪದ ಕೇಳು.", listen: "ಕೇಳಿ ಸರಿಯಾದ ಚಿತ್ರ ಮುಟ್ಟು.", match: "ಚಿತ್ರ ಮುಟ್ಟು, ನಂತರ ಅದರ ಪದ.", memory: "ಜೋಡಿ ಹುಡುಕು.", build: "ಅಕ್ಷರ ಸೇರಿಸಿ ಪದ ಮಾಡು.", missing: "ಬಿಟ್ಟುಹೋದ ಅಕ್ಷರ ಆರಿಸು.",
  read: "ಕೇಳಿ ಸರಿಯಾದ ಪದ ಆರಿಸು.", sentence: "ಪದ ಸೇರಿಸಿ ವಾಕ್ಯ ಮಾಡು.", speak: "ಕೇಳಿ ಹೇಳು.", chat: "ಸರಿಯಾದ ಉತ್ತರ ಆರಿಸು.", speed: "ಬೇಗ ನಕ್ಷತ್ರ ಹಿಡಿ.", bubbles: "ಕೇಳಿದ ಗುಳ್ಳೆ ಒಡೆ.",
  catch: "ಕೇಳಿದ್ದನ್ನು ಬುಟ್ಟಿಯಲ್ಲಿ ಹಿಡಿ.", monster: "ಹಸಿದ ರಾಕ್ಷಸನಿಗೆ ಊಟ ಕೊಡು.", race: "ಸರಿಯಾದ ಪದ ಆರಿಸಿ ಓಡು.", simon: "ಕೇಳಿದ ಚಿತ್ರ ಮುಟ್ಟು.", treasure: "ಕೇಳಿದ್ದನ್ನು ಹುಡುಕು.", count: "ಒಂದೊಂದಾಗಿ ಮುಟ್ಟಿ ಎಣಿಸು.",
  adventure: "ನನ್ನ ಗೆಳೆಯನಿಗೆ ದಾರಿ ತೋರಿಸು.", puzzle: "ಪ್ರತಿ ಪದವನ್ನು ಅದರ ಚಿತ್ರದ ಮೇಲೆ ಇಡು.", detective: "ಟಾರ್ಚ್ ತಿರುಗಿಸಿ ಹುಡುಕು.", jungle: "ಕಾಡಿನಲ್ಲಿ ಪ್ರಾಣಿ ಹುಡುಕು.", slice: "ಕೇಳಿದ ಹಣ್ಣಿನ ಮೇಲೆ ಬೆರಳು ಎಳೆ.",
  echo: "ಗಿಳಿಯನ್ನು ಕೇಳು, ನಂತರ ಹೇಳು.", smriti: "ಪದ ನೆನಪಿಟ್ಟು ಹುಡುಕು.",
  trace: "ಅಕ್ಷರದ ಮೇಲೆ ಬೆರಳು ಓಡಿಸು.", letter: "ಕೇಳಿ ಸರಿಯಾದ ಅಕ್ಷರ ಆರಿಸು.",
  "map-matra": "ಅಕ್ಷರ ಮುಟ್ಟು, ನಂತರ ಕಾಗುಣಿತ ಸೇರಿಸು.", "map-sort": "ಪ್ರತಿಯೊಂದನ್ನೂ ಸರಿಯಾದ ಜಾಗದಲ್ಲಿ ಇಡು.", "map-transform": "ತುಂಡು ಸೇರಿಸಿ ಹೊಸ ಪದ ಮಾಡು.", "map-repair": "ತಪ್ಪು ಪದ ಮುಟ್ಟಿ ಸರಿಮಾಡು.",
  "map-room": "ಅಜ್ಜಿಯ ಮಾತು ಕೇಳಿ ವಸ್ತುಗಳನ್ನು ಇಡು.", "map-pet": "ಕೇಳಿ ನಾಯಿಮರಿಗೆ ಸರಿಯಾದ ವಸ್ತು ಕೊಡು.", "map-parrot": "ಕೇಳಿ ಗಿಳಿಗೆ ಹೇಳು.", "map-spell": "ಅಕ್ಷರಗಳನ್ನು ಸರಿಯಾದ ಕ್ರಮದಲ್ಲಿ ಮುಟ್ಟು.",
  "map-clue": "ಮೊದಲು ಉತ್ತರ ಮುಟ್ಟು, ನಂತರ ಸಾಕ್ಷಿಯ ಸಾಲು.", "map-talk": "ಮಾತು ಕೇಳಿ ಹಾಗೆಯೇ ಮಾಡು.", "map-scene": "ಗೆಳೆಯನನ್ನು ಜಾಗದಲ್ಲಿ ಇಡು, ನಂತರ ವಾಕ್ಯ ಮಾಡು.", "map-order": "ಸರಿಯಾದ ಕ್ರಮದಲ್ಲಿ ಮುಟ್ಟು.",
  "map-match": "ಪ್ರತಿಯೊಂದನ್ನೂ ಅದರ ಜೊತೆಯ ಮೇಲೆ ಇಡು.", "map-punct": "ಚಿಹ್ನೆಯನ್ನು ಸರಿಯಾದ ಜಾಗದಲ್ಲಿ ಹಾಕು.",
};
