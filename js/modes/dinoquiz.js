/**
 * Mod "Dino kviz" — vprašanja SAMO o odklenjenih živalih.
 *
 * ─── Zakaj samo odklenjene ───────────────────────────────────────────────────
 *
 *  Zbirka poganja učenje: nagrada postane učni načrt. Otrok si prigara kartico,
 *  kartica pride v muzej, šele nato njena dejstva vstopijo v kviz. Vprašanje o
 *  živali, ki je otrok še ni videl, ni naloga — je ugibanje.
 *
 *  Zato ta modul ob VSAKI nalogi prebere `store.isUnlocked(id)` in gradi
 *  izključno iz odklenjenega dela kataloga. Ker se zbirka spreminja samo ob
 *  koncu runde (slovesnost), je znotraj runde stanje stabilno in ponovni izris
 *  iz istega semena vrne iste naloge.
 *
 *  Prazna oz. skoraj prazna zbirka NE sme podreti runde:
 *    0 odklenjenih  → samo BREZIMNE številske naloge (mestne vrednosti in
 *                     mostički). Številka brez imena ne izda zaklenjene kartice,
 *                     otrok pa vseeno dela s pravimi paleontološkimi merami.
 *    1 odklenjena   → dodata se prehrana in doba (izbire so kategorije, ne druge
 *                     živali), imena se pojavijo pri številskih nalogah.
 *    2+ odklenjeni  → silhuete in primerjave (te potrebujejo dva različna lika).
 *
 * ─── Poštena taksonomija ─────────────────────────────────────────────────────
 *
 *  Pteranodon je leteči plazilec, Mozazaver morski plazilec. Nikoli ju ne
 *  imenujemo dinozaver: vprašanje "Kateri dinozaver je to?" se postavi SAMO,
 *  kadar je odgovor res dinozaver; sicer se uporabi nevtralno vprašanje.
 *  Ko so v slovarju ključi za skupine (`quiz.group.*`), se odpre še družina
 *  nalog, ki razliko naravnost uči. Do takrat je pravilo tiho, a nepreklicno.
 *
 * ─── Križne naloge (najmočnejši del zasnove) ────────────────────────────────
 *
 *  'dino:place'   "35.000 kg — koliko je tisočic?"  Mestna vrednost dobi telo:
 *                 števka ni več abstraktna, ampak pet tisočakov mesa in kosti.
 *  'dino:bridge'  Mostiček iz `dinos.js` z izpuščenim številom: "Težak kot ?
 *                 slonov." Otrok ne bere le števila, ampak ga PRIMERJA.
 *                 Račun mora držati na ±15 % — preverja `dev/contact-sheet.html`
 *                 z istim revizorjem (`benchmarkAudit`), ki ga uporablja ta modul,
 *                 zato v igro nikoli ne pride mostiček, ki ne drži.
 *
 * ─── Silhuete brez slikovnih datotek ─────────────────────────────────────────
 *
 *  `assets/img/` še ne obstaja. Silhuete zato niso datoteke, ampak vektorji,
 *  zgrajeni v tem modulu po TELESNIH TIPIH (teropod, sauropod, ceratopsijec …).
 *  Ker jih rišemo sami, naloga nikoli ne pokaže počene ikone in je vedno
 *  rešljiva: motilci imajo obvezno DRUG telesni tip kot pravilni odgovor.
 *  Barva pride iz `--ink-900` prek `getComputedStyle` — v modulu ni nobene
 *  trde barve; če tokena ni (nedostopen DOM), se družina silhuet tiho izpusti.
 *
 * ─── Čistost ────────────────────────────────────────────────────────────────
 *
 *  Brez `Math.random()` — vse naključje pride iz podanega `rng`. Brez pisanja v
 *  DOM; edino branje je vrednost barvnega tokena, in še to enkrat, s predpomnjenjem.
 */

import { pick, shuffle, sample, weighted } from '../engine/rng.js';
import { t, has, formatNumber, pluralForm } from '../content/i18n.js';
import { DINOS, BENCHMARK_ANCHORS } from '../content/dinos.js';
import * as store from '../engine/store.js';

/* ── Pogodba modula (CONTRACTS §4) ───────────────────────────────── */

export const id = 'dinoQuiz';
export const bands = ['cards', 'compare', 'numbers'];
/** Vse družine se začnejo z "dino:", da jih `store.weakBuckets` najde z eno predpono. */
export const bucketPrefix = 'dino';
export const backdrop = 'stage-museum';
export const icon = 'ui/mode-dinoQuiz';
export const titleKey = 'mode.dinoQuiz';

/* ── Uravnavanje ─────────────────────────────────────────────────── */

const LEVELS = ['easy', 'med', 'hard'];
/** Koliko poskusov damo izbiri naloge, preden vzamemo prvo veljavno. */
const BUILD_TRIES = 14;
/** Meje uteži šibkih družin — utež naj vpliva, a nikoli ne izniči druge družine. */
const WEIGHT_MIN = 0.3;
const WEIGHT_MAX = 3;
/** Dovoljeno odstopanje mostička od izračuna. */
const BENCHMARK_TOLERANCE = 0.15;

/** Osnovne uteži družin po pasovih. Pas ne izklaplja družin, le premakne težišče. */
const FAMILY_WEIGHTS = {
  cards: { diet: 3, period: 2.4, group: 0.9, silhouette: 2.2, compare: 0.8, place: 0.7, bridge: 1 },
  compare: { diet: 1.8, period: 1.6, group: 1, silhouette: 2, compare: 2.8, place: 1.2, bridge: 1.6 },
  numbers: { diet: 1, period: 1, group: 0.8, silhouette: 1.4, compare: 2, place: 2.6, bridge: 2.6 }
};

const BUCKET = {
  diet: 'dino:diet',
  period: 'dino:period',
  group: 'dino:group',
  silhouette: 'dino:silhouette',
  compare: 'dino:compare',
  place: 'dino:place',
  bridge: 'dino:bridge'
};

/** Ikone prehrane. Vsejed dobi oba znaka — to je natanko njegov pomen. */
const DIET_EMOJI = { herbivore: '🌿', carnivore: '🍖', omnivore: '🌿🍖', piscivore: '🐟' };
const DIETS = ['herbivore', 'carnivore', 'omnivore'];
const PERIODS = ['triassic', 'jurassic', 'cretaceous'];
const GROUP_KEY = { dinosaur: 'dinosaur', pterosaur: 'pterosaur', 'marine-reptile': 'marineReptile' };

