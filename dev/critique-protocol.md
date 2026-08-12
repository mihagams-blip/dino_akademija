# Protokol kritike — kako element doseže "AAA"

Element ni končan, ko koda deluje. Končan je, ko ga **oster kritik** oceni kot enakovrednega ali boljšega od najboljših otroških učnih aplikacij.

## Zanka

```
gradbeni agent zgradi  →  posnetki  →  kritik oceni  →  če ni "wow": konkretne pripombe
        ↑                                                              │
        └──────────────────────────────────────────────────────────────┘
                    (ponavljaj; po 5 krogih brez napredka eskaliraj)
```

## Kako nastanejo posnetki

```bash
cd dino-akademija
./tools/shot.sh /dev/widgets-lab.html widgets 390 2400      # ~4 s, vzporedno varno
./tools/shot.sh /index.html home 390 844
./tools/shot.sh /index.html home-se 375 667                 # iPhone SE — obvezno tudi ta
```

Posnetki gredo v `dev/shots/<ime>.png`. Kritik jih prebere z `Read`. Strežnik teče na portu 8104 (`preview_start` z imenom `dino-akademija`).

**Vsak element mora biti posnet v vseh svojih stanjih.** Če stanja ni mogoče doseči s statičnim nalaganjem, gradbeni agent naredi dev stran (`dev/*-lab.html`), ki vsa stanja prikaže hkrati ali jih doseže prek `?state=` parametra.

## Kritikova rubrika (iz art-bible)

Element preide **samo**, če na vseh šestih dobi jasen DA:

1. **Kompozicija** — je zaslon namerno zasnovan (hierarhija, ritem, negativni prostor), ali so elementi le zloženi drug pod drugim?
2. **Tipografija** — je učna vsebina brezhibno berljiva pri iztegnjeni roki; so velikosti, razmiki, poravnave namerni? Je Andika res uporabljena za učno vsebino?
3. **Barva in svetloba** — bere zaslon kot ENA osvetljena scena? Ali barva kje nosi pomen (napaka!)?
4. **Gibanje** — je odziv taktilen in premišljen? Je karkoli sunkovito, poceni ali "nagrajevalno"?
5. **Konsistenca** — pripada element istemu svetu kot ostali zasloni (paleta, radiusi, ritem, svetloba)?
6. **Primerjava** — ob Khan Academy Kids / Endless Alphabet / Toca Boca: enakovredno ali boljše? Če ne — kaj natanko manjka?

Poleg tega **ergonomija za 6-letnika**: tarče ≥ 64 px, vnos v spodnjih 45 %, nič bistvenega pod robom zaslona pri 667 px višine, nič, kar zahteva branje navodil.

## Pravila za kritika

- **Bodi oster.** "Solidno", "v redu", "deluje" NI prehod. Če bi element videl v izdelku, ki stane denar, in bi si mislil "to je narejeno na hitro" — ni prehod.
- Vsaka pripomba mora biti **konkretna in izvedljiva**: kaj je narobe, kje točno, in kaj naredi namesto tega. "Izboljšaj hierarhijo" ni pripomba. "Naslov in podnaslov imata enako vizualno težo; podnaslov naj bo 60 % velikosti in --ink-600" je pripomba.
- Loči **blokade** (element ne sme naprej) od **polirnih** pripomb (naj se popravijo, a ne ustavljajo).
- Če je element dober, to **povej naravnost** in ne izmišljuj pripomb, da bi zvenel temeljit.
- Nikoli ne oceni po kodi — vedno po posnetku.

## Pedagoški kritik (za učne elemente)

Poleg vizualnega še:
- Ali naloga uči to, kar trdi, ali le preverja spomin?
- Ali je vnos izvedljiv s prsti 6-letnika (velikost, razdalja, nenamerni dotiki)?
- Ali je navodilo razumljivo otroku, ki še ne bere? (Če je nosilec besedilo — napaka.)
- Ali je težavnost znotraj pasu res enakomerna?
- Ali kaj v elementu nagrajuje posamezen pravilen odgovor? (Prepovedano.)

## Zapis

Kritik po vsakem krogu dopolni `STATE.md`: stanje elementa (`built` / `in-critique` / `passed`) in zadnje pripombe. Gradbeni agent v naslednjem krogu odgovori na vsako pripombo posebej.
