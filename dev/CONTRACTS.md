# Pogodbe modulov — obvezno branje pred pisanjem kode

Vsak agent piše SAMO svoje datoteke in se drži spodnjih vmesnikov. Nihče ne spreminja tujih datotek; če potrebuješ spremembo tuje pogodbe, jo zapiši v `STATE.md` pod "Zahtevane spremembe pogodb" in nadaljuj z obstoječo.

**Splošna pravila:**
- Vanilla ES moduli, brez build koraka, brez zunanjih knjižnic, brez CDN-jev.
- Vse barve, razmiki, trajanja iz `css/tokens.css`. Nobene trde hex vrednosti v novi kodi.
- Vizualna pravila: `dev/art-bible.md`. Kršitev = kritik zavrne.
- Komentarji in UI besedilo v slovenščini; imena spremenljivk/funkcij v angleščini.
- Animiraj samo `transform` in `opacity`.
- Nikoli `<input>`, `<textarea>` ali `contenteditable` v otroškem UI (nativna tipkovnica se NE sme odpreti).
- Vsaka tap tarča ≥ 64 px (`var(--tap)`).
- Ne uporabljaj `alert`, `confirm`, `prompt`.

---

## 1. `js/engine/store.js` — NAPISANO, ne spreminjaj

```js
import * as store from '../engine/store.js';
store.get() store.lang() store.langKey(id)
store.setLang('sl'|'en')  store.setSound({effects,voice,ambient})
store.modeState(modeId) -> {band, rounds, perfect, nonPerfectStreak, lastPlayedAt}
store.updateMode(modeId, patch)
store.recordAnswer(bucket, firstTryCorrect)   // kliči za VSAKO nalogo
store.weakWeight(bucket) -> number            // 1 = običajno, >1 = šibko
store.weakBuckets(prefix) -> string[]
store.saveRound(snapshot) store.loadRound() store.clearRound()
store.isUnlocked(id) store.grantDino(id, modeId) store.pendingCeremony() store.clearCeremony()
store.noteRoundFinished(perfect) store.roundsToday()
store.exportJSON() store.importJSON(text) store.reset()
```

## 2. `js/engine/rng.js` — NAPISANO, ne spreminjaj

```js
import { mulberry32, int, pick, shuffle, sample, weighted, freshSeed } from '../engine/rng.js';
```
Vsi generatorji nalog uporabljajo PODANI `rng`, nikoli `Math.random()` — sicer se runda ne obnovi enako.

## 3. `js/app/scene-manager.js` — NAPISANO, ne spreminjaj

```js
import { register, go, currentId } from './scene-manager.js';
register({ id, backdrop?, ambient?, enter(el, params), exit?(), update?(dt), onVisibility?(v) });
await go('home');
```
`el` je `<section class="screen">` z `grid-template-rows: auto 1fr auto` (glava / vsebina / vnos).

---

## 4. `js/engine/round.js` — RoundEngine (agent A)

```js
export function startRound({ mode, onFinish }) -> RoundController
export function resumeRound() -> RoundController | null
```

**Task objekt (ustvarijo ga modi, engine ga izriše):**
```js
{
  id: string,                  // stabilen v rundi
  bucket: string,              // DRUŽINA za šibka dejstva, npr. 'add20:cross'
  difficulty: 'easy'|'med'|'hard',
  stimulus: {
    kind: 'number'|'text'|'glyph'|'emoji'|'image'|'audio'|'tenframe'|'placevalue',
    value: any,
    audio?: string,            // ključ posnetka; predvaja ga engine
    sub?: string               // drobna opora pod stimulusom
  },
  flashMs?: number,            // če je nastavljen: pokaži stimulus toliko ms, nato skrij
  input: {
    kind: 'choices'|'keypad'|'splitKeypad'|'digitEntry'|'trace',
    choices?: Array<{value:any, label?:string, glyph?:string, emoji?:string, image?:string}>,
    maxDigits?: number,
    trace?: object             // podatki potez (glej strokes.js)
  },
  answer: any,
  scaffold?: { kind: 'makeTen'|'tenframe'|'placeCards'|'letterAnchor', data: any }
}
```