/** Mesta, ki jih sme kviz vprašati (od enic navzgor). */
const PLACES = ['ones', 'tens', 'hundreds', 'thousands', 'tenThousands'];

/* ── Govorna opora (neobvezna) ───────────────────────────────────── */

/**
 * Navodilo se sme prebrati na glas samo, če posnetek res obstaja — sicer bi
 * scena narisala gumb za zvočnik, ki ne naredi nič. Uvoz je len: dev strani,
 * ki uvozijo ta modul zaradi silhuet ali revizije mostičkov, ne prebudijo zvoka.
 */
let voice = null;
let voiceAsked = false;

function ensureVoice() {
  if (voiceAsked) return;
  voiceAsked = true;
  import('../engine/audio.js')
    .then((mod) => {
      voice = mod;
    })
    .catch(() => {
      voice = null;
    });
}

function audioKey(key) {
  if (!voice || typeof voice.hasVoice !== 'function') return undefined;
  try {
    return voice.hasVoice(key) ? key : undefined;
  } catch (e) {
    return undefined;
  }
}

/* ══════════════════════════════════════════════════════════════════
   Besedilo — vedno prek t(), z zapisanim nadomestnim ključem

   Slovar še nima vprašanj, ki jih ta mod potrebuje (glej STATE.md,
   "Zahtevane spremembe pogodb"). Dokler jih ni, uporabimo obstoječi,
   pomensko najbližji ključ. Otrok nikoli ne vidi surovega ključa.
   ══════════════════════════════════════════════════════════════════ */

function ask(preferred, fallback, params) {
  return has(preferred) ? t(preferred, params) : t(fallback, params);
}

/** Družina o skupinah živali se odpre šele, ko so v slovarju vsa imena skupin. */
function groupKeysReady() {
  return (
    has('quiz.group.dinosaur') && has('quiz.group.pterosaur') && has('quiz.group.marineReptile')
  );
}

/* ══════════════════════════════════════════════════════════════════
   Silhuete — vektorji po telesnih tipih

   Vsak lik je narisan v polju 200 × 120, obrnjen v desno, s tlemi pri
   y ≈ 112. Poteze (noge, vratovi) so narisane PRED telesom, da se
   priključki skrijejo pod trup. Razpoznavni znak (plošče, kij, greben,
   jadro, krila, plavuti) je vedno pretiran — silhueta mora biti berljiva
   pri iztegnjeni roki in v velikosti kartice.
   ══════════════════════════════════════════════════════════════════ */

/** Trup velikega teropoda (T. rex, Alozaver, Gigantozaver). */
const BODY_THEROPOD_BIG =
  'M196 44 C186 33 168 31 154 36 C140 41 130 45 118 49 C108 52 100 50 92 50 ' +
  'C80 51 72 54 64 57 L6 64 L64 63 C74 66 84 70 94 76 C108 84 124 84 136 77 ' +
  'C148 70 156 61 164 57 L194 52 Z';

/** Trup vitkega teropoda (Kompsognat, Eoraptor, Velociraptor). */
const BODY_THEROPOD_SMALL =
  'M188 52 C180 45 168 45 158 49 C146 54 136 58 124 62 C114 65 106 64 98 64 ' +
  'C86 65 76 67 66 69 L6 76 L66 75 C76 78 86 82 96 86 C108 91 120 90 130 84 ' +
  'C142 76 150 68 158 64 L186 58 Z';

/**
 * Vratovi in repi so POLNI liki, ne poteze: poteza enake debeline naredi iz
 * sauropoda uteži na palici. Klin (štirikotnik od širokega ramena proti ozki
 * glavi) da liku maso in smer.
 */

