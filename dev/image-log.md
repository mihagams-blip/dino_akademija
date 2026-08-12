# Dnevnik generiranja slik (ChatGPT → WebP)

Par = okostje (`assets/img/fossils/<id>.webp`) + živa žival (`assets/img/dinos/<id>.webp`).
Vsaka žival ima svoj klepet. Širina 900 px, kakovost 80. Vse datoteke so pod proračunom 150 KB.

| id | fossils KB | dinos KB | ujemanje drže | opombe |
|---|---|---|---|---|
| allosaurus | 40 | 36 | dobro | 1×; tok se je zataknil, rešil reload |
| ankylosaurus | 37 | 37 | dobro | 1× |
| argentinosaurus | 30 | 27 | dobro | 1:1; 1× |
| brachiosaurus | 42 | 44 | dobro | 1:1; 1× |
| compsognathus | 34 | 31 | dobro | 1× |
| diplodocus | 31 | 26 | dobro | 1:1; 1× |
| eoraptor | 30 | 27 | dobro | 1× |
| gallimimus | 38 | 32 | dobro | 1×; živa je malenkost večja od okostja |
| giganotosaurus | 40 | 33 | dobro | 1× |
| iguanodon | 45 | 48 | dobro | **živa 2×** — prvič je stala na dveh nogah, okostje na štirih; ponovljeno z "pose MUST match" |
| mosasaurus | 36 | 29 | dobro | 1:1; morski plazilec, temno ozadje (ne podvodno) |
| pachycephalosaurus | 43 | 38 | dobro | 1× |
| parasaurolophus | 55 | 47 | dobro | 1× |
| plateosaurus | 35 | 26 | dobro | 1× |
| protoceratops | 44 | 38 | dobro | 1× |
| pteranodon | 43 | 35 | dobro | 1×; krila zložena, letalni plazilec |
| spinosaurus | 61 | 40 | dobro | 1× |
| stegosaurus | 53 | 56 | dobro | 1× |
| therizinosaurus | 61 | 61 | dobro | 1× |
| triceratops | 54 | 54 | dobro | 1× |
| tyrannosaurus | 47 | 45 | dobro | referenčni par (narejen prej) |
| velociraptor | 42 | 34 | dobro | okostje 2× (napaka ChatGPT), živa 1× |

## Scene in ikone (2. serija — zamenjava SVG placeholderjev)