**Mode modul (`js/modes/*.js`) izvaža:**
```js
export const id = 'math20';
export const bands = ['within10', 'to20', 'cross10'];       // od lažjega proti težjemu
export function generateTask({ rng, lang, band, difficulty, weakWeight, avoid }) -> Task
export function check(task, response) -> boolean            // opcijsko
export const backdrop = 'stage-math';                        // ilustrirano ozadje
export const icon = 'ui/mode-math20';                        // ikona na domačem zaslonu
export const titleKey = 'mode.math20';                       // i18n ključ
```

**Vedenje engine-a (obvezno):**
- Runda = 10 nalog. Šablona težavnosti: 3 `easy`, 4 `med`, 3 `hard`, premešano tako, da prva naloga ni `hard`.
- Brez podvojenih `id`/enakih nalog v rundi (`avoid` seznam se podaja generatorju).
- Šibka dejstva: največ 3 od 10 nalog iz šibkih bucketov, NIKOLI v zadnjem slotu.
- Napačen odgovor → **produkcijski popravek**: zamrzni, pokaži pravilen odgovor + `scaffold`, otrok mora pravilen odgovor enkrat sam vnesti (brez časovnice), šele nato naprej. Naloga se vrne v vrsto z razmikom ≥ 2 nalogi (čist priklic).
- Pike napredka med rundo NE razlikujejo prvič-pravilnih od popravljenih.
- Ob vsakem odgovoru: `store.recordAnswer(bucket, firstTry)` + `store.saveRound(snapshot)`.
- `flashMs`: prikaži stimulus, skrij, nato pokaži vnos. Ob `visibilitychange` med flash fazo → **razveljavi in ponovno predstavi isto nalogo**, nikoli ne šteje kot napaka.
- Konec: `store.noteRoundFinished(perfect)`, `store.clearRound()`, `onFinish({perfect, firstTryCount, tasks})`.
- Odlična runda (10/10 prvič) → klic `unlockFossil(modeId)` iz `js/engine/reward.js`.

## 5. `js/engine/bands.js` — pasovi (agent A)

```js
export function currentBand(modeId, bands) -> string       // začne EN pas pod izkazano ravnjo
export function onRoundFinished(modeId, bands, perfect)    // napreduj/nazaduj + tiha milost
export function mercyLevel(modeId) -> 0|1                  // 1 = vzorči lažji konec pasu
```

## 6. `js/engine/input-widgets.js` — vnosni gradniki (agent B)

Engine je LASTNIK vsega vnosa; modi vnosa ne rišejo.
```js
export function mount(container, inputSpec, { onAnswer, disabled }) -> { destroy(), setDisabled(b), highlight(value) }
```
Vrste: `choices` (2–4 velike izbire), `keypad` (0–9 + potrdi + briši), `splitKeypad` (levo desetice, desno enice — multi-touch po `pointerId`), `digitEntry` (do 7 mest, z ločili), `trace` (sledenje glifu na canvasu).

## 7. `js/engine/audio.js` + `tts.js` (agent C)

```js
export function unlock()                       // kliči na PRVI pointerdown
export function sfx(name)                      // 'tap'|'confirm'|'undo'|'roundEnd'|'dig'
export function say(key) -> Promise            // posnetek iz paketa; tiho, če ga ni
export function ambient(name|null)             // 'camp'|'museum'|null
export function hasVoice(key) -> boolean       // generator izključi zvočne naloge, če ni
```

## 8. `js/content/sl.js` + `en.js` — i18n (agent D)

Enaka shema v obeh. Dostop: `t('mode.math20')`. Manjkajoč ključ vrne ključ (vidno v razvoju).

## 9. `js/engine/reward.js` — nagrada in slovesnost (agent E)

```js
export function unlockFossil(modeId) -> dinoId|null   // žreb BREZ vračanja iz ZAKLENJENIH
export function replayPendingCeremony()               // ob zagonu, če obstaja
```

---

## Testiranje

- Dev strani v `dev/`: `numwords-tests.html`, `strokes-review.html`, `contact-sheet.html`, `widgets-lab.html`.
- Vsaka mora delovati samostojno (odpre se v brskalniku, brez strežniške logike).
