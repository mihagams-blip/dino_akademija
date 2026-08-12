/**
 * English content.
 *
 * Zapisano kot izvirna angleščina, ne kot prevod slovenščine — ton je enak
 * (miren, informativen, brez pohvale), formulacije pa naravne za angleško uho.
 *
 * Shema ključev v `strings` je IDENTIČNA sl.js (preveri dev/i18n-check.html).
 * `letters` ima 26 črk (angleška abeceda), `anchors` b in d — ta dva izvoza se
 * po naravi razlikujeta od slovenskih in nista predmet primerjave ključev.
 * Množinske oblike nosijo vse štiri predalčke (one/two/few/other), da ostane
 * shema enaka; angleščina uporablja le `one` in `other`.
 */

export const strings = {
  app: {
    name: 'Dino Academy',
    tagline: 'A night expedition'
  },

  common: {
    back: 'Back',
    close: 'Close',
    continue: 'Next',
    start: 'Start',
    again: 'Again',
    yes: 'Yes',
    no: 'No',
    cancel: 'Cancel',
    ok: 'OK',
    home: 'To camp',
    ofTotal: '{a} of {b}',
    loading: 'Loading …'
  },

  home: {
    title: 'Camp',
    greeting: 'Tonight we dig.',
    pick: 'Pick a station.',
    museum: 'Museum',
    parent: 'For parents',
    resume: 'Continue round',
    resumeNote: 'A round is still open.',
    fresh: 'New round',
    collection: 'Finds: {a} of {b}'
  },

  /* Station names. Contract: a mode exports `titleKey = 'mode.math20'`. */
  mode: {
    math20: 'Math to 20',
    math100: 'Math to 100',
    lettersUpper: 'Capital letters',
    lettersLower: 'Small letters',
    bigNumbers: 'Big numbers',
    dinoQuiz: 'Dino quiz',
    museum: 'Museum'
  },

  modeDesc: {
    math20: 'Adding and taking away up to twenty.',
    math100: 'Tens and ones up to a hundred.',
    lettersUpper: 'Find the letter you hear.',
    lettersLower: 'Small letters and first words.',
    bigNumbers: 'Reading numbers up to a million.',
    dinoQuiz: 'What do you know about dinosaurs?',
    museum: 'Your collection of finds.'
  },

  /* Task prompts. These keys double as voice-pack recording names. */
  task: {
    compute: 'What is the answer?',
    missingNumber: 'Which number is missing?',
    countObjects: 'How many are there?',
    makeTen: 'Make ten.',
    compare: 'Which one is bigger?',
    hearLetter: 'Listen and find the letter.',
    nameLetter: 'Which letter is this?',
    traceLetter: 'Trace the letter with your finger.',
    traceStart: 'Finger on the dot.',
    firstLetter: 'Which letter does it start with?',
    wordStartsWith: 'Which word starts with {letter}?',
    matchCase: 'Find the same letter.',
    findUpper: 'Find the capital letter.',
    findLower: 'Find the small letter.',
    buildNumber: 'Build the number.',
    readNumber: 'Which number is this?',
    hearNumber: 'Listen and build the number.',
    placeCount: 'How many {place}?',
    quiz: 'Pick the right answer.',
    whichDino: 'Which dinosaur is this?',
    whatDinoAte: 'What did it eat?',
    whichBigger: 'Which one was bigger?',
    remember: 'Remember this.',
    whatWasIt: 'What was it?',
    tapAnswer: 'Tap the answer.',
    listenAgain: 'Listen again.'
  },

  place: {
    label: {
      ones: 'ones',
      tens: 'tens',
      hundreds: 'hundreds',
      thousands: 'thousands',
      tenThousands: 'ten thousands',
      hundredThousands: 'hundred thousands',
      millions: 'millions'
    },
    count: {
      ones: 'ones',
      tens: 'tens',
      hundreds: 'hundreds',
      thousands: 'thousands',
      tenThousands: 'ten thousands',
      hundredThousands: 'hundred thousands',
      millions: 'millions'
    }
  },

  round: {
    progress: '{a} of {b}',
    correctionTitle: 'Let us look together.',
    correctionYou: 'Now your turn.',
    correctionRedo: 'The same one again.',
    pause: 'Pause',
    leaveTitle: 'Leave the round?',
    leaveBody: 'The round will wait for you.',
    leaveStay: 'Stay',
    leaveGo: 'To camp',
    end: {
      title: 'Round finished.',
      perfect: 'Every answer right the first time.',
      allCorrected: 'Every mistake was fixed.',
      mixed: 'Right the first time: {a} of {b}. The rest were fixed.',
      again: 'One more round',
      home: 'To camp',
      museum: 'To the museum'
    }
  },

  session: {
    enoughTitle: 'That’s the dig done for today.',
    enoughBody: 'Tomorrow we open a new layer.',
    oneMore: 'One more round',
    finish: 'Finish for today',
    backAgain: 'Back at camp.'
  },

  ceremony: {
    title: 'A new find',
    brush: 'Uncover the bone.',
    brushHint: 'Brush with your finger.',
    revealed: 'The bone is clean.',
    toMuseum: 'The card is in the museum.',
    keep: 'To the museum',
    later: 'To camp'
  },

  museum: {
    title: 'Museum',
    subtitle: 'Exhibition hall',
    empty: 'The cases are empty.',
    emptyBody: 'Every perfect round brings a new find.',
    count: 'Finds: {a} of {b}',
    locked: 'Not found yet',
    tapCard: 'Tap a card.',
    holdAlive: 'Hold to bring it alive.',
    fact: {
      period: 'Period',
      diet: 'Diet',
      length: 'Length',
      weight: 'Weight',
      place: 'Found in',
      meaning: 'Name means',
      lived: 'Lived'
    },
    period: {
      triassic: 'Triassic',
      jurassic: 'Jurassic',
      cretaceous: 'Cretaceous'
    },
    diet: {
      herbivore: 'Plant eater',
      carnivore: 'Meat eater',
      omnivore: 'Eats both',
      piscivore: 'Fish eater'
    },
    unit: {
      m: 'm',
      kg: 'kg',
      t: 't'
    }
  },

  parent: {
    title: 'Parent corner',
    enterHold: 'Hold for three seconds.',
    enterHolding: 'Almost …',
    exit: 'Close the corner',
    settings: {
      title: 'Settings',
      language: 'Language',
      langSl: 'Slovenian',
      langEn: 'English',
      sound: 'Sound',
      effects: 'Effects',
      voice: 'Voice',
      ambient: 'Background',
      on: 'On',
      off: 'Off'
    },
    stats: {
      title: 'Statistics',
      today: 'Today',
      rounds: 'Rounds finished',
      perfect: 'Perfect rounds',
      firstTry: 'Right first time',
      tasks: 'Tasks answered',
      perMode: 'By station',
      level: 'Level {n}',
      weak: 'Worth practising',
      weakEmpty: 'Nothing sticking out.',
      never: 'Not played yet'
    },
    data: {
      title: 'Data',
      export: 'Export progress',
      exportHint: 'Progress is copied to the clipboard.',
      copied: 'Copied to the clipboard.',
      copyFail: 'Copying did not work.',
      import: 'Import progress',
      importHint: 'Progress is read from the clipboard.',
      importOk: 'Progress imported.',
      importFail: 'The data could not be read.',
      reset: 'Erase progress',
      resetAsk: 'Erase all progress?',
      resetWarn: 'The collection and the statistics are lost. This cannot be undone.',
      resetDone: 'Progress erased.'
    },
    diag: {
      title: 'Diagnostics',
      version: 'Version',
      storage: 'Storage',
      storageOk: 'Working',
      storageFail: 'Unavailable',
      audio: 'Audio',
      audioReady: 'Ready',
      audioLocked: 'Waiting for a tap',
      voicePack: 'Voice pack',
      voiceMissing: 'Not loaded',
      fonts: 'Fonts',
      screen: 'Screen',
      motion: 'Reduced motion',
      language: 'Language',
      copyReport: 'Copy report'
    }
  },

  a11y: {
    back: 'Back',
    close: 'Close',
    soundOn: 'Sound is on',
    soundOff: 'Sound is off',
    letter: 'Letter {letter}',
    answerChoice: 'Answer {value}',
    progress: 'Task {a} of {b}',
    digit: 'Digit {n}',
    erase: 'Erase',
    confirm: 'Confirm',
    replayVoice: 'Play the prompt again',
    holdAlive: 'Hold to see the living animal',
    modeTile: '{name} station'
  },

  errors: {
    generic: 'Something went wrong.',
    retry: 'Try again',
    storageFull: 'Progress could not be saved.',
    audioBlocked: 'Sound unlocks on a tap.',
    missingVoice: 'Recording missing.'
  },

  /* English uses `one` and `other`; `two` and `few` mirror `other` so that the
     key schema stays identical across languages. */
  count: {
    rounds: { one: '{n} round', two: '{n} rounds', few: '{n} rounds', other: '{n} rounds' },
    cards: { one: '{n} card', two: '{n} cards', few: '{n} cards', other: '{n} cards' },
    tasks: { one: '{n} task', two: '{n} tasks', few: '{n} tasks', other: '{n} tasks' },
    days: { one: '{n} day', two: '{n} days', few: '{n} days', other: '{n} days' },
    meters: { one: '{n} metre', two: '{n} metres', few: '{n} metres', other: '{n} metres' },
    tons: { one: '{n} tonne', two: '{n} tonnes', few: '{n} tonnes', other: '{n} tonnes' },
    mya: {
      one: '{n} million years ago',
      two: '{n} million years ago',
      few: '{n} million years ago',
      other: '{n} million years ago'
    }
  }
};

