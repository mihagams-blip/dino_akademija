/**
 * Slovenska vsebina.
 *
 * Pravila pisanja (držijo se jih OBA jezika — glej dev/i18n-check.html):
 *  - `strings` ima v obeh jezikih ISTI nabor ključev. Podatki, ki se po naravi
 *    razlikujejo (abeceda ima 25 oz. 26 črk), so LOČENA izvoza: `letters`, `anchors`.
 *  - Otroško besedilo je kratko, brez podrejenih stavkov in BREZ spolno določenih
 *    oblik (nikoli "popravil si" — otrok je lahko deček ali deklica). Uporabljamo
 *    velelnik ("Poglej."), trpnik ("Vse napake so popravljene.") in dvojino
 *    ("Poglejva skupaj."), ki je za slovenščino naravna in topla.
 *  - Konec runde je INFORMATIVEN, ne pohvalen. Nič vzklikov, nič klicajev.
 *  - Množinske oblike so pod `count.*` kot {one, two, few, other} (CLDR sl).
 *  - Besede za črke so ZAPISANE Z VELIKIMI ČRKAMI; mod za male črke jih zniža
 *    s `toLowerCase()`. Emoji so izbrani med splošno podprtimi na iOS.
 */

export const strings = {
  app: {
    name: 'Dino Akademija',
    tagline: 'Nočna ekspedicija'
  },

  common: {
    back: 'Nazaj',
    close: 'Zapri',
    continue: 'Naprej',
    start: 'Začni',
    again: 'Še enkrat',
    yes: 'Da',
    no: 'Ne',
    cancel: 'Prekliči',
    ok: 'V redu',
    home: 'V tabor',
    ofTotal: '{a} od {b}',
    loading: 'Nalagam …'
  },

  home: {
    title: 'Tabor',
    greeting: 'Nocoj kopljemo.',
    pick: 'Izberi postajo.',
    museum: 'Muzej',
    parent: 'Za starše',
    resume: 'Nadaljuj rundo',
    resumeNote: 'Runda je ostala odprta.',
    fresh: 'Nova runda',
    collection: 'Najdbe: {a} od {b}'
  },

  /* Imena postaj. Pogodba: mod izvaža `titleKey = 'mode.math20'` — zato so to nizi. */
  mode: {
    math20: 'Računam do 20',
    math100: 'Računam do 100',
    lettersUpper: 'Velike črke',
    lettersLower: 'Male črke',
    bigNumbers: 'Velika števila',
    dinoQuiz: 'Dino kviz',
    museum: 'Muzej'
  },

  /* Kratki opisi pod imenom postaje. Ena poved, brez podrednih stavkov. */
  modeDesc: {
    math20: 'Seštevam in odštevam do dvajset.',
    math100: 'Desetice in enice do sto.',
    lettersUpper: 'Poišči črko, ki jo slišiš.',
    lettersLower: 'Male črke in prve besede.',
    bigNumbers: 'Berem števila do milijona.',
    dinoQuiz: 'Kaj že veš o dinozavrih?',
    museum: 'Tvoja zbirka najdb.'
  },

  /* Navodila nalog. Ti ključi so hkrati imena posnetkov govornega paketa. */
  task: {
    compute: 'Koliko je?',
    missingNumber: 'Katero število manjka?',
    countObjects: 'Koliko jih je?',
    makeTen: 'Dopolni do deset.',
    compare: 'Katero je večje?',
    hearLetter: 'Poslušaj in poišči črko.',
    nameLetter: 'Katera črka je to?',
    traceLetter: 'Sledi črki s prstom.',
    traceStart: 'Prst na piko.',
    firstLetter: 'Na katero črko se začne?',
    wordStartsWith: 'Katera beseda se začne na {letter}?',
    matchCase: 'Poišči isto črko.',
    findUpper: 'Poišči veliko črko.',
    findLower: 'Poišči malo črko.',
    buildNumber: 'Sestavi število.',
    readNumber: 'Katero število je to?',
    hearNumber: 'Poslušaj in sestavi število.',
    placeCount: 'Koliko je {place}?',
    quiz: 'Izberi pravilen odgovor.',
    whichDino: 'Kateri dinozaver je to?',
    whatDinoAte: 'Kaj je jedel?',
    whichBigger: 'Kateri je bil večji?',
    remember: 'Zapomni si.',
    whatWasIt: 'Kaj je bilo?',
    tapAnswer: 'Tapni odgovor.',
    listenAgain: 'Poslušaj še enkrat.'
  },

  /* Mestne vrednosti. Dve obliki: `label` za naslov stolpca (imenovalnik),
     `count` za vprašanje "Koliko je …?" (rodilnik). */
  place: {
    label: {
      ones: 'enice',
      tens: 'desetice',
      hundreds: 'stotice',
      thousands: 'tisočice',
      tenThousands: 'desettisočice',
      hundredThousands: 'stotisočice',
      millions: 'milijoni'
    },
    count: {
      ones: 'enic',
      tens: 'desetic',
      hundreds: 'stotic',
      thousands: 'tisočic',
      tenThousands: 'desettisočic',
      hundredThousands: 'stotisočic',
      millions: 'milijonov'
    }
  },

  round: {
    progress: '{a} od {b}',
    correctionTitle: 'Poglejva skupaj.',
    correctionYou: 'Zdaj vnesi še ti.',
    correctionRedo: 'Isto še enkrat.',
    pause: 'Premor',
    leaveTitle: 'Zapustim rundo?',
    leaveBody: 'Runda te počaka.',
    leaveStay: 'Ostani',
    leaveGo: 'V tabor',
    end: {
      title: 'Konec runde.',
      perfect: 'Vse prvič pravilno.',
      allCorrected: 'Vse napake so popravljene.',
      mixed: 'Prvič pravilno: {a} od {b}. Ostalo je popravljeno.',
      again: 'Še ena runda',
      home: 'V tabor',
      museum: 'V muzej'
    }
  },

  /* Mehki zaključek po ~3 rundah. Nikoli ne blokira — samo predlaga. */
  session: {
    enoughTitle: 'Izkopavanje je za danes končano.',
    enoughBody: 'Jutri odkrijemo novo plast.',
    oneMore: 'Še ena runda',
    finish: 'Zaključi za danes',
    backAgain: 'Spet v taboru.'
  },

  ceremony: {
    title: 'Nova najdba',
    brush: 'Odkrij kost.',
    brushHint: 'Drsaj s prstom.',
    revealed: 'Kost je čista.',
    toMuseum: 'Kartica je v muzeju.',
    keep: 'V muzej',
    later: 'V tabor'
  },

  museum: {
    title: 'Muzej',
    subtitle: 'Razstavna dvorana',
    empty: 'Vitrine so prazne.',
    emptyBody: 'Vsaka odlična runda prinese novo najdbo.',
    count: 'Najdbe: {a} od {b}',
    locked: 'Še ni najdeno',
    tapCard: 'Tapni kartico.',
    holdAlive: 'Pridrži, da oživi.',
    fact: {
      period: 'Doba',
      diet: 'Prehrana',
      length: 'Dolžina',
      weight: 'Teža',
      place: 'Najdišče',
      meaning: 'Ime pomeni',
      lived: 'Živel je'
    },
    period: {
      triassic: 'Trias',
      jurassic: 'Jura',
      cretaceous: 'Kreda'
    },
    diet: {
      herbivore: 'Rastlinojed',
      carnivore: 'Mesojed',
      omnivore: 'Vsejed',
      piscivore: 'Ribojed'
    },
    unit: {
      m: 'm',
      kg: 'kg',
      t: 't'
    }
  },

  parent: {
    title: 'Starševski kotiček',
    enterHold: 'Pridrži tri sekunde.',
    enterHolding: 'Še malo …',
    exit: 'Zapri kotiček',
    settings: {
      title: 'Nastavitve',
      language: 'Jezik',
      langSl: 'Slovenščina',
      langEn: 'Angleščina',
      sound: 'Zvok',
      effects: 'Učinki',
      voice: 'Govor',
      ambient: 'Ozadje',
      on: 'Vklopljeno',
      off: 'Izklopljeno'
    },
    stats: {
      title: 'Statistika',
      today: 'Danes',
      rounds: 'Zaključene runde',
      perfect: 'Odlične runde',
      firstTry: 'Prvič pravilno',
      tasks: 'Rešene naloge',
      perMode: 'Po postajah',
      level: 'Raven {n}',
      weak: 'Za vajo',
      weakEmpty: 'Nič posebej šibkega.',
      never: 'Še ni igrano'
    },
    data: {
      title: 'Podatki',
      export: 'Izvozi napredek',
      exportHint: 'Napredek se kopira v odložišče.',
      copied: 'Kopirano v odložišče.',
      copyFail: 'Kopiranje ni uspelo.',
      import: 'Uvozi napredek',
      importHint: 'Napredek se prebere iz odložišča.',
      importOk: 'Napredek je uvožen.',
      importFail: 'Podatkov ni bilo mogoče prebrati.',
      reset: 'Izbriši napredek',
      resetAsk: 'Res izbrišem ves napredek?',
      resetWarn: 'Zbirka in statistika se izgubita. Tega ni mogoče razveljaviti.',
      resetDone: 'Napredek je izbrisan.'
    },
    diag: {
      title: 'Diagnostika',
      version: 'Različica',
      storage: 'Shramba',
      storageOk: 'Deluje',
      storageFail: 'Ni na voljo',
      audio: 'Zvok',
      audioReady: 'Pripravljen',
      audioLocked: 'Čaka na dotik',
      voicePack: 'Govorni paket',
      voiceMissing: 'Ni naložen',
      fonts: 'Pisave',
      screen: 'Zaslon',
      motion: 'Zmanjšano gibanje',
      language: 'Jezik',
      copyReport: 'Kopiraj poročilo'
    }
  },

  a11y: {
    back: 'Nazaj',
    close: 'Zapri',
    soundOn: 'Zvok je vklopljen',
    soundOff: 'Zvok je izklopljen',
    letter: 'Črka {letter}',
    answerChoice: 'Odgovor {value}',
    progress: 'Naloga {a} od {b}',
    digit: 'Števka {n}',
    erase: 'Briši',
    confirm: 'Potrdi',
    replayVoice: 'Ponovi navodilo',
    holdAlive: 'Pridrži, da vidiš živo žival',
    modeTile: 'Postaja {name}'
  },

  errors: {
    generic: 'Nekaj je šlo narobe.',
    retry: 'Poskusi znova',
    storageFull: 'Napredka ni bilo mogoče shraniti.',
    audioBlocked: 'Zvok se odklene ob dotiku.',
    missingVoice: 'Posnetek manjka.'
  },

  /* Množina po CLDR (sl: one/two/few/other). {n} vstavi plural(). */
  count: {
    rounds: { one: '{n} runda', two: '{n} rundi', few: '{n} runde', other: '{n} rund' },
    cards: { one: '{n} kartica', two: '{n} kartici', few: '{n} kartice', other: '{n} kartic' },
    tasks: { one: '{n} naloga', two: '{n} nalogi', few: '{n} naloge', other: '{n} nalog' },
    days: { one: '{n} dan', two: '{n} dneva', few: '{n} dnevi', other: '{n} dni' },
    meters: { one: '{n} meter', two: '{n} metra', few: '{n} metri', other: '{n} metrov' },
    tons: { one: '{n} tona', two: '{n} toni', few: '{n} tone', other: '{n} ton' },
    mya: {
      one: 'pred {n} milijonom let',
      two: 'pred {n} milijonoma let',
      few: 'pred {n} milijoni let',
      other: 'pred {n} milijoni let'
    }
  }
};

