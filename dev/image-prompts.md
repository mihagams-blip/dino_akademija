# Prompti za ilustracije (GPT) — Dino Akademija

Vse slike nastanejo v ChatGPT, se prenesejo v `~/Downloads`, nato skozi `tools/optimize-img.sh` → WebP v `assets/img/`.

**Zlato pravilo:** stilski niz spodaj gre **dobesedno v vsak prompt**. Brez njega serija razpade in kritik jo zavrne.

---

## Stilski niz (kopiraj v vsak prompt)

```
painterly children's-book illustration, gouache and soft airbrush texture,
cinematic night scene lit by a single warm lantern light source,
deep midnight blue-teal shadows (#0F1E2E, #16293D) with warm gold highlights (#F5B942, #FFD37E),
soft volumetric glow and floating dust motes, gentle rounded forms, rich muted palette,
subtle film grain, calm and wondrous mood,
no text, no letters, no numbers, no logos, no UI elements,
not cartoonish, not chibi-cute, no rainbow colors, no lens flare
```

## Splošna pravila

- **Nikoli besedila v sliki.** Če se pojavi napis, regeneriraj — ne poskušaj popravljati.
- **Prazen prostor je funkcionalen.** Vsaka scena ima cono, kjer bo UI. Prompt to izrecno zahteva.
- **Plasti:** scene, ki jih rabimo večplastne, generiramo kot ločene slike z zahtevo po ravnem temnem ozadju za izrez, ali pa se plasti izrežejo s `hilda-srnica/tools/chroma.py`.
- **Razmerja:** scene 9:16 (portret) · dino kartica 4:5 · ikone 1:1.
- Po prenosu: `tools/optimize-img.sh` → scene ≤ 300 KB, kartice ≤ 150 KB, skupaj < 15 MB.

---

## A · Scene okolja

### A1 — Tabor (domači zaslon) · 9:16 · `scenes/camp/`

> A night camp of a young paleontologist at the edge of a dig site, seen from a low three-quarter angle. A small canvas tent, a wooden crate, a folding stool, and a brass lantern casting a warm pool of light on the sandy ground; faint fossil bones half-buried nearby; rolling dark hills and a huge starry sky behind. Wide cinematic composition with **generous uncluttered dark sky in the upper 55% of the frame for interface overlay**. No people. [STILSKI NIZ]

Za plasti generiraj še:
- `sky` — > Only the night sky: deep midnight blue gradient, scattered stars, a faint band of the Milky Way, a thin low haze at the horizon. Nothing else. [STILSKI NIZ]
- `far` — > Only distant rolling hills and mesa silhouettes in dark blue-teal, flat plain dark background above and below for cutting out. [STILSKI NIZ]
- `mid` — > Only a small canvas tent with a brass lantern, a wooden crate and a folding stool, isolated on a plain flat dark background for cutting out. [STILSKI NIZ]
- `near` — > Only a foreground strip of sandy ground with tufts of dry grass, a few stones and one half-buried fossil rib, isolated on a plain flat dark background for cutting out. [STILSKI NIZ]

### A2 — Muzejska dvorana · 9:16 · `scenes/museum/`

> The interior of a small natural history museum at night: a row of dark wooden display plinths under warm pooled spotlights, tall arched windows with deep blue night behind, a polished floor reflecting the lights, dust motes drifting in the beams. Empty plinths waiting for exhibits. Calm, reverent, spacious. **Leave the central band of the image uncluttered for a grid of cards.** No text, no signage. [STILSKI NIZ]

### A3 — Izkopno polje (slovesnost) · 9:16 · `scenes/dig/`

> A close overhead view of a paleontological excavation square at night: fine sand and dry earth, a marked-off grid of string, small brushes and a trowel laid to one side, warm lantern light raking across the surface from the left. The sand surface is **even and unbroken across the centre of the frame**, with nothing buried visible. Extreme texture detail in the sand. [STILSKI NIZ]

Poleg tega **peščena tekstura** za masko brisanja: `scenes/dig/sand-tile.webp`
> A seamless tileable texture of fine dry excavation sand and grit, lit by warm low-angle light, dark blue-teal shadow tones. Top-down, flat, no objects, no shadows of objects. [STILSKI NIZ]

