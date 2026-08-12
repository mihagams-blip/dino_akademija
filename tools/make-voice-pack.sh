#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# Generator govornega paketa — macOS `say` + ffmpeg → assets/audio/<lang>/*.m4a
#
#   tools/make-voice-pack.sh            # oba jezika
#   tools/make-voice-pack.sh sl         # samo slovenščina
#   tools/make-voice-pack.sh en --dry-run
#
# Kaj zgenerira (za VSAK jezik):
#   letter.*        glasovi črk — GLASKOVANJE ("bə", ne ime črke "be")
#   num.0 … num.20  števke in števila do dvajset
#   num.30 … num.90 desetice
#   num.100 / num.1000 / num.1000000
#   task.* mode.* place.label.* + nekaj ključev runde — prebrano iz
#                   js/content/<lang>.js, da se besedilo NIKOLI ne razide z i18n
#
# Ime datoteke = ključ, v katerem je vsak ne-alfanumerični znak zamenjan z '-'
# (ISTA pretvorba je v js/engine/audio.js → slug()). Primer:
#   task.compute → task-compute.m4a · letter.ccaron → letter-ccaron.m4a
#
# Zahteve: macOS `say` s slovenskim glasom (Tina). NIČ za namestiti:
# rez tišine in izenačitev glasnosti opravi tools/trim-audio.py (samo standardna
# knjižnica), zapis v m4a pa vgrajeni `afconvert`. Če je `ffmpeg` na voljo, se
# uporabi on. Node je neobvezen — brez njega odpadejo ključi iz i18n.
#
# NAMESTITEV SLOVENSKEGA GLASU (če ga ni):
#   Sistemske nastavitve → Dostopnost → Izgovorjena vsebina → Sistemski glas →
#   Upravljanje glasov → Slovenščina → Tina (prenesi).
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_ROOT="${ROOT}/assets/audio"

DRY_RUN=0
LANGS=""

for arg in "$@"; do
  case "$arg" in
    sl|en) LANGS="${LANGS} ${arg}" ;;
    --dry-run) DRY_RUN=1 ;;
    -h|--help) sed -n '2,30p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "NAPAKA: neznan argument '${arg}'" >&2; exit 1 ;;
  esac
done
[ -n "$LANGS" ] || LANGS="sl en"

# ── 1. Kateri glasovi so sploh na voljo ──────────────────────────────────────

command -v say >/dev/null 2>&1 || {
  echo "NAPAKA: ukaza 'say' ni — ta skripta teče samo na macOS." >&2
  exit 1
}

echo "── Razpoložljivi sistemski glasovi ─────────────────────────────────────"
say -v '?' || true
echo "────────────────────────────────────────────────────────────────────────"
echo

VOICE_TABLE="$(say -v '?' 2>/dev/null | sed -E 's/^(.*[^[:space:]])[[:space:]]+([a-zA-Z]{2}(_[A-Z]{2})?)[[:space:]]+#.*$/\1|\2/')"

# Prvi glas za dano jezikovno kodo; če je podan seznam želenih imen, ima prednost.
find_voice() {
  local code="$1"; shift
  local wanted="$*"
  local line name tag pref
  for pref in $wanted; do
    while IFS='|' read -r name tag; do
      [ -n "${name:-}" ] || continue
      case "$tag" in "${code}"*) ;; *) continue ;; esac
      case "$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]')" in
        *"$pref"*) printf '%s' "$name"; return 0 ;;
      esac
    done <<< "$VOICE_TABLE"
  done
  while IFS='|' read -r name tag; do
    [ -n "${name:-}" ] || continue
    case "$tag" in "${code}"*) printf '%s' "$name"; return 0 ;; esac
  done <<< "$VOICE_TABLE"
  return 1
}

VOICE_SL="$(find_voice sl tina || true)"
VOICE_EN="$(find_voice en samantha daniel karen alex || true)"

case " $LANGS " in
  *" sl "*)
    if [ -z "$VOICE_SL" ]; then
      cat >&2 <<'MSG'
USTAVLJAM SE: slovenskega glasu (sl_SI) v sistemu ni.

Brez njega govorni paket nima smisla — jedro aplikacije je slovensko in
runtime TTS namenoma NE uporabljamo (glej dev/art-bible.md §8).

Namesti ga takole:
  Sistemske nastavitve → Dostopnost → Izgovorjena vsebina →
  Sistemski glas → Upravljanje glasov → Slovenščina → Tina → prenesi

Nato skripto poženi znova. Če hočeš vmes samo angleški del:
  tools/make-voice-pack.sh en
MSG
      exit 2
    fi
    ;;
esac

