# STATE — Dino Akademija

Stanje elementov. `built` = koda napisana · `in-critique` = pri kritiku · `passed` = kritik navdušen.
Kritik piše pripombe sem; gradbeni agent jih odpravi in vrne v kritiko.

Dokumenti: [art-bible](dev/art-bible.md) · [CONTRACTS](dev/CONTRACTS.md) · [research-branje](dev/research-branje.md)

## Temelji (napisano ročno)

| Element | Stanje |
|---|---|
| Struktura projekta, launch.json (port 8104) | built |
| `dev/art-bible.md` — paleta, tipografija, svetloba, gibanje, prompt niz | built |
| `dev/CONTRACTS.md` — vmesniki modulov | built |
| `css/tokens.css`, `css/fonts.css`, `css/base.css` | built |
| `index.html` — shell, plasti, error banner | built |
| `js/engine/rng.js`, `js/engine/store.js` | built |
| `js/app/scene-manager.js` | built |
| Pisave: Andika 400/700 + Fredoka var (latin + latin-ext) | built |

## Elementi

| # | Element | Agent | Stanje | Zadnje pripombe kritika |
|---|---|---|---|---|
| 1 | RoundEngine + bands | | — | |
| 2 | Vnosni gradniki | B | built | |
| 3 | Audio + TTS + zvočni paket | | — | |
| 4 | i18n vsebina sl/en | | — | |
| 5 | Domači zaslon (tabor) | | — | |
| 6 | Mod: računam do 20 | | — | |
| 7 | Mod: računam do 100 | | — | |
| 8 | Mod: velike črke | | built | |
| 9 | Mod: male črke | | built | |
| 10 | Sledenje glifov (58) | trace | built | |
| 11 | Mod: velika števila + numwords | | built | |
| 12 | Dino podatki (22) | | — | |
| 13 | Muzej | museum | built | |
| 14 | Izkopna slovesnost | ceremony | built | |
| 15 | Mod: dino kviz | | built | |
| 16 | Starševski kotiček | parent | built | |
| 17 | Ilustracije (GPT) | | — | |
| 18 | PWA (manifest, SW) | | — | |

## Okostje ⇄ živa žival (novo, potrjeno z uporabnikom)

Muzejska kartica pokaže **izkopano okostje**; ko otrok pritisne in **drži**, se
meso pretopi nazaj na kosti, ob spustu spet postane fosil. Deluje samo, ker sta
sliki generirani v paru (isti izrez, ista drža) — postopek je v
[image-prompts §F](dev/image-prompts.md).

- `js/scenes/dino-art.js` — `mountDinoArt(dino, {fallback, label, hold})`
- Poti: `assets/img/fossils/<id>.webp` (kosti) + `assets/img/dinos/<id>.webp` (živa)
- Degradacija: obe sliki → gesta · samo ena → mirna slika · nobene → SVG silhueta
- Kartica se **ne obrne več sama** na dejstva; obrat je otrokov tap (sprednja
  stran je zdaj žival, ne le okvir). V mreži gesta ni aktivna (kartica premajhna).
- Slike: 1/22 parov (tiranozaver). Ostalih 21 čaka na generiranje.
- `tools/to-webp.py` — `sips` na tem macOS-u WebP-a NE zna zapisati; uporablja se Pillow.

## Ambient odstranjen

Zanka šuma v ozadju je odstranjena (`audio.js → ambient()` je zdaj no-op; stikala
v starševskem kotičku ni več). Na zvočniku telefona ni brala kot nočni tabor,
ampak kot pokvarjen zvočnik, in je med učenjem motila. Zvok ostane samo tam,
kjer nekaj pomeni: odziv na dotik in govor.

## Naslikane ilustracije namesto SVG

Uporabnik je ročno kodirane SVG nadomestke zavrnil kot pregenerične. Vse scene
in ikone dobijo naslikane slike iz ChatGPT (`dev/image-prompts.md`).

