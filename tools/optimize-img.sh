#!/bin/bash
# Optimizacija GPT slike -> WebP za app.
#
#   tools/optimize-img.sh <vhod> <izhod.webp> [širina] [kakovost]
#
# Primeri:
#   tools/optimize-img.sh ~/Downloads/trex.png assets/img/dinos/tyrannosaurus.webp 900
#   tools/optimize-img.sh ~/Downloads/camp.png assets/img/scenes/camp/mid.webp 1200 78
#
# Uporablja vgrajeni `sips` (brez zunanjih odvisnosti).
# Proračun: kartice <= 150 KB, scene <= 300 KB. Skripta opozori ob prekoračitvi.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

SRC="${1:?uporaba: optimize-img.sh <vhod> <izhod.webp> [širina] [kakovost]}"
DST_REL="${2:?manjka izhodna pot}"
WIDTH="${3:-900}"
QUALITY="${4:-80}"

case "$DST_REL" in
  /*) DST="$DST_REL" ;;
  *)  DST="${ROOT}/${DST_REL}" ;;
esac

[ -f "$SRC" ] || { echo "NAPAKA: vhodna datoteka ne obstaja: $SRC" >&2; exit 1; }
mkdir -p "$(dirname "$DST")"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# 1) EXIF proč + normalizacija orientacije + zmanjšanje na ciljno širino
sips -s format png "$SRC" --out "${TMP}/step1.png" >/dev/null
sips --resampleWidth "$WIDTH" "${TMP}/step1.png" --out "${TMP}/step2.png" >/dev/null

# 2) WebP
sips -s format webp -s formatOptions "$QUALITY" "${TMP}/step2.png" --out "$DST" >/dev/null

BYTES=$(stat -f%z "$DST")
KB=$(( BYTES / 1024 ))
DIMS=$(sips -g pixelWidth -g pixelHeight "$DST" | awk '/pixel/{printf "%s ", $2}')

echo "OK ${DST_REL}  ${DIMS} ${KB} KB (q=${QUALITY})"

LIMIT=300
case "$DST_REL" in
  *dinos*|*card*) LIMIT=150 ;;
esac
if [ "$KB" -gt "$LIMIT" ]; then
  echo "OPOZORILO: ${KB} KB presega proračun ${LIMIT} KB — poskusi nižjo kakovost ali manjšo širino." >&2
fi