case " $LANGS " in
  *" en "*)
    if [ -z "$VOICE_EN" ]; then
      echo "OPOZORILO: angleškega glasu ni — preskakujem 'en'." >&2
      LANGS="$(printf '%s' "$LANGS" | sed 's/en//')"
    fi
    ;;
esac

[ -n "$(printf '%s' "$LANGS" | tr -d '[:space:]')" ] || { echo "Nič za narediti." >&2; exit 2; }

# ── 2. ffmpeg ────────────────────────────────────────────────────────────────

FFMPEG=""
if [ -x "${ROOT}/tools/bin/ffmpeg" ]; then
  FFMPEG="${ROOT}/tools/bin/ffmpeg"
elif command -v ffmpeg >/dev/null 2>&1; then
  FFMPEG="$(command -v ffmpeg)"
fi
# Brez ffmpega gremo po vgrajeni poti: python3 (rez + normalizacija) + afconvert.
if [ -z "$FFMPEG" ]; then
  command -v afconvert >/dev/null 2>&1 || {
    echo "NAPAKA: ni ne ffmpega ne afconverta — brez enega od njiju ne gre." >&2
    exit 3
  }
  command -v python3 >/dev/null 2>&1 || {
    echo "NAPAKA: python3 ni na voljo (rabi ga tools/trim-audio.py)." >&2
    exit 3
  }
  [ -f "${ROOT}/tools/trim-audio.py" ] || {
    echo "NAPAKA: manjka tools/trim-audio.py" >&2
    exit 3
  }
  echo "Obdelava: python3 + afconvert (ffmpega ni — ni potreben)."
else
  echo "Obdelava: ffmpeg."
fi

# ── 3. Tabele besedila ───────────────────────────────────────────────────────
#
# GLASKOVANJE, ne imena črk.
#  · slovenščina: ime črke JE glas s polglasnikom ("bə"), zato gre v `say` gola
#    črka. Če kateri glas prebere ime po angleško, popravi vrstico spodaj.
#  · angleščina: imena črk so drugačna od glasov ("B" = /biː/), zato pišemo
#    približke ("buh", "sss"). Applov fonemski vnos `[[inpt PHON]]` smo opustili:
#    sodobni glasovi (Samantha) ga ne razumejo in oznako preberejo dobesedno —
#    posnetek črke je bil 1,9 s namesto 0,4 s. Preveri po posluhu v audio-lab.
# Vse skupaj preveri po posluhu v dev/audio-lab.html.

read -r -d '' LETTERS_SL <<'EOF' || true
letter.a|A
letter.b|B
letter.c|C
letter.ccaron|Č
letter.d|D
letter.e|E
letter.f|F
letter.g|G
letter.h|H
letter.i|I
letter.j|J
letter.k|K
letter.l|L
letter.m|M
letter.n|N
letter.o|O
letter.p|P
letter.r|R
letter.s|S
letter.scaron|Š
letter.t|T
letter.u|U
letter.v|V
letter.z|Z
letter.zcaron|Ž
EOF

read -r -d '' LETTERS_EN <<'EOF' || true
letter.a|ah
letter.b|buh
letter.c|kuh
letter.d|duh
letter.e|eh
letter.f|fff
letter.g|guh
letter.h|huh
letter.i|ih
letter.j|juh
letter.k|kuh
letter.l|lll
letter.m|mmm
letter.n|nnn
letter.o|awe
letter.p|puh
letter.q|kwuh
letter.r|rrr
letter.s|sss
letter.t|tuh
letter.u|uh
letter.v|vvv
letter.w|wuh
letter.x|ks
letter.y|yuh
letter.z|zzz
EOF

read -r -d '' NUM_SL <<'EOF' || true
num.0|nič
num.1|ena
num.2|dva
num.3|tri
num.4|štiri
num.5|pet
num.6|šest
num.7|sedem
num.8|osem
num.9|devet
num.10|deset
num.11|enajst
num.12|dvanajst
num.13|trinajst
num.14|štirinajst
num.15|petnajst
num.16|šestnajst
num.17|sedemnajst
num.18|osemnajst
num.19|devetnajst
num.20|dvajset
num.30|trideset
num.40|štirideset
num.50|petdeset
num.60|šestdeset
num.70|sedemdeset
num.80|osemdeset
num.90|devetdeset
num.100|sto
num.1000|tisoč
num.1000000|milijon
EOF

read -r -d '' NUM_EN <<'EOF' || true
num.0|zero
num.1|one
num.2|two
num.3|three
num.4|four
num.5|five
num.6|six
num.7|seven
num.8|eight
num.9|nine
num.10|ten
num.11|eleven
num.12|twelve
num.13|thirteen
num.14|fourteen
num.15|fifteen
num.16|sixteen
num.17|seventeen
num.18|eighteen
num.19|nineteen
num.20|twenty
num.30|thirty
num.40|forty
num.50|fifty
num.60|sixty
num.70|seventy
num.80|eighty
num.90|ninety
num.100|hundred
num.1000|thousand
num.1000000|million
EOF

