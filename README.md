# Dino Akademija

Izobraževalna spletna igra za 6-letnika. Namenjena je telefonu (iPhone, Chrome
ali Safari) in deluje tudi brez omrežja. Slovensko in angleško.

Otrok je mladi paleontolog na nočni ekspediciji. Vsak učni način je postaja
ekspedicije, muzej pa razstavna dvorana, ki raste z vsako prigarano najdbo.

## Kaj se otrok uči

| Način | Vsebina |
|---|---|
| Računam do 20 | seštevanje in odštevanje; svoj pas za prehod čez desetico |
| Računam do 100 | desetice, dvomestno računanje; dvopalčna tipkovnica (levo desetice, desno enice) |
| Velike črke | povezava glas–črka, prvi glas besede, sledenje glifu s prstom |
| Male črke | isto + most `A` ⇄ `a` |
| Velika števila | mestne vrednosti do milijona; naloge so zvok-najprej, ker otrok še ne bere tekoče |
| Dino kviz | prehrana, obdobje, primerjave velikosti in križne naloge z matematiko |

## Načelo: brez poceni endorfinov

Med rundo ni pohval, konfetov ne zvočnih fanfar. Edina prava nagrada v celi igri
je fosilna kartica v muzeju, ki jo odklene **samo runda 10/10 v prvem poskusu**.

Da to ostane dosegljivo in ne frustrira, nosijo težo trije mehanizmi:

- **Adaptivni pasovi** — vsak način ima didaktične podstopnje z mastery vrati.
  Otrok začne en pas pod izkazano ravnjo, cilj je ~90–95 % točnost.
- **Poštena runda** — fiksna šablona 3 lahke / 4 srednje / 3 težke naloge, brez
  podvojitev, šibka dejstva največ 3 od 10 in nikoli v zadnjem slotu.
- **Tiha milost** — po dveh neuspelih rundah generator neopazno vzorči lažji
  konec pasu. Brez obvestila, brez spremembe nagrade.

Napačen odgovor ni prikaz pravilnega, ampak **produkcijski popravek**: otrok mora
pravilen odgovor enkrat sam vnesti, naloga pa se kasneje vrne kot čist priklic.
Pike napredka med rundo ne razlikujejo prvič-pravilnih od popravljenih, da
spodrsljaj vidno ne "ubije" runde.

## Okostje ⇄ živa žival

Muzejska kartica pokaže izkopano okostje. Ko otrok pritisne in **drži**, se meso
pretopi nazaj na kosti; ko spusti, žival spet postane fosil.

Deluje samo zato, ker sta sliki generirani v paru — najprej okostje v muzejski
drži, nato živa žival iz iste slike z zahtevo po enakem izrezu in položaju. Iz
dveh ločenih generiranj se silhueti razideta in prehod pade. Postopek je zapisan
v [dev/image-prompts.md](dev/image-prompts.md) §F.

## Zagon

Ni build koraka in ni odvisnosti. Aplikacija so statične datoteke z ES moduli.

```bash
python3 -m http.server 8104
```

Nato odpri `http://localhost:8104`. Datoteke odpiranje prek `file://` ne deluje
(ES moduli zahtevajo strežnik).

Za objavo zadošča naložiti korenino repozitorija na katerokoli statično gostovanje
(GitHub Pages, Netlify, Vercel). Vse poti so relativne, zato deluje tudi iz
podmape. Service worker se registrira samo prek HTTPS ali `localhost` — prek
domačega IP-ja (`http://192.168.x.x`) se ne, kar je pričakovano.

## Zgradba

```
index.html            ogrodje, plasti, prikaz napak na zaslonu
js/app/               scene manager, naslikana ozadja, delci, parallax
js/engine/            RoundEngine, pasovi, shramba, vnosni gradniki, zvok, TTS
js/modes/             šest učnih načinov (čisti moduli, brez DOM-a)
js/scenes/            tabor, runda, muzej, slovesnost, starševski kotiček
js/content/           i18n sl/en, 22 živali, slovenske številske besede, poteze 58 glifov
assets/               pisave, 205 govornih posnetkov, 67 slik
dev/                  razvojne strani in dokumentacija (v aplikacijo ne gredo)
tools/                generatorji zvočnega paketa, slik in seznamov za offline
```

Osrednja dokumenta sta [dev/art-bible.md](dev/art-bible.md) (paleta, tipografija,
svetloba, gibanje) in [dev/CONTRACTS.md](dev/CONTRACTS.md) (vmesniki modulov).
Stanje dela je v [STATE.md](STATE.md).

## Razvojne strani

Vsaka deluje samostojno v brskalniku: `dev/audio-lab.html` (poslušni test),
`dev/widgets-lab.html` (vnosni gradniki), `dev/strokes-review.html` (poteze vseh
58 glifov), `dev/numwords-tests.html` (slovenske številske besede),
`dev/contact-sheet.html` (vseh 22 kartic v obeh jezikih), `dev/font-check.html`.

## Orodja

```bash
python3 tools/make-asset-manifest.py     # osveži sezname za offline (obvezno po dodajanju datotek)
python3 tools/make-asset-manifest.py --check
bash    tools/make-voice-pack.sh sl      # govorni paket (macOS say + afconvert)
python3 tools/to-webp.py <vhod> <izhod.webp> <širina> <kakovost>
```

Zvočni paket ne potrebuje ffmpega: rez tišine in izenačitev glasnosti opravi
`tools/trim-audio.py` (samo standardna knjižnica), zapis v m4a pa vgrajeni
`afconvert`. `sips` na macOS-u ne zna zapisati WebP, zato je za slike Pillow.

## Licence

Koda je zasebni družinski projekt.

Pisavi **Andika** (SIL International) in **Fredoka** sta pod SIL Open Font
License 1.1 — glej [assets/fonts/LICENSE.md](assets/fonts/LICENSE.md) in
[assets/fonts/OFL.txt](assets/fonts/OFL.txt). Ob vsaki objavi morata ostati
priloženi.

Ilustracije so generirane z ChatGPT. Podatki o 22 živalih (dolžina, teža,
obdobje) so iz preverjenih paleontoloških virov, ne iz generatorja — napajajo
matematične naloge, zato morajo držati.
