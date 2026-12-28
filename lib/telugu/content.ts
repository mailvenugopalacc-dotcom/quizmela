// Telugu words and sentences for the 12 lesson worlds. Ids, pictures and English come from the Hindi worlds.
// Not yet checked by a Telugu speaker.

/** id: [word, tiles joined by |, romanisation, English when it differs from Hindi's] */
export const TE_WORDS: Record<string, [string, string, string, string?]> = {
  namaste: ["నమస్కారం", "న|మ|స్కా|రం", "namaskaaram"], dhanyavaad: ["ధన్యవాదాలు", "ధ|న్య|వా|దా|లు", "dhanyavaadaalu"], haan: ["అవును", "అ|వు|ను", "avunu"], nahin: ["కాదు", "కా|దు", "kaadu"],
  ek: ["ఒకటి", "ఒ|క|టి", "okati"], do: ["రెండు", "రెం|డు", "rendu"], teen: ["మూడు", "మూ|డు", "moodu"], chaar: ["నాలుగు", "నా|లు|గు", "naalugu"], paanch: ["ఐదు", "ఐ|దు", "aidu"],
  maan: ["అమ్మ", "అ|మ్మ", "amma"], papa: ["నాన్న", "నా|న్న", "naanna"], bhaai: ["అన్న", "అ|న్న", "anna", "big brother"], bahan: ["అక్క", "అ|క్క", "akka", "big sister"], daadi: ["నానమ్మ", "నా|న|మ్మ", "naanamma"],
  laal: ["ఎరుపు", "ఎ|రు|పు", "erupu"], neela: ["నీలం", "నీ|లం", "neelam"], hara: ["ఆకుపచ్చ", "ఆ|కు|ప|చ్చ", "aakupaccha"], peela: ["పసుపు", "ప|సు|పు", "pasupu"], kaala: ["నలుపు", "న|లు|పు", "nalupu"],
  billi: ["పిల్లి", "పి|ల్లి", "pilli"], kutta: ["కుక్క", "కు|క్క", "kukka"], gaay: ["ఆవు", "ఆ|వు", "aavu"], sher: ["సింహం", "సిం|హం", "simham"], machhli: ["చేప", "చే|ప", "chepa"],
  aam: ["మామిడి", "మా|మి|డి", "maamidi"], seb: ["ఆపిల్", "ఆ|పి|ల్", "aapil"], doodh: ["పాలు", "పా|లు", "paalu"], roti: ["రొట్టె", "రొ|ట్టె", "rotte"], paani: ["నీళ్ళు", "నీ|ళ్ళు", "neellu"],
  kitaab: ["పుస్తకం", "పు|స్త|కం", "pustakam"], kalam: ["కలం", "క|లం", "kalam"], bag: ["సంచి", "సం|చి", "sanchi"], kursi: ["కుర్చీ", "కు|ర్చీ", "kurchee"], mez: ["బల్ల", "బ|ల్ల", "balla"],
  aao: ["రా", "రా", "raa"], jaao: ["వెళ్ళు", "వె|ళ్ళు", "vellu"], baitho: ["కూర్చో", "కూ|ర్చో", "koorcho"], utho: ["లే", "లే", "le"], dekho: ["చూడు", "చూ|డు", "choodu"],
  aankh: ["కన్ను", "క|న్ను", "kannu"], kaan: ["చెవి", "చె|వి", "chevi"], naak: ["ముక్కు", "ము|క్కు", "mukku"], pair: ["కాలు", "కా|లు", "kaalu"], haath: ["చేయి", "చే|యి", "cheyi"],
  sooraj: ["సూర్యుడు", "సూ|ర్యు|డు", "sooryudu"], chaand: ["చంద్రుడు", "చం|ద్రు|డు", "chandrudu"], baarish: ["వాన", "వా|న", "vaana"], ped: ["చెట్టు", "చె|ట్టు", "chettu"], phool: ["పువ్వు", "పు|వ్వు", "puvvu"],
  yah: ["ఇది", "ఇ|ది", "idi"], mera: ["నా", "నా", "naa"], mujhe: ["నాకు", "నా|కు", "naaku"], meri: ["మన", "మ|న", "mana", "our"], hai: ["ఉంది", "ఉం|ది", "undi"],
  dost: ["స్నేహితుడు", "స్నే|హి|తు|డు", "snehitudu"], ghar: ["ఇల్లు", "ఇ|ల్లు", "illu"], khel: ["ఆట", "ఆ|ట", "aata"], gaana: ["పాట", "పా|ట", "paata"], shaabaash: ["భేష్", "భే|ష్", "bhesh"],
  kela: ["అరటిపండు", "అ|ర|టి|పం|డు", "aratipandu"], angoor: ["ద్రాక్ష", "ద్రా|క్ష", "draaksha"], santara: ["నారింజ", "నా|రిం|జ", "naarinja"],
};
/** World id: its Telugu name, then its sentences in the order of the Hindi ones (which give English and picture). */
export const TE_WORLDS: Record<string, [string, ...string[]]> = {
  greetings: ["పలకరింపులు", "నమస్కారం మిత్రమా", "ధన్యవాదాలు మిత్రమా"], numbers: ["లెక్కలు", "మూడు మామిడి పండ్లు", "ఐదు పువ్వులు"], family: ["కుటుంబం", "ఈమె నా అమ్మ", "ఇతను నా అన్న"],
  colours: ["రంగులు", "ఇది ఎరుపు", "ఇది నీలం"], animals: ["జంతువులు", "ఇది పిల్లి", "కుక్క నల్లగా ఉంది"], food: ["ఆహారం", "ఇది మామిడి పండు", "నాకు నీళ్ళు కావాలి"],
  school: ["బడి", "ఇది నా పుస్తకం", "ఇది నా సంచి"], actions: ["పనులు", "ఇక్కడికి రా", "కింద కూర్చో"], body: ["శరీరం", "ఇది నా ముక్కు", "ఇది నా చేయి"],
  nature: ["ప్రకృతి", "సూర్యుడు పసుపుగా ఉన్నాడు", "చెట్టు పచ్చగా ఉంది"], sentences: ["వాక్యాలు", "నాకు మామిడి కావాలి", "ఇది బాగుంది", "ఇది నా కుక్క"], show: ["తమాషా", "ఇది నా ఇల్లు", "నాకు పాట ఇష్టం"],
};
/** Instructions, in the order of lib/hindi/tasks. The map games are not in Telugu yet. */
export const TE_TASKS: Record<string, string> = {
  intro: "కొత్త పదం విను.", listen: "విని సరైన బొమ్మను ముట్టుకో.", match: "బొమ్మను ముట్టుకో, తర్వాత దాని పదం.", memory: "జతలు వెతుకు.", build: "అక్షరాలు కలిపి పదం చేయి.", missing: "లేని అక్షరాన్ని ఎంచుకో.",
  read: "విని సరైన పదాన్ని ఎంచుకో.", sentence: "పదాలు కలిపి వాక్యం చేయి.", speak: "విని చెప్పు.", chat: "సరైన జవాబు ఎంచుకో.", speed: "త్వరగా నక్షత్రాలు పట్టుకో.", bubbles: "విన్న బుడగను పగలగొట్టు.",
  catch: "విన్నదాన్ని బుట్టలో పట్టుకో.", monster: "ఆకలిగా ఉన్న రాక్షసుడికి తిండి పెట్టు.", race: "సరైన పదం ఎంచుకుని పరుగెత్తు.", simon: "విన్న బొమ్మను ముట్టుకో.", treasure: "విన్నదాన్ని వెతుకు.", count: "ఒక్కొక్కటిగా ముట్టుకుని లెక్కపెట్టు.",
  adventure: "నా స్నేహితుడికి దారి చూపించు.", puzzle: "ప్రతి పదాన్ని దాని బొమ్మ మీద పెట్టు.", detective: "టార్చ్ తిప్పి వెతుకు.", jungle: "అడవిలో జంతువును వెతుకు.", slice: "విన్న పండు మీద వేలితో గీత గీయి.",
  echo: "చిలుక మాట విను, తర్వాత చెప్పు.", smriti: "పదాలు గుర్తుపెట్టుకుని వెతుకు.",
  "map-matra": "అక్షరాన్ని ముట్టుకో, తర్వాత గుణింతం పెట్టు.", "map-sort": "ప్రతి దాన్ని సరైన చోట పెట్టు.", "map-transform": "ముక్కలు కలిపి కొత్త పదం చేయి.", "map-repair": "తప్పు పదాన్ని ముట్టుకుని సరిచేయి.",
  "map-room": "అవ్వ మాట విని సామాన్లు పెట్టు.", "map-pet": "విని కుక్కపిల్లకు సరైనది ఇవ్వు.", "map-parrot": "విని చిలుకతో చెప్పు.", "map-spell": "అక్షరాలను సరైన వరుసలో ముట్టుకో.",
  "map-clue": "ముందు జవాబు, తర్వాత సాక్ష్యం ఉన్న వాక్యం ముట్టుకో.", "map-talk": "మాట విని అలాగే చేయి.", "map-scene": "స్నేహితుడిని ఒక చోట పెట్టి, వాక్యం చేయి.", "map-order": "సరైన వరుసలో ముట్టుకో.",
  "map-match": "ప్రతి దాన్ని దాని జత మీద పెట్టు.", "map-punct": "గుర్తులను సరైన చోట పెట్టు.", trace: "అక్షరం మీద వేలు పోనివ్వు.", letter: "విని సరైన అక్షరం ఎంచుకో.",
};