# ── 4. Ključi iz i18n (neobvezno, potrebuje node) ────────────────────────────

i18n_keys() {
  local lang="$1"
  local src="${ROOT}/js/content/${lang}.js"
  [ -f "$src" ] || return 0
  command -v node >/dev/null 2>&1 || return 0
  node --input-type=module -e "
    const dict = await import('file://${src}');
    const S = dict.strings || {};
    const at = (k) => k.split('.').reduce((n, p) => (n && typeof n === 'object' ? n[p] : undefined), S);
    const out = new Map();
    const walk = (prefix) => {
      const node = at(prefix);
      if (typeof node === 'string') {
        // Predloge z {oznakami} se ne dajo posneti kot en kos.
        if (!node.includes('{')) out.set(prefix, node);
        return;
      }
      if (node && typeof node === 'object') for (const k of Object.keys(node)) walk(prefix + '.' + k);
    };
    ['task', 'mode', 'place.label'].forEach(walk);
    ['round.correctionTitle', 'round.correctionYou', 'round.correctionRedo',
     'round.end.title', 'ceremony.brush', 'ceremony.brushHint',
     'common.again', 'common.continue'].forEach(walk);
    for (const [k, v] of out) process.stdout.write(k + '\t' + v + '\n');
  " 2>/dev/null || true
}

# ── 5. Pomožno ───────────────────────────────────────────────────────────────

slugify() {
  printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//'
}

# Rez tišine na obeh koncih + mehka prehoda + normalizacija na -16 LUFS.
# Trik z dvojnim `areverse`: filter silenceremove zna rezati samo na začetku,
# zato posnetek obrnemo, odrežemo, zabrišemo rep in obrnemo nazaj.
FILTER='silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:detection=peak,areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:detection=peak,afade=t=in:st=0:d=0.02,areverse,afade=t=in:st=0:d=0.015,loudnorm=I=-16:TP=-1.5:LRA=11'

# ── 6. Generiranje ───────────────────────────────────────────────────────────

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

TOTAL_OK=0
TOTAL_FAIL=0

# `say` privzeto piše AIFF pri glasovi lastni frekvenci. Če zna WAVE/44100,
# vzamemo to (nič nepotrebnega prevzorčevanja); sicer se tiho vrnemo na AIFF.
SAY_EXT="wav"
SAY_FMT=(--file-format=WAVE --data-format=LEI16@44100)
# Pot brez ffmpega WAVE ZAHTEVA (trim-audio.py bere 16-bitni PCM), zato tam
# zasilnega prehoda na AIFF ni — če WAVE ne bi šel, je bolje glasno pasti.
if [ "$DRY_RUN" -eq 0 ] && [ -n "$FFMPEG" ]; then
  if ! say -v "${VOICE_SL:-$VOICE_EN}" "${SAY_FMT[@]}" -o "${TMP}/probe.wav" "a" >/dev/null 2>&1; then
    echo "OPOMBA: 'say' ne podpira WAVE/44100 — uporabljam privzeti AIFF." >&2
    SAY_EXT="aiff"
    SAY_FMT=()
  fi
fi

