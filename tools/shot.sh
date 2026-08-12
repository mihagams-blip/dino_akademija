#!/bin/bash
# Headless posnetek zaslona za kritik-zanko.
#
#   tools/shot.sh <pot-ali-url> <ime> [širina] [višina] [zakasnitev-ms]
#
# Primeri:
#   tools/shot.sh /index.html home                 # 390x844, telefon
#   tools/shot.sh /dev/widgets-lab.html widgets 390 2400
#   tools/shot.sh "/index.html#museum" museum 390 844 3000
#
# Posnetek gre v dev/shots/<ime>.png — kritik-agenti ga preberejo z Read.
# Deluje vzporedno in ne uporablja brskalniške plošče (vsak klic ima svoj profil).

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT="${DA_PORT:-8104}"

TARGET="${1:?uporaba: shot.sh <pot|url> <ime> [w] [h] [delay_ms]}"
NAME="${2:?manjka ime posnetka}"
W="${3:-390}"
H="${4:-844}"
DELAY="${5:-2500}"

case "$TARGET" in
  http*) URL="$TARGET" ;;
  *)     URL="http://localhost:${PORT}${TARGET}" ;;
esac

OUT="${ROOT}/dev/shots"
PROFILE="/tmp/da-chrome-shot-${NAME}"
mkdir -p "$OUT"
rm -f "${OUT}/${NAME}.png"

# Chrome se po --screenshot pogosto ne konča sam: poženi v ozadju,
# počakaj na datoteko, nato ubij. Bistveno hitreje kot fiksni timeout.
"$CHROME" \
  --headless=new \
  --disable-gpu \
  --no-sandbox \
  --hide-scrollbars \
  --no-first-run \
  --no-default-browser-check \
  --disable-features=Translate,MediaRouter \
  --user-data-dir="$PROFILE" \
  --force-device-scale-factor=2 \
  --window-size="${W},${H}" \
  --virtual-time-budget="${DELAY}" \
  --screenshot="${OUT}/${NAME}.png" \
  "$URL" >/dev/null 2>&1 &
CHROME_PID=$!

DEADLINE=$(( $(date +%s) + 60 ))
while [ ! -s "${OUT}/${NAME}.png" ]; do
  if [ "$(date +%s)" -ge "$DEADLINE" ]; then break; fi
  if ! kill -0 "$CHROME_PID" 2>/dev/null; then break; fi
  perl -e 'select(undef,undef,undef,0.25)'
done
perl -e 'select(undef,undef,undef,0.6)'   # datoteka se še piše
kill -9 "$CHROME_PID" 2>/dev/null
wait "$CHROME_PID" 2>/dev/null

if [ -s "${OUT}/${NAME}.png" ]; then
  echo "OK ${OUT}/${NAME}.png (${W}x${H} @2x, $(du -h "${OUT}/${NAME}.png" | cut -f1))"
else
  echo "NAPAKA: posnetek ni nastal — ${URL}" >&2
  exit 1
fi