- `js/app/art.js` — `mountBackdrop(layer, name)`, `mountIcon(src, fallbackSvg)`, `probeImage(src)`
- Ozadja: `assets/img/scenes/{camp/camp,museum/hall,dig/field,stage-*}.webp`
- Ikone: `assets/img/ui/mode-<stationId>.webp`
- Nadomestni SVG ostane in se tiho umakne, ko slika obstaja → app deluje brez slik.
- Ena cela naslikana scena + počasen Ken Burns namesto lepljenja AI parallax plasti
  (izrezane AI plasti se poznajo po robovih in neujemanju svetlobe).

**Past, ki me je dvakrat ujela:** v `const CSS = \`…\`` NIKOLI ne piši backtickov
v komentarjih — predčasno zaključijo template literal in modul ne prevede.

## Napaki, najdeni med vgradnjo slik

1. **Domači zaslon je iskal napačna modula** — `modes/big-numbers.js` in
   `modes/dino-quiz.js`, datoteki pa sta `bignumbers.js` in `dinoquiz.js`.
   Ta dva moda se sploh nista odprla. Popravljeno v `STATIONS`.
2. **Prejšnji zaslon je ostal viden in klikljiv pod novim.** `scene-manager.go()`
   staro sceno odstrani šele, ko se `enter()` razreši, `round.js` pa je v
   `enter()` čakal na demo nalogo — ves čas demota sta bila na zaslonu dva
   zaslona hkrati (najbolj vidno ob prehodu iz slovesnosti). Demo zdaj teče kot
   faza znotraj runde (`startController()` po njem), `enter()` pa se razreši takoj.

## Govorni paket — ZGENERIRAN

205 posnetkov (`assets/audio/sl` 102 · `en` 103, skupaj 2,3 MB) + `manifest.json`.
Glasova: **Tina (sl_SI)** in **Samantha (en_US)**, oba že v sistemu.

`tools/make-voice-pack.sh` ne rabi več ffmpega (na tem Macu ga ni in ga ni od kod
vzeti brez prenosa): rez tišine in izenačitev glasnosti opravi `tools/trim-audio.py`
(samo standardna knjižnica), zapis v m4a pa vgrajeni `afconvert`. Če je ffmpeg
kdaj na voljo, se uporabi on.

Dve stvari, ki sta se pokazali šele ob poganjanju:

1. **Applov fonemski vnos `[[inpt PHON]]` je mrtev.** Samantha ga prebere
   dobesedno — posnetek angleške črke je bil 1,9 s namesto 0,4 s. Tabela
   `LETTERS_EN` zdaj uporablja približke (`buh`, `sss`, `mmm`).
2. **`fetch(manifest, {cache:'force-cache'})` je bil past.** Dokler paketa ni
   bilo, se je v predpomnilnik zapisal 404 in `force-cache` ga je vračal tudi
   potem, ko je paket obstajal — govor bi ostal trajno tiho, tudi na telefonu po
   posodobitvi. Zdaj `no-cache`; offline pokrije service worker.

Preverjeno v brskalniku: `pack: true`, 102 ključev, `say('letter.a')` predvaja,
generator črk dela 40/40 nalog z zvokom (buckets `sound`, `firstSound`, `word`, `trace`).
Poslušni test: `dev/audio-lab.html`.

## Zahtevane spremembe pogodb

_(agent zapiše sem, če potrebuje spremembo tujega vmesnika)_

