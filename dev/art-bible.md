# Dino Akademija — Art Bible

**Ta dokument je zavezujoč. Vsak gradbeni agent ga prebere pred delom; vsak kritik po njem ocenjuje.**

---

## 1. Koncept

Otrok je **mladi paleontolog na nočni ekspediciji**. Domači zaslon je tabor pod zvezdami ob robu izkopnega polja. Vsak učni mod je postaja ekspedicije. Muzej je razstavna dvorana, ki raste z vsako prigarano kartico.

Vzdušje: **toplo, mirno, filmsko, radovedno.** Nikoli hrupno, nikoli otročje-pisano, nikoli "aplikacija za otroke z gumbi v mavričnih barvah". Referenca po občutku: nočni prizori v *Studio Ghibli*, svetloba v *Firewatch*, mirnost *Monument Valley*, toplina *Khan Academy Kids* brez njene razdrobljenosti.

**Prepovedano:** krem-terakota "Claude" estetika, mavrični gradienti, konfeti, emoji-eksplozije, Comic Sans-ovska igrivost, stock-clipart, mehki pastel povsod, karikirani "cute" dinozavri s človeškimi očmi.

---

## 2. Paleta

Barva **nikoli ne nosi pomena** (pravilno/napačno se sporoča z obliko, gibom, pozicijo, zvokom — ne z zeleno/rdečo). Barva ustvarja vzdušje in hierarhijo.

### Noč (okolje)
| Token | Hex | Raba |
|---|---|---|
| `--night-900` | `#08111B` | najgloblje ozadje, vinjeta |
| `--night-800` | `#0F1E2E` | osnovno ozadje scen |
| `--night-700` | `#16293D` | srednja plast, kartice okolja |
| `--night-600` | `#1E3A52` | dvignjene površine, panel |
| `--night-500` | `#2B4E69` | robovi, ločnice |

### Svetilka (akcent — edini "topli" vir)
| Token | Hex | Raba |
|---|---|---|
| `--lantern-500` | `#F5B942` | primarni akcent, aktivna stanja |
| `--lantern-400` | `#FFD37E` | poudarki, sij |
| `--lantern-300` | `#FFE9B8` | najsvetlejši sij, delci |
| `--lantern-700` | `#C98A22` | sence akcenta, pritisnjeno stanje |

### Kost / papir (učne površine)
| Token | Hex | Raba |
|---|---|---|
| `--bone-50` | `#FAF7F1` | učna površina (kartica z nalogo) |
| `--bone-100` | `#F1EBDF` | sekundarna učna površina |
| `--bone-300` | `#D6CCB8` | robovi na kosti |
| `--ink-900` | `#101A24` | učno besedilo, glifi (kontrast 15.8:1 na bone-50) |
| `--ink-600` | `#3C4C5C` | sekundarno besedilo |

### Jade (mirni sekundarni akcent — okolje, listje, muzejsko steklo)
| Token | Hex |
|---|---|
| `--jade-600` | `#2E6B5E` |
| `--jade-400` | `#4E9B87` |

**Pravilo kontrasta:** vsako učno besedilo ≥ 7:1. UI besedilo ≥ 4.5:1. Nikoli akcentna barva kot besedilo na akcentni podlagi.

---

## 3. Tipografija

| Vloga | Font | Opomba |
|---|---|---|
| **Učna vsebina** (glifi, števila, besede za branje) | **Andika** (SIL OFL), self-hosted woff2 | enonadstropna `a` in `g`, jasna `l`/`I`, Č Š Ž. NIKOLI ne zamenjaj. |
| **UI / naslovi / gumbi** | **Fredoka** (variable, self-hosted) | zaobljena, geometrična, sodobna — topla brez otročjosti |

Velikosti (fluidno, `min(Nvw, Npx)`):
- Glif za sledenje / posamezna črka: `min(52vw, 260px)`
- Naloga (računi, števila): `min(18vw, 88px)`
- Naslov scene: `min(7.5vw, 34px)`
- Gumb / oznaka: `min(4.6vw, 20px)`, weight 600
- Drobno (starševski kotiček): 15px min

Pravila: učna vsebina vedno `letter-spacing: 0.04em` navzgor; nikoli manj kot 15px kjerkoli; nikoli besedilo čez teksturo brez podlage; nikoli center-align za več kot 2 vrstici.

---

## 4. Svetloba in globina

Ena sama logika: **topel točkovni vir (svetilka/ognjišče) v hladni noči.**

- Vsaka scena ima izvor svetlobe; predmeti bližje viru so toplejši in svetlejši, oddaljeni potonejo v modro.
- Globina prek 3–4 plasti: `sky` (0.15× parallax) → `far` (0.35×) → `mid` (0.6×) → `near` (1.0×, rahlo zamegljeno).
- Vinjeta na vsaki sceni: radialni gradient `--night-900` pri 55 % → 100 % robov.
- Sij: nikoli CSS `box-shadow` z barvo kot "glow" na besedilu; sij je vedno ločena plast (radial-gradient div ali canvas delci).
- Sence: mehke, hladne, nizko-kontrastne (`0 18px 40px -12px rgba(4,10,18,.55)`).

---

## 5. Gibanje