### A4–A9 — Odri učnih modov · 9:16 · `scenes/stage-*/`

Vsi imajo **prazno spodnjih 45 %** (tam je tipkovnica) in **mirno zgornjo cono** (tam je naloga na svetli kartici).

| Datoteka | Prompt (+ stilski niz) |
|---|---|
| `stage-math20` | > A paleontologist's field desk at night seen from above: a leather notebook, a brass counting frame with ten smooth stone beads, small numbered wooden tiles scattered, a lantern at the top edge. **Lower 45% of the frame is empty dark desk surface.** |
| `stage-math100` | > A sorting tray of fossil fragments at night, arranged in ten neat rows of ten shallow compartments, a brass measuring caliper and a field notebook beside it, lantern light from the upper left. **Lower 45% empty dark tabletop.** |
| `stage-letters` | > An open field journal at night with a fountain pen, an inkwell, a magnifying glass and pressed leaves; the journal pages are **completely blank cream paper, absolutely no writing or letters of any kind**. Warm lantern light. **Lower 45% empty dark desk.** |
| `stage-bignumbers` | > A geologist's stratigraphy wall at night: horizontal layers of rock sediment receding into darkness, each layer a different earthy tone, thin brass depth markers pinned along the left edge (**plain markers, no numbers or text**), lantern light grazing the surface. **Lower 45% in deep shadow.** |
| `stage-dinoquiz` | > A museum study room at night: a large dinosaur skull on a padded stand, a wooden specimen drawer half-open with fossil teeth, a lantern and a magnifier. Reverent, quiet. **Lower 45% empty dark table.** |

---

## B · Ikone modov · 1:1 · `ui/`

Ikone niso emoji in niso ploski piktogrami — so majhne, tople, ilustrirane vinjete v istem svetu.

| Datoteka | Motiv |
|---|---|
| `mode-math20` | brass counting frame with ten stone beads, three beads pushed aside |
| `mode-math100` | a tray of ten by ten shallow compartments seen at an angle |
| `mode-letters-upper` | a carved wooden letter block, blank face, chisel beside it |
| `mode-letters-lower` | a fountain pen resting on blank cream paper, ink drop |
| `mode-bignumbers` | a stack of five rock strata layers with brass depth pins |
| `mode-dinoquiz` | a small dinosaur skull on a museum stand |
| `mode-museum` | an arched museum doorway with warm light spilling out |

Vsaka: > A small square icon vignette: [MOTIV], centred, dark blue-teal background with a soft warm glow behind the object, no text, no border. [STILSKI NIZ]

## C · Ikona aplikacije · 1:1 · `ui/icon-512.png`

> App icon: a single fossil ammonite-and-claw motif carved in warm sandstone, lit by a warm lantern glow, on a deep midnight blue-teal background, centred with generous margin, simple bold silhouette readable at small size, no text. [STILSKI NIZ]

Iz nje: `icon-192.png` (sips) in `icon-maskable-512.png` (isti motiv, 20 % več roba).

## D · Hrbtna stran kartice · 4:5 · `ui/card-back.webp`

> The back of a collectible field-guide card: aged cream paper with a subtle grid, a debossed fossil ammonite emblem in the centre, worn edges, warm lantern light from the upper left. **No text anywhere.** [STILSKI NIZ]

---

## E · Dinozavri · 4:5 · `dinos/<id>.webp`

Enotna predloga za vseh 22 (imena in podatki: `js/content/dinos.js`):

> A museum-quality paleoart portrait of **{LATINSKO IME}**, full body, three-quarter view facing left, standing on plain dark ground. Scientifically plausible anatomy and proportions, {PERJE/KOŽA — glej spodaj}, natural animal eyes, dignified calm posture, no anthropomorphism, no smile. Lit by warm lantern light from the upper left against a deep midnight blue-teal background that fades to darkness at the edges. The whole animal fits within the frame with a small margin. [STILSKI NIZ]

Dodatki po skupini:
- perjanci (npr. velociraptor, deinonih): `covered in realistic filamentous feathers`
- veliki sauropodi: `pebbled reptilian skin, subtle dorsal ridge`
- pterozavri: `membranous wings, pycnofibre fuzz on the body, shown standing on the ground on all fours`
- morski plazilci: `shown swimming, dark water suggested only by depth and light rays, no bubbles`