const ARCHETYPES = {
  /* Veliki teropod: ogromna glava, drobne roke, debel rep. */
  theropodBig: {
    fills: [BODY_THEROPOD_BIG],
    strokes: [
      ['M100 68 L106 90 L96 106 L110 111', 11],
      ['M114 70 L120 92 L110 108 L124 112', 11],
      ['M148 66 L156 76 L150 82', 5]
    ]
  },

  /* Vitek teropod: majhna glava, dolg rep, lahke noge. */
  theropodSmall: {
    fills: [BODY_THEROPOD_SMALL],
    strokes: [
      ['M100 74 L106 92 L98 106 L110 111', 8],
      ['M112 76 L118 94 L110 108 L122 112', 8],
      ['M146 70 L154 78 L149 84', 4]
    ]
  },

  /* Velociraptor: pernata pahljača na koncu repa in srpast krempelj na nogi. */
  raptor: {
    fills: [
      BODY_THEROPOD_SMALL,
      'M4 74 L30 66 L34 72 L8 82 Z'
    ],
    strokes: [
      ['M100 74 L106 92 L98 106 L112 110', 8],
      ['M112 76 L118 94 L110 108 L124 112', 8],
      ['M110 108 C112 100 110 94 104 90', 4],
      ['M146 70 C154 76 158 82 158 88', 4]
    ]
  },

  /* Galimim: dolge noge, dolg vrat, drobna glava brez zob. */
  ostrichDino: {
    fills: [
      'M120 64 C112 58 98 58 88 62 C78 66 70 70 60 72 L6 80 L60 78 ' +
      'C70 82 80 86 90 88 C102 90 114 86 122 78 Z',
      'M162 40 C172 36 180 40 178 46 C176 51 166 53 160 49 Z'
    ],
    strokes: [
      ['M118 66 C136 60 150 52 162 44', 8],
      ['M96 76 L104 96 L94 110 L108 112', 8],
      ['M108 78 L116 98 L106 110 L120 112', 8]
    ]
  },

  /* Spinozaver: dolg krokodilji gobec in visoko jadro. */
  sail: {
    fills: [
      BODY_THEROPOD_BIG,
      'M78 50 C92 16 134 12 158 42 L148 46 C128 24 100 26 88 54 Z',
      'M194 40 L200 46 L192 52 L166 56 L168 44 Z'
    ],
    strokes: [
      ['M100 68 L106 90 L96 106 L110 111', 11],
      ['M114 70 L120 92 L110 108 L124 112', 11],
      ['M148 66 L156 76 L150 82', 5]
    ]
  },

  /* Brahiozaver: sprednje noge daljše, vrat strmo navzgor kot pri žirafi.
     Noge so v DVEH paru z vidno vrzeljo — štiri palice skupaj naredijo pajka. */
  sauropodTall: {
    fills: [
      'M46 70 C46 50 78 42 106 49 C126 54 130 82 106 90 C76 98 46 88 46 70 Z',
      'M102 54 L116 44 L158 14 L148 4 Z',
      'M146 2 C158 -2 168 4 166 11 C164 17 152 19 144 14 Z',
      'M50 66 L48 84 L4 56 Z'
    ],
    strokes: [
      ['M112 80 L116 112', 12],
      ['M100 84 L102 112', 12],
      ['M64 84 L60 112', 12],
      ['M52 82 L48 112', 12]
    ]
  },

  /* Argentinozaver: ogromen trup, vrat bolj vodoraven, rep zelo dolg. */
  sauropodLong: {
    fills: [
      'M40 70 C40 48 76 40 108 48 C132 54 136 84 108 92 C74 100 40 90 40 70 Z',
      'M106 56 L118 46 L176 32 L178 44 Z',
      'M172 30 C184 26 194 32 192 39 C190 45 178 47 170 42 Z',
      'M46 66 L44 84 L2 52 Z'
    ],
    strokes: [
      ['M114 84 L118 112', 13],
      ['M102 86 L104 112', 13],
      ['M62 86 L58 112', 13],
      ['M50 84 L46 112', 13]
    ]
  },

  /* Diplodok: vodoraven vrat spredaj, bičast rep zadaj — skoraj polovica dolžine. */
  diplodocid: {
    fills: [
      'M52 70 C52 54 82 47 106 53 C126 58 128 82 106 89 C80 96 52 84 52 70 Z',
      'M104 58 L114 51 L178 40 L179 50 Z',
      'M174 38 C184 35 192 39 190 45 C188 50 178 51 172 47 Z',
      'M56 66 L54 80 L2 40 Z'
    ],
    strokes: [
      ['M108 82 L112 112', 11],
      ['M98 84 L100 112', 11],
      ['M66 84 L62 112', 11],
      ['M56 82 L52 112', 11]
    ]
  },

  /* Triceratops: ovratni ščit, dva dolga roga nad očmi, rog na nosu, kljun. */
  ceratopsian: {
    fills: [
      'M36 70 C36 52 68 44 96 52 C114 58 116 84 94 91 C66 99 36 84 36 70 Z',
      'M104 40 C122 24 152 26 160 46 C164 57 157 70 146 74 L118 76 C104 72 96 54 104 40 Z',
      'M146 56 C160 54 174 60 180 68 C172 75 156 77 144 74 Z',
      'M170 62 L178 48 L180 64 Z',
      'M40 68 L38 84 L6 62 Z'
    ],
    strokes: [
      ['M148 54 L164 26', 7],
      ['M132 56 L142 26', 7],
      ['M98 86 L100 112', 12],
      ['M88 88 L86 112', 12],
      ['M56 86 L52 112', 12],
      ['M46 84 L42 112', 12]
    ]
  },

  /* Protoceratops: majhen ščit brez rogov, močan papagajski kljun. */
  frillSmall: {
    fills: [
      'M48 76 C48 62 74 55 96 62 C112 67 114 89 94 95 C70 101 48 90 48 76 Z',
      'M104 56 C116 44 140 46 146 60 C150 69 143 79 134 81 L116 82 C106 79 100 64 104 56 Z',
      'M134 66 C146 64 157 70 161 76 C153 81 141 82 132 80 Z',
      'M52 76 L50 90 L20 72 Z'
    ],
    strokes: [
      ['M100 90 L102 112', 10],
      ['M90 92 L88 112', 10],
      ['M62 90 L58 112', 10],
      ['M52 88 L48 112', 10]
    ]
  },

  /* Stegozaver: lok plošč po hrbtu, nizka glava, bodice na repu. */
  stegosaur: {
    fills: [
      'M38 74 C44 52 76 42 104 52 C124 59 126 84 102 92 C70 100 34 90 38 74 Z',
      'M104 62 L116 56 L160 76 L154 86 Z',
      'M154 74 C168 72 178 78 180 84 C172 91 156 91 148 86 Z',
      'M36 72 L42 54 L50 68 Z',
      'M48 62 L58 36 L70 58 Z',
      'M68 52 L78 24 L92 48 Z',
      'M90 48 L100 26 L114 52 Z',
      'M40 78 L38 92 L6 74 Z'
    ],
    strokes: [
      ['M22 76 L2 60', 5],
      ['M22 84 L2 84', 5],
      ['M104 88 L106 112', 12],
      ['M92 90 L90 112', 12],
      ['M62 88 L58 112', 12],
      ['M50 86 L46 112', 12]
    ]
  },

  /* Ankilozaver: nizek oklep, kratke noge in kostni kij na repu. */
  ankylosaur: {
    fills: [
      'M44 80 C52 64 92 56 120 66 C138 72 138 92 116 97 C86 104 42 94 44 80 Z',
      'M126 72 C140 70 150 76 150 84 C150 92 138 96 126 93 Z',
      'M58 66 L62 54 L70 65 Z',
      'M78 60 L83 47 L92 59 Z',
      'M98 59 L104 47 L112 60 Z',
      'M46 84 L44 98 L24 90 Z',
      'M26 80 C40 80 40 98 26 98 C12 98 12 80 26 80 Z'
    ],
    strokes: [
      ['M114 94 L116 110', 11],
      ['M102 96 L100 110', 11],
      ['M70 96 L66 110', 11],
      ['M58 94 L54 110', 11]
    ]
  },

  /* Parazavrolof: dolg votel greben nazaj z glave. */
  hadrosaurCrest: {
    fills: [
      'M180 56 C172 48 158 47 146 51 C132 56 122 62 108 66 C96 69 86 68 76 68 ' +
      'L8 76 L76 78 C86 82 96 88 108 91 C122 94 136 90 148 82 C158 75 166 70 174 66 Z',
      'M182 52 C170 41 156 35 144 33 L142 41 C152 44 164 50 174 59 Z'
    ],
    strokes: [
      ['M104 78 L110 96 L100 108 L114 112', 10],
      ['M118 80 L124 98 L114 108 L128 112', 10],
      ['M150 72 L160 80 L154 86', 5]
    ]
  },

  /* Igvanodon: podoben hadrozavru, brez grebena, s palčno bodico. */
  iguanodont: {
    fills: [
      'M182 58 C174 50 160 49 148 53 C134 58 124 64 110 68 C98 71 88 70 78 70 ' +
      'L8 78 L78 80 C88 84 98 90 110 93 C124 96 138 92 150 84 C160 77 168 72 176 68 Z',
      'M186 54 L198 60 L186 66 L172 64 L172 56 Z'
    ],
    strokes: [
      ['M104 80 L110 98 L100 108 L114 112', 10],
      ['M118 82 L124 100 L114 108 L128 112', 10],
      ['M152 74 L162 82', 5],
      ['M162 82 L172 76', 4]
    ]
  },

  /* Pahicefalozaver: debela kostna kupola na glavi. */
  dome: {
    fills: [
      BODY_THEROPOD_SMALL,
      'M158 36 C176 34 188 44 184 55 C180 65 160 68 150 60 C142 53 145 38 158 36 Z',
      'M182 58 L198 63 L182 69 Z'
    ],
    strokes: [
      ['M100 74 L106 92 L98 106 L110 111', 9],
      ['M112 76 L118 94 L110 108 L122 112', 9],
      ['M146 70 L154 78 L149 84', 4]
    ]
  },

  /* Terizinozaver: trebušast trup, dolg vrat, ogromni kremplji. */
  therizinosaur: {
    fills: [
      'M54 70 C54 48 88 40 112 51 C134 61 132 90 106 96 C76 102 54 88 54 70 Z',
      'M108 56 L122 48 L154 20 L144 12 Z',
      'M140 10 C152 6 162 10 160 17 C158 23 146 25 138 20 Z',
      'M58 70 L56 86 L16 62 Z'
    ],
    strokes: [
      ['M108 66 C122 72 130 80 134 88', 8],
      ['M134 86 L168 92', 7],
      ['M134 90 L160 110', 7],
      ['M132 82 L162 72', 7],
      ['M100 92 L106 112', 13],
      ['M80 94 L74 112', 13]
    ]
  },

  /* Plateozaver: prasauropod — dolg vrat, vitek trup, dvonožna drža. */
  prosauropod: {
    fills: [
      'M70 66 C70 52 94 45 112 52 C128 58 128 80 108 86 C88 92 70 80 70 66 Z',
      'M106 56 L120 48 L166 26 L172 36 Z',
      'M164 22 C176 18 186 23 184 30 C182 36 170 38 162 33 Z',
      'M74 64 L72 78 L6 56 Z'
    ],
    strokes: [
      ['M102 82 L110 112', 11],
      ['M86 84 L82 112', 11],
      ['M110 66 L124 76', 5]
    ]
  },

  /* Pteranodon: leteči plazilec — razpeta krila, greben nazaj, dolg kljun. */
  pterosaur: {
    fills: [
      'M120 50 C110 30 80 12 44 6 C58 26 84 45 108 55 Z',
      'M116 66 C104 79 78 93 46 99 C64 85 92 72 110 64 Z',
      'M158 54 C146 48 128 46 112 48 C100 50 92 54 92 59 C92 64 102 67 116 68 C132 69 148 64 158 60 Z',
      'M158 52 L200 43 L196 52 L162 63 Z',
      'M158 50 C150 40 142 33 133 30 C141 41 150 48 156 55 Z'
    ],
    strokes: [['M106 67 L94 78', 4]]
  },

  /* Mozazaver: morski plazilec — plavuti in repna zastava, brez nog. */
  mosasaur: {
    fills: [
      'M188 56 C177 44 150 39 118 43 C86 47 52 56 28 64 C52 73 86 81 118 81 C150 81 178 70 188 63 Z',
      'M28 64 L9 38 L18 64 L9 92 Z',
      'M126 77 C122 91 110 99 97 97 C107 89 116 83 120 75 Z',
      'M76 74 C72 87 62 94 51 92 C60 86 67 79 71 71 Z',
      'M120 47 C112 35 100 29 91 29 C100 38 108 44 114 50 Z'
    ],
    strokes: [['M186 58 L152 57', 3]]
  }
};