/**
 * English alphabet: 26 letters, three words each, every word begins with the
 * letter. Emoji are picked from widely supported ranges so iOS never falls back
 * to a blank box.
 * X has only two strong initial words in a child's vocabulary (x-ray, xylophone);
 * XMAS is the accepted third in alphabet books and keeps the shape of the data.
 */
export const letters = [
  { letter: 'A', words: [{ word: 'APPLE', emoji: '🍎' }, { word: 'ANT', emoji: '🐜' }, { word: 'AIRPLANE', emoji: '✈️' }] },
  { letter: 'B', words: [{ word: 'BALL', emoji: '⚽' }, { word: 'BANANA', emoji: '🍌' }, { word: 'BEAR', emoji: '🐻' }] },
  { letter: 'C', words: [{ word: 'CAT', emoji: '🐈' }, { word: 'CAKE', emoji: '🎂' }, { word: 'CAR', emoji: '🚗' }] },
  { letter: 'D', words: [{ word: 'DOG', emoji: '🐕' }, { word: 'DINOSAUR', emoji: '🦕' }, { word: 'DRUM', emoji: '🥁' }] },
  { letter: 'E', words: [{ word: 'EGG', emoji: '🥚' }, { word: 'ELEPHANT', emoji: '🐘' }, { word: 'EYE', emoji: '👁️' }] },
  { letter: 'F', words: [{ word: 'FISH', emoji: '🐟' }, { word: 'FROG', emoji: '🐸' }, { word: 'FIRE', emoji: '🔥' }] },
  { letter: 'G', words: [{ word: 'GOAT', emoji: '🐐' }, { word: 'GRAPES', emoji: '🍇' }, { word: 'GUITAR', emoji: '🎸' }] },
  { letter: 'H', words: [{ word: 'HAT', emoji: '🎩' }, { word: 'HOUSE', emoji: '🏠' }, { word: 'HORSE', emoji: '🐴' }] },
  { letter: 'I', words: [{ word: 'ICE', emoji: '🧊' }, { word: 'ISLAND', emoji: '🏝️' }, { word: 'INSECT', emoji: '🐞' }] },
  { letter: 'J', words: [{ word: 'JUICE', emoji: '🧃' }, { word: 'JACKET', emoji: '🧥' }, { word: 'JEANS', emoji: '👖' }] },
  { letter: 'K', words: [{ word: 'KEY', emoji: '🔑' }, { word: 'KOALA', emoji: '🐨' }, { word: 'KITE', emoji: '🪁' }] },
  { letter: 'L', words: [{ word: 'LION', emoji: '🦁' }, { word: 'LEAF', emoji: '🍃' }, { word: 'LEMON', emoji: '🍋' }] },
  { letter: 'M', words: [{ word: 'MOON', emoji: '🌙' }, { word: 'MOUSE', emoji: '🐭' }, { word: 'MILK', emoji: '🥛' }] },
  { letter: 'N', words: [{ word: 'NOSE', emoji: '👃' }, { word: 'NUT', emoji: '🥜' }, { word: 'NIGHT', emoji: '🌃' }] },
  { letter: 'O', words: [{ word: 'OWL', emoji: '🦉' }, { word: 'ORANGE', emoji: '🍊' }, { word: 'OCTOPUS', emoji: '🐙' }] },
  { letter: 'P', words: [{ word: 'PIG', emoji: '🐷' }, { word: 'PIZZA', emoji: '🍕' }, { word: 'PENCIL', emoji: '✏️' }] },
  { letter: 'Q', words: [{ word: 'QUEEN', emoji: '👑' }, { word: 'QUESTION', emoji: '❓' }, { word: 'QUIET', emoji: '🤫' }] },
  { letter: 'R', words: [{ word: 'RABBIT', emoji: '🐰' }, { word: 'RAIN', emoji: '🌧️' }, { word: 'ROCKET', emoji: '🚀' }] },
  { letter: 'S', words: [{ word: 'SUN', emoji: '☀️' }, { word: 'STAR', emoji: '⭐' }, { word: 'SNAKE', emoji: '🐍' }] },
  { letter: 'T', words: [{ word: 'TREE', emoji: '🌳' }, { word: 'TIGER', emoji: '🐅' }, { word: 'TRAIN', emoji: '🚂' }] },
  { letter: 'U', words: [{ word: 'UMBRELLA', emoji: '☔' }, { word: 'UNICORN', emoji: '🦄' }, { word: 'UP', emoji: '⬆️' }] },
  { letter: 'V', words: [{ word: 'VAN', emoji: '🚐' }, { word: 'VIOLIN', emoji: '🎻' }, { word: 'VOLCANO', emoji: '🌋' }] },
  { letter: 'W', words: [{ word: 'WHALE', emoji: '🐳' }, { word: 'WATER', emoji: '💧' }, { word: 'WOLF', emoji: '🐺' }] },
  { letter: 'X', words: [{ word: 'X-RAY', emoji: '🦴' }, { word: 'XYLOPHONE', emoji: '🎵' }, { word: 'XMAS', emoji: '🎄' }] },
  { letter: 'Y', words: [{ word: 'YARN', emoji: '🧶' }, { word: 'YO-YO', emoji: '🪀' }, { word: 'YELLOW', emoji: '💛' }] },
  { letter: 'Z', words: [{ word: 'ZEBRA', emoji: '🦓' }, { word: 'ZERO', emoji: '0️⃣' }, { word: 'ZOO', emoji: '🦒' }] }
];

/**
 * Anchor words for b and d. The two letters are introduced separately, each
 * with its own word and its own stroke-order cue.
 */
export const anchors = {
  b: { word: 'BALL', emoji: '⚽', hint: 'Stick first, then the belly.' },
  d: { word: 'DOG', emoji: '🐕', hint: 'Belly first, then the stick.' }
};

export default { strings, letters, anchors };