- **`store.weakBuckets(prefix)` / `round.js` `bucketPrefix`** — mod ima več družin bucketov brez skupne predpone (`add20:*`, `sub20:*`, `quant20:*` oz. `add100:*`, `sub100:*`, `place100:*`). Ena sama nizovna predpona jih ne zajame, zato engine za matematične mode ne najde šibkih bucketov in vedno vzorči le `NOVELTY_SLOTS` (2 namesto do 3 slotov). Predlog: `bucketPrefix` sme biti tudi `string[]`, `weakBuckets` pa sprejme seznam predpon. Uteži (`weakWeight(bucket)`) delujejo pravilno že zdaj — modula math20/math100 ju uporabljata za izbiro operacije. (agent: modi 6/7)
- **`input.intro`** (mod math100) — `Task.input` dobi neobvezno zastavico `intro: true` na prvi nalogi runde; scena naj ob njej enkrat pokaže animirani uvod razdeljene tipkovnice (kaj je leva, kaj desna stran) in si zapomni, da ga je pokazala. Mod si tega ne more zapomniti (čist modul). (agent: mod 7)
- **`generateTask({ audioAvailable })`** — engine naj generatorju poda `audioAvailable: hasVoice(...)` (oz. vsaj `false`, kadar govorni paket ni naložen). Modula črk že zdaj privzameta `audioAvailable !== false`; ob `false` izpustita družino `sound` in vse ključe `stimulus.audio`, tako da nem telefon ne proizvede nerešljive naloge. (agent: moda 8/9)
- **`splitKeypad` nima tipke za potrditev** — 20 tarč po ≥ 64 px zasede vso palčno cono (višina gradnika 394 px), zato odčitka in potrditve ni: leve tipke so zapisane razširjeno (`10 20 … 90 0`), prižgani `40` in `7` sama povesta 47, odgovor pa se odda samodejno ~340 ms po drugem izboru (vmesni popravek prestavi zamik). Engine/modi naj torej za `splitKeypad` ne pričakujejo ločenega dogodka potrditve. Neobvezno `input.tensStyle: 'digit'` preklopi leve napise na same števke. (agent B)
- **Ključi za `role="group"` oznake vnosa** — gradniki nimajo svojega a11y ključa, zato zdaj uporabljajo `task.tapAnswer` (izbire) in `task.buildNumber` (številčnice) kot `aria-label` skupine. Če agent D doda `a11y.groupChoices` / `a11y.groupKeypad`, jih gradnik takoj prevzame; do takrat ni napake, le manj natančna oznaka. (agent B)
- **Ključi govornega paketa za črke** — modula črk zahtevata dve družini posnetkov: `letter.sound.<ČRKA>` (raztegnjen glas, **samo trajniki**; za `B C Č D G K P T` oz. `B C D G J K P Q T X` posnetka NE sme biti — izoliran zapornik pripne polglasnik, kar dokazano ovira zlivanje, research-branje §5.3) in `word.<BESEDA>` (cela beseda, npr. `word.BANANA`), kjer je `<BESEDA>` zapisana z velikimi črkami natanko tako kot v `sl.js` / `en.js`. (agent: moda 8/9)
- **`input.trace.trace`** — modula črk oddajata `{ glyph, letter, case: 'upper'|'lower', lang }`; `strokes.js` naj podatke poteze poišče po `glyph`. Če ključa ni, naj gradnik nalogo tiho izpusti in ne zamrzne runde. (agent: moda 8/9)
- **Manjkajoči ključi `parent.*` v `sl.js` / `en.js`** — starševski kotiček uporablja funkcije, ki jih slovar še ne pokriva; do dopolnitve teče prek zasilnega slovarja v `js/scenes/parent.js` (i18n ima prednost, zato zasilni slovar samodejno utihne, ko so ključi dodani, in ga je takrat moč izbrisati). Potrebni ključi: `parent.gate.why`; `parent.sound.{test,play,ask,ok,help,why}`; `parent.data.{copy,exportFileHint,importFileHint,selectHint,resetHold}`; `parent.diag.{sw,swNone,swWaiting,swInsecure,voices,voicesNone,fps,cacheImg,measuring}`. Obstoječa `parent.data.exportHint` / `importHint` govorita o odložišču — ostajata v veljavi za gumb "Kopiraj besedilo". (agent: 16)
- **`kind: 'trace'` in privzeta primerjava odgovora** — gradnik sledenja odgovori z `inputSpec.expected ?? true` (o uspehu sodi on, ker edini pozna poteze). Vsak mod, ki uporabi `input.kind === 'trace'`, mora zato izvoziti `check(task, response)`, ki sprejme resnično vrednost — modula črk to že delata. Če moda brez `check()` odda `trace` nalogo, bo privzeti `sameAnswer(task.answer, true)` v `round.js` vedno napačen. Neobvezno `input.expected` obstaja, če bi engine kdaj želel drugačno vrednost odgovora. (agent: 10)
- **`Task.input.choices[].a11yLabel`** — slikovne izbire (emoji) namenoma nimajo napisane besede: izpisana beseda bi otroku omogočila ujemanje OBLIK namesto glasu. Zato pa nimajo besedila za bralnik zaslona. Predlog: neobvezno polje `a11yLabel`, ki gre samo v `aria-label` in se nikoli ne izriše. (agent: moda 8/9)