/** Kateri telesni tip pripada kateri živali. */
const ARCHETYPE_BY_DINO = {
  tyrannosaurus: 'theropodBig',
  giganotosaurus: 'theropodBig',
  allosaurus: 'theropodBig',
  spinosaurus: 'sail',
  velociraptor: 'raptor',
  compsognathus: 'theropodSmall',
  eoraptor: 'theropodSmall',
  gallimimus: 'ostrichDino',
  brachiosaurus: 'sauropodTall',
  argentinosaurus: 'sauropodLong',
  diplodocus: 'diplodocid',
  triceratops: 'ceratopsian',
  protoceratops: 'frillSmall',
  stegosaurus: 'stegosaur',
  ankylosaurus: 'ankylosaur',
  parasaurolophus: 'hadrosaurCrest',
  iguanodon: 'iguanodont',
  pachycephalosaurus: 'dome',
  therizinosaurus: 'therizinosaur',
  plateosaurus: 'prosauropod',
  pteranodon: 'pterosaur',
  mosasaurus: 'mosasaur'
};

/** Telesni tip živali (ali null, če je ne poznamo). */
export function archetypeOf(dinoId) {
  return ARCHETYPE_BY_DINO[dinoId] || null;
}

/**
 * Vizualne družine. Nekateri telesni tipi so si na silhueti pošteno rečeno
 * preveč podobni (štirje dolgovrati sauropodi; drobni teropodi; dva dvonožna
 * rastlinojeda). Znotraj družine je razlika stvar razmerij, ne oblike, zato v
 * isti nalogi nikoli ne nastopita dva lika iz iste družine — raje manj izbir
 * kot vprašanje, ki ga tudi odrasel ne bi rešil.
 */
const SILHOUETTE_FAMILY = {
  sauropodTall: 'longneck',
  sauropodLong: 'longneck',
  diplodocid: 'longneck',
  prosauropod: 'longneck',
  theropodSmall: 'smallTheropod',
  raptor: 'smallTheropod',
  ostrichDino: 'smallTheropod',
  iguanodont: 'bipedHerbivore',
  hadrosaurCrest: 'bipedHerbivore'
};

/** Vizualna družina lika; samostojni liki so sami sebi družina. */
export function silhouetteFamily(dinoId) {
  const arche = archetypeOf(dinoId);
  if (!arche) return null;
  return SILHOUETTE_FAMILY[arche] || arche;
}

let inkCache;

/**
 * Barva silhuete iz tokena `--ink-900`. Silhueta gre v `<img>`, kjer CSS
 * spremenljivke strani ne veljajo — barvo moramo zapeči v sam SVG. Beremo jo
 * iz tokena, da v tem modulu ni nobene trde vrednosti; brez DOM-a vrne prazno
 * in družina silhuet se tiho izpusti.
 */
function inkColor() {
  if (inkCache !== undefined) return inkCache;
  inkCache = '';
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      const value = getComputedStyle(document.documentElement).getPropertyValue('--ink-900');
      inkCache = (value || '').trim();
    }
  } catch (e) {
    inkCache = '';
  }
  return inkCache;
}