Vsaka slika svoj klepet, 3 vzporedni zavihki. Stilski niz dobesedno na koncu vsakega poziva
(gouache, nočna scena, ena topla svetilka, #0F1E2E/#16293D + #F5B942/#FFD37E).
GPT vrača 941×1672 (9:16) oz. 1024² — skripta ne poveča, zato so scene 941 px in ne 1200.

| pot | velikost | poskusi | opombe |
|---|---|---|---|
| `assets/img/scenes/camp/camp.webp` | 941×1672, 74 KB | 1× | domači zaslon; spodnjih 60 % prazen pesek |
| `assets/img/scenes/museum/hall.webp` | 941×1672, 49 KB | 1× | spodnjih 65 % prazna tla |
| `assets/img/scenes/dig/field.webp` | 941×1672, 127 KB | 1× | prazen pesek v sredini, čopič + lopatka ob robu |
| `assets/img/scenes/stage-math.webp` | 941×1672, 99 KB | 1× | najtoplejša od vseh, a še vedno v svetu |
| `assets/img/scenes/stage-letters.webp` | 941×1672, 73 KB | 1× | prazne strani |
| `assets/img/scenes/stage-letters-small.webp` | 941×1672, 77 KB | 1× | prazne kartice, nižji kot |
| `assets/img/scenes/stage-bignumbers.webp` | 941×1672, 74 KB | 1× | bloki od malega do velikega, vsi prazni |
| `assets/img/scenes/stage-museum.webp` | 941×1672, 72 KB | 1× | lobanja + predal z zobmi |
| `assets/img/ui/mode-math20.webp` | 320², 5 KB | 1× | pladenj z 10 vdolbinami, 5 polnih |
| `assets/img/ui/mode-math100.webp` | 320², 5 KB | 1× | snop 10 palic + 1 posamezna |
| `assets/img/ui/mode-lettersUpper.webp` | 320², 7 KB | **2×** | 1. je bil gol rjav kvader (pregenerično); 2. z "vrezan, posneti robovi, ugreznjeno prazno polje + svetilka" |
| `assets/img/ui/mode-lettersLower.webp` | 320², 5 KB | 1× | ploščica + peresnik |
| `assets/img/ui/mode-bignumbers.webp` | 320², 5 KB | **2×** | 1. je bil odrezan ob robu; dodano "fully visible, does NOT touch any edge, wide margin on all four sides" |
| `assets/img/ui/mode-dinoQuiz.webp` | 320², 8 KB | 1× | lobanja + lupa |
| `assets/img/ui/mode-museum.webp` | 320², 6 KB | **2×** | isti popravek roba kot bignumbers |
| `assets/img/ui/card-back.webp` | 900×1125, 144 KB | 1× | amonit v reliefu, brez besedila |
| `assets/img/ui/icon-app.webp` | 512², 29 KB | 1× | amonit + krempelj v peščenjaku |
| `assets/img/ui/locked.webp` | 640², 12 KB | 1× | prazen podstavek |
| `assets/img/ui/sand.webp` | 1024², 123 KB | 1× | zelo enakomerna, a **robovi niso preverjeno brezšivni** |
| `assets/img/scenes/camp/near.webp` | 941×1672, 54 KB, **RGBA** | **3×** | magenta izrez; glej spodaj |

### Zakaj je `near.webp` rabil 3 poskuse

1. 1. poskus je imel svetilko v kadru: steklo je prosojno in žar sega v magento →
   po izrezu roza obroba okoli žarka in trav. Ni rešljivo z boljšim ključem.
2. 2. poskus (brez svetilke, "crisp hard edge") je bil čist, a **dnevno svetel** — ni bral kot ista noč.
3. 3. poskus doda "this is a NIGHT scene — ground is dark and dim … must NOT be brightly lit"
   in obdrži prepoved svetilke/žarka/prahu. Ta je uporabljen.

### Recept za magenta izrez (chroma key)

Ni v `tools/`, ker je bil potreben enkrat; če bo spet, uporabi to (Pillow + numpy):

```
spill = min(R,B) - G                  # magenta ima R in B visoka, G nizek
k     = clip((spill + 8) / 238, 0, 1) # 8 = prag; brez njega se topli/temni deli obarvajo zeleno
alpha = clip((1-k - 0.05) / 0.95, 0, 1)
F     = (C - (1-alpha)*K) / alpha     # K = izmerjena barva ozadja, tu (250.5, 3.1, 232.5)
```

Ključno: **odštevaj šele nad pragom**. Prvi poskus (prag −25) je odštel magento tudi tam,
kjer je ni bilo, in temna modro-zelena tla so postala zelena.
Shrani z `Image.save(..., 'WEBP', quality=82, method=6)` — `to-webp.py` alfe ne ohrani.

## Kaj se je naučilo (za naslednjič)

- **Prenos brez svetlobne škatle**: v klepetu poženi JS `fetch(img.src) → blob → <a download>`; ime datoteke izbereš sam, zato ni ugibanja, katera datoteka v `~/Downloads` je katera.
- **Slika je gotova**, ko ima `<img>` atribut `alt` z besedilom "Ustvarjena slika: …". `naturalWidth` NI zanesljiv — Chrome v neaktivnih zavihkih zavrže dekodirano sliko in vrne 0.
- **Vpis poziva prek JS** (`#prompt-textarea` + `execCommand('insertText')`, nato klik `#composer-submit-button` v LOČENEM klicu ~2 s kasneje) je zanesljiv; tipkanje prek `computer` deluje samo v aktivnem zavihku.
- **Tok se pogosto zatakne** (slika se generira 10+ minut). Skoraj vedno je na strežniku že končana — `location.reload()` jo pokaže. Standardni postopek: pošlji → počakaj ~90 s → reload → preveri.
- 3 vzporedni zavihki delujejo, a povečajo pogostost napake "Nekaj je šlo narobe" (klikni "Poskusi znova").
- **2. serija: 3 vzporedni zavihki, 0 napak, ~80–110 s na trojico.** Ritem, ki je delal:
  en `browser_batch` = 3× `navigate` na `https://chatgpt.com/` + wait 6 s + 3× vstavi poziv +
  wait 3 s + 3× klik pošlji. Med čakanjem pretvori prejšnjo trojico v WebP.
- Razmerje povej v prvem stavku poziva ("Generate an image, portrait 9:16 aspect ratio."); deluje zanesljivo.
- **Ne vračaj `img.src` iz JS** — razširitev ga blokira ("BLOCKED: Cookie/query string data")
  in klic izgleda, kot da slike ni. Vrni samo `alt` oz. `'ok'`.
- Ikone: če predmet sega čez rob kadra, dodaj "fully visible and does NOT touch any edge of the
  frame, with a wide empty margin on all four sides" — s samim "generous margin" GPT reže.