**Kontrola serije:** ko je vseh 22 generiranih, odpri `dev/contact-sheet.html` in preveri: enaka smer svetlobe, enako ozadje, enaka nasičenost, enaka raven detajla. Vsaka slika, ki izstopa, gre v regeneracijo — ne v ročno popravljanje.

---

## Postopek prenosa in optimizacije

```bash
# po prenosu iz ChatGPT v ~/Downloads
cd dino-akademija
./tools/optimize-img.sh ~/Downloads/<datoteka>.png assets/img/dinos/tyrannosaurus.webp 900   # širina v px
```

---

## F · Par okostje ⇄ živa žival · 4:5 · `fossils/<id>.webp` + `dinos/<id>.webp`

Vsaka žival ima **dve sliki v paru**. Otrok v muzeju vidi izkopano okostje; ko
prst pritisne in DRŽI, se meso pretopi nazaj na kosti (`js/scenes/dino-art.js`).
Pretapljanje deluje samo, če se silhueti prekrivata, zato je postopek fiksen:

1. **Najprej okostje** (`fossils/<id>.webp`) — nov pogovor ali nova slika.
2. **Nato živa žival IZ TE SLIKE** (`dinos/<id>.webp`) — nadaljnji poziv v istem
   pogovoru, ki zahteva enak izrez, kot, merilo in držo. Nikoli obratno in nikoli
   iz dveh ločenih pogovorov: takrat se silhueti razideta in prehod pade.

### F1 — poziv za okostje

> New image, 4:5 portrait. A complete **\<LATINSKO IME\>** skeleton mounted as in a natural history museum, posed in a natural LIFE POSE — standing, body held horizontal, tail raised off the ground, head forward — in a strict side profile view facing left, the whole animal from snout to tail tip inside the frame with an even margin. Anatomically accurate, every bone in the right place. Warm cream-ochre fossil bone lit by a single warm lantern from the upper left (#F5B942, #FFD37E) with soft rim light. Background is plain empty deep midnight blue-teal (#0F1E2E), slightly darker toward the edges, with NOTHING else in the scene: no mounting rods, no stand, no floor, no ground shadow, no text, no numbers, no people, no tools. [STILSKI NIZ]

Držo prilagodi živali: četveronožci (Triceratops, Stegozaver, Ankilozaver) stojijo
na štirih; sauropodi (Brahiozaver, Diplodok, Argentinozaver) imajo dvignjen vrat in
morda ne gredo v 4:5 — zanje uporabi 1:1; Pteranodon stoji na tleh s **zloženimi**
krili (razpon kril bi razbil izrez); Mozazaver plava vodoravno.

### F2 — poziv za živo žival (isti pogovor, takoj za F1)

> Now take that exact image and bring the animal to life. CRITICAL: identical framing, identical camera angle, identical scale and identical pose — the skull, neck, spine, ribcage, limbs and tail must sit in exactly the same position on the canvas as in the skeleton image, so that the two images can be cross-faded on top of each other and the silhouette lines up. Same lantern light from the upper left, same plain deep midnight blue-teal background, same 4:5 portrait frame. Clothe the skeleton in muscle, skin and feathers: a scientifically plausible living **\<LATINSKO IME\>**, \<PERJE / KOŽA / OKRASKI\>, natural reptile-bird eye, dignified calm posture, mouth closed, no smile, no human expression, no tongue out. [STILSKI NIZ]

### Prevzem v projekt

```bash
python3 tools/to-webp.py ~/Downloads/<okostje>.png assets/img/fossils/<id>.webp 900 80
python3 tools/to-webp.py ~/Downloads/<ziva>.png    assets/img/dinos/<id>.webp   900 80
```

`sips` na tem macOS-u WebP-a ne zna zapisati — zato Pillow skripta, ne
`tools/optimize-img.sh`. Proračun 150 KB na sliko; T-Rex par je 47 + 45 KB.

**Preverjanje para:** v muzeju odpri kartico in pridrži prst. Če žival ob prehodu
"skoči", je F2 zgrešil držo — regeneriraj F2, nikoli ne popravljaj ročno.