| Token | Trajanje | Krivulja | Raba |
|---|---|---|---|
| `--dur-micro` | 120 ms | `cubic-bezier(.4,0,.2,1)` | pritisk gumba, drobni odzivi |
| `--dur-ui` | 240 ms | `cubic-bezier(.22,.61,.36,1)` | pojav elementov, menjava naloge |
| `--dur-enter` | 380 ms | `cubic-bezier(.34,1.28,.64,1)` | vstop kartice (rahel overshoot) |
| `--dur-scene` | 560 ms | `cubic-bezier(.65,0,.35,1)` | prehod med zasloni |
| `--dur-ceremony` | 900 ms+ | ročno koreografirano | slovesnost |

Pravila:
- **Samo `transform` in `opacity`** (compositor). Nikoli animiraj `width/height/top/left/box-shadow`.
- Vsaka scena "diha": zelo počasen Ken Burns (scale 1 → 1.035 v 24 s, alternate) na ilustraciji ozadja.
- Gumbi imajo maso: pritisk = `scale(.955)` + poglobljena senca v 120 ms, spust = overshoot nazaj.
- **Nič ne utripa, nič ne poskakuje kot nagrada.** Gib je taktilen odziv, ne pohvala.
- `@media (prefers-reduced-motion: reduce)`: parallax, Ken Burns in delci izklopljeni; prehodi skrajšani na 120 ms; slovesnost ostane (je vsebina), a brez tresenja.

---

## 6. Layout in dotik

- Osnova: **portret 390 × 844** (iPhone). Vse fluidno; `100dvh`; `env(safe-area-inset-*)` povsod.
- **Palčna cona:** ves vnos (tipkovnice, izbire) v spodnjih 45 % zaslona. Stimulus v zgornjih 55 %.
- Tap tarče **≥ 64 × 64 px**, razmik med njimi ≥ 12 px.
- **Nativna tipkovnica se NIKOLI ne odpre** — brez `<input>`/`contenteditable` v otroškem UI.
- Brez horizontalnega scrolla kjerkoli. Brez pull-to-refresh (`overscroll-behavior: none`).
- Vsaka scena mora delovati tudi pri višini 667 px (iPhone SE) — testiraj oba.

---

## 7. Ilustracije (GPT prompti)

**Stilski niz — dobesedno v VSAK prompt:**

```
painterly children's-book illustration, gouache and soft airbrush texture,
cinematic night scene lit by a single warm lantern light source,
deep midnight blue-teal shadows (#0F1E2E, #16293D) with warm gold highlights (#F5B942, #FFD37E),
soft volumetric glow and floating dust motes, gentle rounded forms, rich muted palette,
subtle film grain, calm and wondrous mood, no text, no letters, no numbers, no UI elements,
not cartoonish, not cute-chibi, no rainbow colors
```

Dodatna pravila:
- **Kompozicija za overlay:** vsaka scena ima namerno prazno, temnejšo cono (zgornjih 55 % ali spodnjih 45 %, odvisno od scene) — v prompt: `generous uncluttered negative space in the [upper/lower] area for interface overlay`.
- **Brez besedila v sliki, vedno.** GPT rad vrine napise — če se pojavijo, regeneriraj.
- Razmerja: scene `3:4` (portret) ali `9:16`; dino kartica `4:5`; ikone `1:1`.
- Dinozavri: **anatomsko verodostojni, peresa kjer sodijo, brez človeških oči, brez nasmeha.** Muzejska ilustracija, ne risanka: `scientifically plausible paleoart, feathered where appropriate, natural animal eyes, dignified posture, side or three-quarter view, full body, plain dark background`.
- Optimizacija: sips → WebP; kartice ≤ 150 KB, scene ≤ 300 KB, skupaj < 15 MB.

---

## 8. Zvočni jezik

- Ambient: subtilen (nočne cvrčalke v taboru, tiho odmevanje v muzeju) — proceduralni WebAudio, nizka glasnost, nikoli melodičen med rundo.
- UI: kratki, topli, "leseni"/"kamniti" udarci z maso. Nikoli piskajoč "correct!" ton.
- Govor: paket, generiran z glasom **Tina (sl_SI)** oz. EN sistemski glas; jedrne naloge nikoli ne visijo na runtime TTS.
- **Nič fanfar med rundo.** Edini bogat zvok v celem appu je slovesnost izkopa.

---

## 9. Merilo "AAA" (kritikova rubrika)

Element preide šele, ko na vseh šestih dobi **da**:

1. **Kompozicija** — je zaslon namerno zasnovan (hierarhija, ritem, negativni prostor), ali je "elementi drug pod drugim"?
2. **Tipografija** — je učna vsebina brezhibno berljiva pri iztegnjeni roki; so velikosti, razmiki in poravnave namerni?
3. **Barva in svetloba** — ali scena bere kot ENA osvetljena scena, ali kot skupek barvnih ploskev? Ali barva kje nosi pomen (napaka)?
4. **Gibanje** — ali se odziv čuti taktilno in premišljeno; je karkoli sunkovito, poceni ali "nagrajevalno"?
5. **Konsistenca** — ali element pripada istemu svetu kot ostali zasloni (paleta, svetloba, radiusi, ritem)?
6. **Primerjava** — postavljeno ob Khan Academy Kids / Endless Alphabet / Toca Boca: je enakovredno ali boljše? Če ne, kaj natanko manjka?

Kritik je **oster**. "Solidno" ni prehod. Vsaka pripomba mora biti konkretna in izvedljiva (kaj, kje, kako).