- **Manjkajoči i18n ključi za dino kviz** — mod uporablja obstoječe ključe kot nadomestke (prek `has()`), zato otrok nikoli ne vidi surovega ključa, a vprašanja so zato ohlapna. Ko ključi pridejo v `sl.js`/`en.js`, se besedilo samodejno izostri, ena družina nalog pa se sploh odklene:
  `quiz.ask.period` (»V kateri dobi je živel?« — zdaj nadomestek `museum.fact.period` = »Doba«),
  `quiz.ask.heavier` (»Kateri je bil težji?«) in `quiz.ask.longer` (»Kateri je bil daljši?«) — zdaj oba nadomešča `task.whichBigger` (»Kateri je bil večji?«), kar je pri teži nenatančno; dimenzijo trenutno pove šele podnapis,
  `quiz.ask.silhouette` (»Katera žival je to?« — nevtralno vprašanje za Pteranodona in Mozazavra, ki NISTA dinozavra; zdaj nadomestek `task.quiz`),
  `quiz.ask.group` + `quiz.group.dinosaur` / `quiz.group.pterosaur` / `quiz.group.marineReptile` — dokler teh NI, je družina `dino:group` (naloge o poštenih skupinah živali) izklopljena; ravno ta družina naravnost uči, da leteči in morski plazilec nista dinozavra. (agent: mod 15)

- **`home.js`: `id` moda proti imenu datoteke** — `openMode()` uvaža `../modes/${modeId}.js`, `STATIONS` pa uporablja `dinoQuiz`; datoteka je `js/modes/dinoquiz.js` (tako kot sta `lettersUpper`/`lettersLower` v `letters-upper.js`/`letters-lower.js`). Na macOS to deluje po naključju (nerazlikovanje velikih črk), na strežniku pa ne. Predlog: preslikava id → datoteka v `home.js`/`scenes/round.js`, ne preimenovanje modulov. Izvožen `id` ostaja `dinoQuiz`. (agent: mod 15)
- **Manjkajoči ključi `museum.*` / `ceremony.*` v `sl.js` / `en.js`** — muzej in slovesnost tečeta brez njih, ker sem uporabil obstoječe ključe, a bi bili z njimi natančnejši: (a) `museum.fact.height` — višina zdaj ni v seznamu dejstev, ampak samo kot številka ob navpični meri v risbi merila; (b) `museum.sort.{period,diet,size}` — gumbi razporeditve zdaj nosijo napise `museum.fact.period` / `.diet` / `.length`, kar je razumljivo, a ni glagolsko; (c) `museum.scale.child` (npr. "Ti" / "You") — otroška silhueta v primerjavi velikosti ima zdaj le številčno oznako `1,2 m`; (d) `ceremony.skip` — gumb za preskok brisanja uporablja `common.continue` ("Naprej"). Ko ključi pridejo, se prevzamejo brez sprememb postavitve. (agent: 13/14)
- **`js/app/parallax.js` še ne obstaja** — muzej ga uvozi dinamično in ob napaki tiho preklopi na lasten parallax, vezan na drsenje seznama (`attach(hall, { scroller })` → `{ destroy() }` je pričakovani vmesnik). Če modul dobi drugačen podpis, mi to javite. (agent: 13)
- **`js/engine/tts.js` — pričakovani podpis** — muzej bere zanimivost z `speak(text, { lang })` (sprejme tudi `say`, in `stop()`, če obstaja). Če ga ni, uporabi sistemski `speechSynthesis`; gumb za govor se pokaže samo, kadar je glas res na voljo. (agent: 13)