/**
 * Silhueta kot SVG niz.
 * @param {string} dinoId
 * @param {string} color barva iz tokena (klicatelj jo poda, dev strani svojo)
 * @returns {string} prazen niz, če živali ali barve ni
 */
export function silhouetteSvg(dinoId, color) {
  const arche = ARCHETYPES[ARCHETYPE_BY_DINO[dinoId]];
  if (!arche || !color) return '';
  const strokes = (arche.strokes || [])
    .map(([d, w]) => `<path d="${d}" fill="none" stroke-width="${w}"/>`)
    .join('');
  const fills = arche.fills.map((d) => `<path d="${d}"/>`).join('');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" ' +
    `fill="${color}" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">` +
    strokes +
    fills +
    '</svg>'
  );
}

const uriCache = new Map();

/** Silhueta kot `data:` URI za `<img>`; prazen niz, če je ni mogoče narisati. */
export function silhouetteDataUri(dinoId) {
  if (uriCache.has(dinoId)) return uriCache.get(dinoId);
  const svg = silhouetteSvg(dinoId, inkColor());
  const uri = svg ? 'data:image/svg+xml,' + encodeURIComponent(svg) : '';
  uriCache.set(dinoId, uri);
  return uri;
}

/* ══════════════════════════════════════════════════════════════════
   Mostički — razčlemba in revizija

   Mostiček je stavek iz `dinos.js` ("Težak kot 7 slonov."). Iz njega
   preberemo ŠTEVILO in SIDRO, nato preverimo, ali račun drži glede na
   `lengthM` oz. `weightKg`. Isti revizor uporablja contact-sheet, zato
   je vir resnice en sam.
   ══════════════════════════════════════════════════════════════════ */

/** Osnove sider, urejene od najdaljše proti najkrajši ("avtobus" pred "avt"). */
const STEMS = (() => {
  const list = [];
  for (const anchor of BENCHMARK_ANCHORS) {
    for (const code of Object.keys(anchor.stems || {})) {
      for (const stem of anchor.stems[code]) list.push({ stem: stem.toLowerCase(), code, anchor });
    }
  }
  return list.sort((a, b) => b.stem.length - a.stem.length);
})();

/**
 * Revizija enega mostička.
 * @param {object} dino vnos iz DINOS
 * @param {'sl'|'en'} langCode
 * @returns {{ok:boolean, reason:string, text:string, count:number|null,
 *            anchor:object|null, dim:string|null, actual:number|null,
 *            expected:number|null, delta:number|null}}
 */
export function benchmarkAudit(dino, langCode) {
  const code = langCode === 'en' ? 'en' : 'sl';
  const empty = {
    ok: false,
    reason: 'missing',
    text: '',
    count: null,
    anchor: null,
    dim: null,
    actual: null,
    expected: null,
    delta: null
  };
  if (!dino || !dino.benchmark || typeof dino.benchmark[code] !== 'string') return empty;

  const text = dino.benchmark[code];
  const digits = text.match(/\d+/);
  if (!digits) return { ...empty, text, reason: 'noNumber' };
  const count = Number(digits[0]);

  const lower = text.toLowerCase();
  const hit = STEMS.find((s) => s.code === code && lower.includes(s.stem));
  if (!hit) return { ...empty, text, count, reason: 'noAnchor' };

  const anchor = hit.anchor;
  const actual = anchor.dim === 'length' ? Number(dino.lengthM) : Number(dino.weightKg);
  if (!Number.isFinite(actual) || actual <= 0) {
    return { ...empty, text, count, anchor, dim: anchor.dim, reason: 'noMeasure' };
  }

  const expected = count * anchor.value;
  const delta = Math.abs(expected - actual) / actual;
  return {
    ok: delta <= BENCHMARK_TOLERANCE,
    reason: delta <= BENCHMARK_TOLERANCE ? 'ok' : 'offBy',
    text,
    count,
    anchor,
    dim: anchor.dim,
    actual,
    expected,
    delta
  };
}

/** Revizija vseh mostičkov v obeh jezikih — uporablja jo dev/contact-sheet.html. */
export function auditAllBenchmarks() {
  return DINOS.map((dino) => ({
    id: dino.id,
    sl: benchmarkAudit(dino, 'sl'),
    en: benchmarkAudit(dino, 'en')
  }));
}

/** Mostiček z izpuščenim številom: "Težak kot 7 slonov." → "Težak kot ? slonov." */
function clozeBenchmark(text) {
  return text.replace(/\d+/, '?');
}

/* ══════════════════════════════════════════════════════════════════
   Pomožno
   ══════════════════════════════════════════════════════════════════ */

function normalizeBand(band) {
  return bands.includes(band) ? band : bands[0];
}

/** Tiha milost (`mercy` = 1) vzorči lažji konec pasu — en korak, nikoli dva. */
function normalizeDifficulty(difficulty, mercy) {
  let i = LEVELS.indexOf(difficulty);
  if (i < 0) i = 1;
  if (mercy) i = Math.max(0, i - 1);
  return LEVELS[i];
}

function clampWeight(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, n));
}

/** Koliko izbir pri dani težavnosti (nikoli več, kot je na voljo vsebine). */
function choiceCount(difficulty, max) {
  const wanted = difficulty === 'easy' ? 2 : difficulty === 'med' ? 3 : 4;
  return Math.max(2, Math.min(wanted, max));
}

/** Jezik beremo iz store-a; i18n ga sam poravnava ob vsakem dostopu. */
function langCode() {
  try {
    return store.lang() === 'en' ? 'en' : 'sl';
  } catch (e) {
    return 'sl';
  }
}

/** Ime živali v trenutnem jeziku; slovenščina je varovalka, ne privzetek. */
function nameOf(dino) {
  return (dino && dino.name && (dino.name[langCode()] || dino.name.sl)) || '';
}

/** Odklenjene živali v vrstnem redu kataloga (stabilno za isto seme). */
function unlockedDinos() {
  try {
    return DINOS.filter((d) => store.isUnlocked(d.id));
  } catch (e) {
    return [];
  }
}

function withUnit(value, unitKey) {
  return `${formatNumber(value)} ${t(`museum.unit.${unitKey}`)}`;
}

/** Ime pred vprašanjem: "Brahiozaver · Koliko je tisočic?" (brez imena, če je ni). */
function withName(dino, question) {
  return dino ? `${nameOf(dino)} · ${question}` : question;
}