/**
 * Slovenska abeceda: 25 črk (brez Q, W, X, Y).
 * Vsaka črka ima 3 besede, primerne šestletniku, vsaka z emojijem, ki se
 * na iOS zanesljivo izriše. Beseda se ZAČNE z dano črko.
 */
export const letters = [
  { letter: 'A', words: [{ word: 'AVTO', emoji: '🚗' }, { word: 'ANANAS', emoji: '🍍' }, { word: 'AKVARIJ', emoji: '🐠' }] },
  { letter: 'B', words: [{ word: 'BANANA', emoji: '🍌' }, { word: 'BALON', emoji: '🎈' }, { word: 'BOBEN', emoji: '🥁' }] },
  { letter: 'C', words: [{ word: 'CVET', emoji: '🌸' }, { word: 'CIRKUS', emoji: '🎪' }, { word: 'CESTA', emoji: '🛣️' }] },
  { letter: 'Č', words: [{ word: 'ČEBELA', emoji: '🐝' }, { word: 'ČOKOLADA', emoji: '🍫' }, { word: 'ČEVELJ', emoji: '👟' }] },
  { letter: 'D', words: [{ word: 'DREVO', emoji: '🌳' }, { word: 'DINOZAVER', emoji: '🦕' }, { word: 'DEŽNIK', emoji: '☔' }] },
  { letter: 'E', words: [{ word: 'ENA', emoji: '1️⃣' }, { word: 'EVRO', emoji: '💶' }, { word: 'ELEKTRIKA', emoji: '⚡' }] },
  { letter: 'F', words: [{ word: 'FANT', emoji: '👦' }, { word: 'FOTOAPARAT', emoji: '📷' }, { word: 'FIŽOL', emoji: '🫘' }] },
  { letter: 'G', words: [{ word: 'GOBA', emoji: '🍄' }, { word: 'GROZDJE', emoji: '🍇' }, { word: 'GOZD', emoji: '🌲' }] },
  { letter: 'H', words: [{ word: 'HIŠA', emoji: '🏠' }, { word: 'HRUŠKA', emoji: '🍐' }, { word: 'HOBOTNICA', emoji: '🐙' }] },
  { letter: 'I', words: [{ word: 'IGRAČA', emoji: '🧸' }, { word: 'IGRA', emoji: '🎲' }, { word: 'IGLA', emoji: '🪡' }] },
  { letter: 'J', words: [{ word: 'JABOLKO', emoji: '🍎' }, { word: 'JAJCE', emoji: '🥚' }, { word: 'JEŽ', emoji: '🦔' }] },
  { letter: 'K', words: [{ word: 'KOLO', emoji: '🚲' }, { word: 'KNJIGA', emoji: '📚' }, { word: 'KLOBUK', emoji: '🎩' }] },
  { letter: 'L', words: [{ word: 'LEV', emoji: '🦁' }, { word: 'LUNA', emoji: '🌙' }, { word: 'LADJA', emoji: '🚢' }] },
  { letter: 'M', words: [{ word: 'MEDVED', emoji: '🐻' }, { word: 'MIŠ', emoji: '🐭' }, { word: 'MLEKO', emoji: '🥛' }] },
  { letter: 'N', words: [{ word: 'NOS', emoji: '👃' }, { word: 'NOGA', emoji: '🦵' }, { word: 'NOŽ', emoji: '🔪' }] },
  { letter: 'O', words: [{ word: 'OKO', emoji: '👁️' }, { word: 'OBLAK', emoji: '☁️' }, { word: 'OVCA', emoji: '🐑' }] },
  { letter: 'P', words: [{ word: 'PES', emoji: '🐕' }, { word: 'PICA', emoji: '🍕' }, { word: 'PTIČ', emoji: '🐦' }] },
  { letter: 'R', words: [{ word: 'RIBA', emoji: '🐟' }, { word: 'ROŽA', emoji: '🌹' }, { word: 'RAKETA', emoji: '🚀' }] },
  { letter: 'S', words: [{ word: 'SONCE', emoji: '☀️' }, { word: 'SLON', emoji: '🐘' }, { word: 'SRCE', emoji: '❤️' }] },
  { letter: 'Š', words: [{ word: 'ŠOLA', emoji: '🏫' }, { word: 'ŠKARJE', emoji: '✂️' }, { word: 'ŠKATLA', emoji: '📦' }] },
  { letter: 'T', words: [{ word: 'TORTA', emoji: '🎂' }, { word: 'TIGER', emoji: '🐅' }, { word: 'TELEFON', emoji: '📱' }] },
  { letter: 'U', words: [{ word: 'URA', emoji: '⌚' }, { word: 'UHO', emoji: '👂' }, { word: 'UTRINEK', emoji: '🌠' }] },
  { letter: 'V', words: [{ word: 'VLAK', emoji: '🚂' }, { word: 'VODA', emoji: '💧' }, { word: 'VOLK', emoji: '🐺' }] },
  { letter: 'Z', words: [{ word: 'ZVEZDA', emoji: '⭐' }, { word: 'ZAJEC', emoji: '🐰' }, { word: 'ZOB', emoji: '🦷' }] },
  { letter: 'Ž', words: [{ word: 'ŽOGA', emoji: '⚽' }, { word: 'ŽABA', emoji: '🐸' }, { word: 'ŽIRAFA', emoji: '🦒' }] }
];

/**
 * Sidrni besedi za b in d. Črki se uvajata LOČENO (nikoli v isti rundi),
 * vsaka s svojo besedo in svojim namigom o vrstnem redu potez.
 */
export const anchors = {
  b: { word: 'BANANA', emoji: '🍌', hint: 'Najprej palica, potem trebušček.' },
  d: { word: 'DREVO', emoji: '🌳', hint: 'Najprej trebušček, potem palica.' }
};

export default { strings, letters, anchors };