for lang in $LANGS; do
  case "$lang" in
    sl) VOICE="$VOICE_SL"; LETTERS="$LETTERS_SL"; NUMS="$NUM_SL" ;;
    en) VOICE="$VOICE_EN"; LETTERS="$LETTERS_EN"; NUMS="$NUM_EN" ;;
    *) continue ;;
  esac

  LIST="${TMP}/${lang}.tsv"
  : > "$LIST"
  # Oblika vrstice: ključ <TAB> hitrost <TAB> besedilo
  printf '%s\n' "$LETTERS" | while IFS='|' read -r k v; do
    if [ -n "${k:-}" ]; then printf '%s\t150\t%s\n' "$k" "$v"; fi
  done >> "$LIST"
  printf '%s\n' "$NUMS" | while IFS='|' read -r k v; do
    if [ -n "${k:-}" ]; then printf '%s\t160\t%s\n' "$k" "$v"; fi
  done >> "$LIST"
  i18n_keys "$lang" | awk -F'\t' 'NF==2 {printf "%s\t165\t%s\n", $1, $2}' >> "$LIST"

  COUNT="$(wc -l < "$LIST" | tr -d ' ')"
  OUT_DIR="${OUT_ROOT}/${lang}"

  echo "▸ ${lang}: glas «${VOICE}», ${COUNT} posnetkov → assets/audio/${lang}/"

  if [ "$DRY_RUN" -eq 1 ]; then
    while IFS=$'\t' read -r key rate text; do
      [ -n "${key:-}" ] || continue
      printf '   %-28s %s\n' "$(slugify "$key").m4a" "$text"
    done < "$LIST"
    continue
  fi

  mkdir -p "$OUT_DIR"
  : > "${OUT_DIR}/_keys.txt"
  printf '%s\n' "$VOICE" > "${OUT_DIR}/_voice.txt"

  while IFS=$'\t' read -r key rate text; do
    [ -n "${key:-}" ] || continue
    name="$(slugify "$key")"
    raw="${TMP}/raw.${SAY_EXT}"
    dst="${OUT_DIR}/${name}.m4a"

    if ! say -v "$VOICE" -r "$rate" "${SAY_FMT[@]+${SAY_FMT[@]}}" -o "$raw" "$text" 2>/dev/null; then
      echo "   ! say ni uspel: ${key}" >&2
      TOTAL_FAIL=$((TOTAL_FAIL + 1))
      continue
    fi
    if [ -n "$FFMPEG" ]; then
      if ! "$FFMPEG" -y -loglevel error -i "$raw" -af "$FILTER" \
          -c:a aac -b:a 64k -ar 44100 -ac 1 -movflags +faststart "$dst" 2>/dev/null; then
        echo "   ! ffmpeg ni uspel: ${key}" >&2
        TOTAL_FAIL=$((TOTAL_FAIL + 1))
        continue
      fi
    else
      trimmed="${TMP}/trim.wav"
      if ! python3 "${ROOT}/tools/trim-audio.py" "$raw" "$trimmed" >/dev/null 2>&1; then
        echo "   ! rez ni uspel: ${key}" >&2
        TOTAL_FAIL=$((TOTAL_FAIL + 1))
        continue
      fi
      if ! afconvert -f m4af -d aac -b 64000 "$trimmed" "$dst" >/dev/null 2>&1; then
        echo "   ! afconvert ni uspel: ${key}" >&2
        TOTAL_FAIL=$((TOTAL_FAIL + 1))
        continue
      fi
    fi
    printf '%s\n' "$key" >> "${OUT_DIR}/_keys.txt"
    TOTAL_OK=$((TOTAL_OK + 1))
  done < "$LIST"

  BYTES="$(find "$OUT_DIR" -name '*.m4a' -exec stat -f%z {} + 2>/dev/null | awk '{s+=$1} END {print s+0}')"
  echo "   ${lang}: $(wc -l < "${OUT_DIR}/_keys.txt" | tr -d ' ') datotek, $((BYTES / 1024)) KB"
done

if [ "$DRY_RUN" -eq 1 ]; then
  echo
  echo "Suh tek — nič ni bilo zapisano."
  exit 0
fi

# ── 7. Manifest ──────────────────────────────────────────────────────────────
#
# Manifest se VEDNO sestavi iz stanja na disku (ne iz te seje), da poganjanje
# skripte za en sam jezik ne pobriše drugega. Če manifesta ni, aplikacija tiho
# preživi brez govora — glej js/engine/audio.js.

MANIFEST="${OUT_ROOT}/manifest.json"
{
  printf '{\n'
  printf '  "version": 1,\n'
  printf '  "ext": "m4a",\n'
  printf '  "generated": "%s",\n' "$(date +%Y-%m-%d)"
  printf '  "voices": {'
  first_v=1
  for lang in sl en; do
    vf="${OUT_ROOT}/${lang}/_voice.txt"
    [ -f "$vf" ] || continue
    [ "$first_v" -eq 1 ] || printf ','
    printf '\n    "%s": "%s"' "$lang" "$(tr -d '\n' < "$vf")"
    first_v=0
  done
  [ "$first_v" -eq 1 ] || printf '\n  '
  printf '},\n'
  printf '  "langs": {'
  first_l=1
  for lang in sl en; do
    kf="${OUT_ROOT}/${lang}/_keys.txt"
    [ -s "$kf" ] || continue
    [ "$first_l" -eq 1 ] || printf ','
    printf '\n    "%s": [' "$lang"
    first_k=1
    while IFS= read -r k; do
      [ -n "$k" ] || continue
      [ "$first_k" -eq 1 ] || printf ','
      printf '\n      "%s"' "$k"
      first_k=0
    done < "$kf"
    [ "$first_k" -eq 1 ] || printf '\n    '
    printf ']'
    first_l=0
  done
  [ "$first_l" -eq 1 ] || printf '\n  '
  printf '}\n'
  printf '}\n'
} > "$MANIFEST"

echo
echo "Manifest: assets/audio/manifest.json"
echo "Zapisanih: ${TOTAL_OK}   napak: ${TOTAL_FAIL}"
echo "Poslušni test: dev/audio-lab.html"