/**
 * Vir mer za številske naloge: najprej ODKLENJENE živali (z imenom), nato
 * preostanek kataloga BREZ imena. Brezimna mera ne izda zaklenjene kartice,
 * poskrbi pa, da runda ne obtiči pri enem samem številu — otrok z eno kartico
 * bi sicer desetkrat dobil isto težo.
 */
function measurePool(rng, unlocked) {
  const open = new Set(unlocked.map((d) => d.id));
  return shuffle(rng, unlocked)
    .map((dino) => ({ dino, named: true }))
    .concat(shuffle(rng, DINOS.filter((d) => !open.has(d.id))).map((dino) => ({ dino, named: false })));
}

/* ══════════════════════════════════════════════════════════════════
   Gradniki nalog
   Vsak vrne Task ali null (če vsebina ne dopušča poštene naloge).
   ══════════════════════════════════════════════════════════════════ */

/** Prehrana: rastlinojed / mesojed / vsejed — ikona in beseda skupaj. */
function dietTask({ rng, difficulty, unlocked, avoid }) {
  const dino = pickFresh(rng, unlocked, (d) => `dq:diet:${d.id}`, avoid);
  if (!dino) return null;

  const answer = DIETS.includes(dino.diet) ? dino.diet : 'carnivore';
  // Vsejed brez obeh skrajnosti ni vprašanje — takrat vedno tri izbire.
  const wanted = answer === 'omnivore' ? 3 : choiceCount(difficulty, 3);
  const others = DIETS.filter((d) => d !== answer);
  const options = [answer, ...sample(rng, others, wanted - 1)];

  return {
    id: `dq:diet:${dino.id}`,
    bucket: BUCKET.diet,
    difficulty,
    stimulus: {
      kind: 'text',
      value: nameOf(dino),
      sub: t('task.whatDinoAte'),
      audio: audioKey('task.whatDinoAte')
    },
    input: {
      kind: 'choices',
      choices: shuffle(rng, options).map((key) => ({
        value: key,
        label: t(`museum.diet.${key}`),
        emoji: DIET_EMOJI[key]
      }))
    },
    answer
  };
}

/** Doba: trias / jura / kreda. */
function periodTask({ rng, difficulty, unlocked, avoid }) {
  const dino = pickFresh(rng, unlocked, (d) => `dq:period:${d.id}`, avoid);
  if (!dino) return null;

  const answer = PERIODS.includes(dino.period) ? dino.period : 'cretaceous';
  const others = PERIODS.filter((p) => p !== answer);
  const options = [answer, ...sample(rng, others, choiceCount(difficulty, 3) - 1)];

  return {
    id: `dq:period:${dino.id}`,
    bucket: BUCKET.period,
    difficulty,
    stimulus: {
      kind: 'text',
      value: nameOf(dino),
      sub: ask('quiz.ask.period', 'museum.fact.period'),
      audio: audioKey('quiz.ask.period')
    },
    input: {
      kind: 'choices',
      choices: shuffle(rng, options).map((key) => ({
        value: key,
        label: t(`museum.period.${key}`)
      }))
    },
    answer
  };
}

/**
 * Skupina živali: dinozaver / leteči plazilec / morski plazilec.
 * Odpre se šele, ko so v slovarju imena skupin. Pteranodon in Mozazaver sta
 * pogosteje na vrsti — razlika je ravno pri njiju tisto, kar se učimo.
 */
function groupTask({ rng, difficulty, unlocked, avoid }) {
  if (!groupKeysReady()) return null;
  const odd = unlocked.filter((d) => d.group !== 'dinosaur');
  const source = odd.length && rng() < 0.6 ? odd : unlocked;
  const dino = pickFresh(rng, source, (d) => `dq:group:${d.id}`, avoid);
  if (!dino) return null;

  const answer = GROUP_KEY[dino.group] || 'dinosaur';
  const others = Object.values(GROUP_KEY).filter((g) => g !== answer);
  const options = [answer, ...sample(rng, others, choiceCount(difficulty, 3) - 1)];

  return {
    id: `dq:group:${dino.id}`,
    bucket: BUCKET.group,
    difficulty,
    stimulus: {
      kind: 'text',
      value: nameOf(dino),
      sub: ask('quiz.ask.group', 'task.quiz'),
      audio: audioKey('quiz.ask.group')
    },
    input: {
      kind: 'choices',
      choices: shuffle(rng, options).map((key) => ({
        value: key,
        label: t(`quiz.group.${key}`)
      }))
    },
    answer
  };
}

/**
 * Silhueta → ime. Motilci so obvezno iz DRUGE vizualne družine, sicer bi bili
 * dve kartici videti enako in naloga ne bi bila rešljiva.
 */
function silhouetteTask({ rng, difficulty, unlocked, avoid }) {
  if (!inkColor()) return null;
  const drawable = unlocked.filter((d) => silhouetteDataUri(d.id));
  if (drawable.length < 2) return null;

  const dino = pickFresh(rng, drawable, (d) => `dq:sil:${d.id}`, avoid);
  if (!dino) return null;

  const mine = silhouetteFamily(dino.id);
  const pool = drawable.filter((d) => d.id !== dino.id && silhouetteFamily(d.id) !== mine);
  if (!pool.length) return null;

  // Vsak motilec še mora biti iz svoje družine — brez dveh enakih kartic.
  const distractors = [];
  const usedTypes = new Set([mine]);
  for (const candidate of shuffle(rng, pool)) {
    const type = silhouetteFamily(candidate.id);
    if (usedTypes.has(type)) continue;
    usedTypes.add(type);
    distractors.push(candidate);
    if (distractors.length >= choiceCount(difficulty, drawable.length) - 1) break;
  }
  if (!distractors.length) return null;

  const options = shuffle(rng, [dino, ...distractors]);
  const isDino = dino.group === 'dinosaur';

  return {
    id: `dq:sil:${dino.id}`,
    bucket: BUCKET.silhouette,
    difficulty,
    stimulus: {
      kind: 'image',
      value: silhouetteDataUri(dino.id),
      sub: isDino ? t('task.whichDino') : ask('quiz.ask.silhouette', 'task.quiz'),
      audio: audioKey(isDino ? 'task.whichDino' : 'quiz.ask.silhouette')
    },
    input: {
      kind: 'choices',
      choices: options.map((d) => ({ value: d.id, label: nameOf(d) }))
    },
    answer: dino.id
  };
}