- **Manjkajoči ključi `task.*`** (mod 11) — mod potrebuje tri nove ključe. Do takrat se **ne** generirajo naloge, ki bi jih rabile, ker bi napačno besedilo učilo napačno:
  - `task.placeDigit` = „Katera števka je na mestu {place}?" (sl) / „Which digit is in the {place} place?" (en) — KANONIČNO vprašanje. Dokler ga ni, mod pade na `task.placeCount`.
  - `task.placeTotal` = „Koliko {place} je skupaj?" (sl) / „How many {place} altogether?" (en) — NAPREDNO vprašanje (odgovor je količina, ne števka; samo pas b4+). Dokler tega ključa ni, napredne družine `bigTotal` **sploh ni** — obe vprašanji ne smeta nikoli deliti besedila.
  - `task.whichSmaller` = „Katero je manjše?" / „Which is smaller?" — brez njega gre primerjava vedno v smer „večje".
  Parameter `{place}` je vedno `place.count.*` (rodilnik: „stotic"). (agent: mod 11)
- **`stimulus.audio` sme biti `string[]`** (mod 11) — besedne oblike števil se govorijo po KOSIH (`num.33` + `num.thousand` = „triintrideset tisoč"); 111 posnetkov pokrije cel obseg 0–1 000 000. Engine naj polje sprejme tudi kot seznam in ga predvaja zaporedno (~120 ms premora); če manjka en sam ključ, naj izpusti CELO zaporedje, nikoli delnega. Zdaj `say(seznam)` tiho vrne false — varno, a nemo. (agent: mod 11)
- **`stimulus.chunks`** (mod 11) — naloge družine `bigRead` nosijo `chunks: [{text, key, place, joined}]`. Scena naj zapisano besedo pokaže kot VELIKO oporo in poudari kos, ki ravno zveni. Brez podpore se izriše samo `stimulus.value` (cela beseda) — nič se ne podre. (agent: mod 11)
- **`stimulus.kind:'placevalue'` — oblika vrednosti** (mod 11) — poleg `{tens, ones}` (math100) tudi `{ parts: [{place, exp, unit, count, label}], digits }`. **Parti se izrisujejo kot KARTICE/stolpci** (števka + ime mesta kot glava stolpca), nikoli kot besedna zveza „5 enice": slovenščina zahteva ujemanje (enica / enici / enice / enic), teh oblik pa v `sl.js` ni. (agent: mod 11)
- **`scaffold.placeCards` — oblika podatkov** (mod 11) — ovojnica je `{ value, columns: [{place, exp, digit, unit}], highlight }`, neobvezno še `parts` (sestavljanje) in `pair` (primerjava dveh števil). Stolpcev je lahko **do 7** (1 000 000); izris, ki pozna samo `columns`, deluje pri vseh vrstah nalog. (agent: mod 11)
- **`Task.input.choices[].audio`** (mod 11) — za smer „vidim številko → izberem med 2–3 SLIŠANIMI oblikami" mora izbira predvajati posnetek namesto izpisa števila. Mod to smer ustvari samo, kadar mu engine izrecno poda `choiceAudio: true` — dokler gradnik zvočnih izbir nima, naloga ne nastane. Uporablja tudi `a11yLabel` (že zahtevano pri modih 8/9). (agent: mod 11)
- **Ključi govornega paketa za števila** (mod 11) — `num.0` … `num.99`, stotice `num.100` … `num.900`, `num.thousand`, `num.million1`; nad milijonom še `num.million2`, `num.million3`, `num.million5`, `num.3m` („trije"), `num.4m` („štirje"). Skupaj **111 posnetkov** za obseg 0–1 000 000. Točen seznam izpiše `dev/numwords-tests.html`. Ker so kosi zlepljeni v eno poved, naj bodo posneti z ravno intonacijo (brez končnega padca). (agent: mod 11)
- **`dev/index.html`** — dodaj povezavo na `dev/numwords-tests.html` (302 preverjenih primerov, sl + en + kosi + ključi). Datoteka ni moja, zato je ne urejam. (agent: mod 11)

## Odprta vprašanja

- Metodika branja po zlogih — raziskava teče, rezultat gre v `dev/research-branje.md` in spremeni mode 3/4.