/**
 * Kdo je težji / daljši — magnituda v praksi.
 * Razmerje mora biti dovolj veliko, da odgovor ni stvar okusa: pri lahki
 * nalogi je razlika večkratna, pri težki še vedno jasna (nikoli pod 1,2×).
 */
const COMPARE_RATIO = { easy: 4, med: 2, hard: 1.2 };

function compareTask({ rng, difficulty, unlocked, avoid }) {
  if (unlocked.length < 2) return null;
  const dim = rng() < 0.5 ? 'weight' : 'length';
  const valueOf = (d) => (dim === 'weight' ? Number(d.weightKg) : Number(d.lengthM));
  const minRatio = COMPARE_RATIO[difficulty] || 2;

  // Sestavi vse pare in obdrži tiste z dovolj jasno razliko.
  const pairs = [];
  const relaxed = [];
  for (let i = 0; i < unlocked.length; i++) {
    for (let j = i + 1; j < unlocked.length; j++) {
      const a = unlocked[i];
      const b = unlocked[j];
      const va = valueOf(a);
      const vb = valueOf(b);
      if (!Number.isFinite(va) || !Number.isFinite(vb) || va === vb) continue;
      const ratio = Math.max(va, vb) / Math.min(va, vb);
      if (ratio < 1.2) continue; // premajhna razlika = nepošteno vprašanje
      relaxed.push([a, b]);
      if (ratio >= minRatio) pairs.push([a, b]);
    }
  }
  const usable = pairs.length ? pairs : relaxed;
  if (!usable.length) return null;

  const pairId = (p) => `dq:cmp:${dim}:${[p[0].id, p[1].id].sort().join('|')}`;
  const chosen = pickFresh(rng, usable, pairId, avoid);
  if (!chosen) return null;

  const [a, b] = chosen;
  const winner = valueOf(a) > valueOf(b) ? a : b;
  const question = dim === 'weight'
    ? ask('quiz.ask.heavier', 'task.whichBigger')
    : ask('quiz.ask.longer', 'task.whichBigger');

  // Sliki dodamo samo, kadar sta vizualni družini različni — dve podobni
  // silhueti bi bili zavajajoči; takrat ostaneta sami imeni.
  const distinct = silhouetteFamily(a.id) !== silhouetteFamily(b.id) && !!inkColor();
  const card = (d) => {
    const uri = distinct ? silhouetteDataUri(d.id) : '';
    return uri ? { value: d.id, label: nameOf(d), image: uri } : { value: d.id, label: nameOf(d) };
  };

  return {
    id: pairId(chosen),
    bucket: BUCKET.compare,
    difficulty,
    stimulus: {
      kind: 'text',
      value: question,
      sub: t(dim === 'weight' ? 'museum.fact.weight' : 'museum.fact.length'),
      audio: audioKey(dim === 'weight' ? 'quiz.ask.heavier' : 'quiz.ask.longer')
    },
    input: { kind: 'choices', choices: shuffle(rng, [card(a), card(b)]) },
    answer: winner.id
  };
}

/* ── Križne naloge z matematiko ──────────────────────────────────── */

/** Števka na danem mestu: place 0 = enice. */
function digitAt(value, place) {
  return Math.floor(Math.abs(value) / Math.pow(10, place)) % 10;
}

function placeChoices(rng, value, answer, count) {
  const fromNumber = shuffle(
    rng,
    Array.from(new Set(String(Math.abs(value)).split('').map(Number))).filter((d) => d !== answer)
  );
  const near = [answer + 1, answer - 1, answer + 2, answer - 2, 0, 9].filter(
    (d) => d >= 0 && d <= 9 && d !== answer
  );
  const options = [];
  for (const d of fromNumber.concat(near)) {
    if (options.length >= count - 1) break;
    if (!options.includes(d)) options.push(d);
  }
  return shuffle(rng, [answer, ...options]);
}

/**
 * "35.000 kg — katera števka je na mestu tisočic?"
 * Brez odklenjene kartice naloga ostane, le brez imena: gola številka ne izda
 * zaklenjene živali.
 */
function placeTask({ rng, difficulty, unlocked, avoid }) {
  let spare = null;

  for (const { dino, named } of measurePool(rng, unlocked)) {
    const value = Number(dino.weightKg);
    if (!Number.isFinite(value) || value <= 0) continue;
    const width = String(Math.round(value)).length;

    // Mesta, ki jih število sploh ima. Ničelna števka je vredna vprašanja
    // ("koliko stotic ima 35.000?" → nič), a šele pri težki nalogi.
    const candidates = [];
    for (let place = 0; place < Math.min(width, PLACES.length); place++) {
      const digit = digitAt(value, place);
      if (digit === 0 && difficulty !== 'hard') continue;
      // Lahka naloga ostane pri velikih, dobro vidnih mestih.
      if (difficulty === 'easy' && width >= 4 && place < width - 2) continue;
      if (difficulty === 'med' && width >= 5 && place < width - 3) continue;
      candidates.push(place);
    }
    if (!candidates.length) continue;

    const place = pick(rng, candidates);
    const key = PLACES[place];
    const taskId = `dq:place:${Math.round(value)}:${key}`;
    const answer = digitAt(value, place);
    const question = t('task.placeCount', { place: t(`place.count.${key}`) });

    const task = {
      id: taskId,
      bucket: BUCKET.place,
      difficulty,
      stimulus: {
        kind: 'number',
        value: withUnit(value, 'kg'),
        sub: withName(named ? dino : null, question),
        audio: audioKey('task.placeCount')
      },
      input: { kind: 'choices', choices: placeChoices(rng, value, answer, choiceCount(difficulty, 4)).map((d) => ({ value: d, glyph: String(d) })) },
      answer,
      // Števka kot količina: 5 tisočic je pet polj, ne le znak.
      scaffold: { kind: 'tenframe', data: { value: answer } }
    };

    if (!avoid.includes(taskId)) return task;
    if (!spare) spare = task;
  }
  return spare;
}

/**
 * Mostiček: "35.000 kg — to je kot koliko slonov?"
 * Stavek je avtorski iz `dinos.js`, izpustimo mu samo število; s tem ostane
 * slovnica pravilna, račun pa je preverjen (±15 %) z istim revizorjem kot
 * starševski pregled.
 *
 * SLOVNIČNA PAST: slovenščina sklanja po številu ("2 slona", "4 konji",
 * "7 slonov"). Če bi izpustili število iz stavka "Težak kot 2 slona.", bi
 * oblika "slona" sama izdala odgovor. Zato v tej družini uporabimo SAMO
 * mostičke, katerih število pade v množinsko kategorijo `other` (sl: 5 in več,
 * en: 2 in več), in tudi vsi motilci morajo biti iz iste kategorije — stavek
 * je takrat enako pravilen za vse ponujene odgovore in ničesar ne izda.
 */
const BRIDGE_RANGE = { easy: [5, 8], med: [9, 16], hard: [17, Infinity] };

function bridgeCount(rng, n, count, code) {
  const cands = [n + 1, n - 1, n + 2, n * 2, Math.round(n / 2), n + 3, n - 2, n + 5, n + 10];
  const options = [];
  for (const c of shuffle(rng, cands)) {
    if (options.length >= count - 1) break;
    if (c <= 0 || c === n || options.includes(c)) continue;
    if (pluralForm(code, c) !== pluralForm(code, n)) continue; // enaka slovnična oblika
    options.push(c);
  }
  return shuffle(rng, [n, ...options]);
}

function bridgeTask({ rng, difficulty, unlocked, avoid }) {
  const code = langCode();

  const audits = measurePool(rng, unlocked)
    .map((entry) => ({ ...entry, audit: benchmarkAudit(entry.dino, code) }))
    .filter((x) => x.audit.ok && x.audit.count > 0 && pluralForm(code, x.audit.count) === 'other');
  if (!audits.length) return null;

  const [min, max] = BRIDGE_RANGE[difficulty] || BRIDGE_RANGE.med;
  const inBand = audits.filter((x) => x.audit.count >= min && x.audit.count <= max);
  const usable = inBand.length ? inBand : audits;

  // measurePool je že premešan in ureja prednost (odklenjene najprej), zato
  // tu ne mešamo znova — vzamemo prvo mero, ki v tej rundi še ni bila.
  const chosen =
    usable.find((x) => !avoid.includes(`dq:bridge:${x.dino.id}`)) || usable[0];
  if (!chosen) return null;

  const { dino, audit, named } = chosen;
  const unit = audit.dim === 'length' ? 'm' : 'kg';
  const measure = audit.dim === 'length' ? dino.lengthM : dino.weightKg;

  return {
    id: `dq:bridge:${dino.id}`,
    bucket: BUCKET.bridge,
    difficulty,
    stimulus: {
      kind: 'number',
      value: withUnit(measure, unit),
      sub: withName(named ? dino : null, clozeBenchmark(audit.text)),
      audio: audioKey('task.quiz')
    },
    input: {
      kind: 'choices',
      choices: bridgeCount(rng, audit.count, choiceCount(difficulty, 4), code).map((n) => ({
        value: n,
        glyph: formatNumber(n)
      }))
    },
    answer: audit.count,
    // Do 40 je količina še predstavljiva na okvirjih; nad tem bi bil hrup.
    scaffold: audit.count <= 40 ? { kind: 'tenframe', data: { value: audit.count } } : undefined
  };
}

/* ══════════════════════════════════════════════════════════════════
   Izbira družine in generator
   ══════════════════════════════════════════════════════════════════ */

/** Izbere element, ki še ni v `avoid`; če so vsi porabljeni, vrne naključnega. */
function pickFresh(rng, list, idOf, avoid) {
  if (!list || !list.length) return null;
  const order = shuffle(rng, list);
  for (const item of order) if (!avoid.includes(idOf(item))) return item;
  return order[0];
}

const BUILDERS = {
  diet: dietTask,
  period: periodTask,
  group: groupTask,
  silhouette: silhouetteTask,
  compare: compareTask,
  place: placeTask,
  bridge: bridgeTask
};

/** Katere družine so glede na zbirko sploh mogoče. */
function availableFamilies(unlocked) {
  const n = unlocked.length;
  const list = [];
  if (n >= 1) list.push('diet', 'period');
  if (n >= 1 && groupKeysReady()) list.push('group');
  if (n >= 2) list.push('silhouette', 'compare');
  list.push('place', 'bridge'); // vedno mogoče — brez imen, če je zbirka prazna
  return list;
}

/**
 * @param {{rng:Function, lang?:string, band?:string, difficulty?:string,
 *          weakWeight?:Function, avoid?:string[], mercy?:number, index?:number}} opts
 * @returns {object} Task (CONTRACTS §4)
 */
export function generateTask(opts) {
  const o = opts || {};
  const rng = o.rng;
  if (typeof rng !== 'function') throw new Error('dinoQuiz: generateTask potrebuje rng');
  ensureVoice();

  const band = normalizeBand(o.band);
  const difficulty = normalizeDifficulty(o.difficulty, o.mercy);
  const weightOf = typeof o.weakWeight === 'function' ? o.weakWeight : () => 1;
  const avoid = Array.isArray(o.avoid) ? o.avoid : [];
  const unlocked = unlockedDinos();

  const table = FAMILY_WEIGHTS[band] || FAMILY_WEIGHTS.cards;
  const families = availableFamilies(unlocked);
  const ctx = { rng, difficulty, unlocked, avoid };

  // Uteži: pas postavi težišče, šibka družina pa se pogosteje vrača.
  const bag = families.map((family) => ({
    item: family,
    weight: (table[family] || 0.5) * clampWeight(weightOf(BUCKET[family]))
  }));

  let fallback = null;
  for (let i = 0; i < BUILD_TRIES; i++) {
    const family = weighted(rng, bag);
    if (!family) break;
    const task = BUILDERS[family](ctx);
    if (!task) {
      // Družina je izpadla (premalo kartic) — ne poskušaj je več v tem klicu.
      for (const entry of bag) if (entry.item === family) entry.weight = 0;
      if (bag.every((entry) => entry.weight <= 0)) break;
      continue;
    }
    if (!fallback) fallback = task;
    if (!avoid.includes(task.id)) return task;
  }

  // Zadnja mreža: številski nalogi delujeta tudi s prazno zbirko. Zadnji klic
  // gre namenoma prek celotnega kataloga in po najbolj popustljivih pravilih —
  // runda se nikoli ne sme sesuti zaradi prazne vitrine.
  return (
    fallback ||
    placeTask(ctx) ||
    bridgeTask(ctx) ||
    placeTask({ rng, difficulty: 'hard', unlocked: [], avoid: [] })
  );
}

/* ── Preverjanje ─────────────────────────────────────────────────── */

/**
 * Odgovori so ključi (`herbivore`), id-ji (`tyrannosaurus`) ali števila.
 * Primerjamo prek niza, da gradnik ni dolžan ohraniti tipa.
 */
export function check(task, response) {
  if (!task || response === null || response === undefined) return false;
  return String(response) === String(task.answer);
}
