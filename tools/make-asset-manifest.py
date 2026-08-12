#!/usr/bin/env python3
"""
Osveži sezname, ki jih potrebuje service worker.

    python3 tools/make-asset-manifest.py            # osveži
    python3 tools/make-asset-manifest.py --check    # samo preveri (izhod 1, če je zastarelo)

Zakaj orodje in ne ročni seznam: `CORE_ASSETS` v `sw.js` se je enkrat že razšel
z resničnostjo — manjkalo je 17 modulov, kar pomeni, da se aplikacija BREZ
OMREŽJA sploh ne bi zagnala. Ročno vzdrževan seznam je past; ta skripta ga
prepiše iz stanja na disku.

Kaj naredi:
  1. `assets/img/manifest.json` — seznam vseh slik (bere ga sw.js za predpomnjenje
     medijev; dino slike MORAJO biti predpomnjene vnaprej, ker je nagrada redka
     in bi bila ob edinem izplačilu brez omrežja zlomljena),
  2. prepiše blok `const CORE_ASSETS = [...]` v `sw.js` (koda, slog, pisave),
  3. dvigne `VERSION` v `sw.js`, če se je vsebina spremenila — brez tega bi
     brskalnik obdržal star predpomnilnik.

Zvok se NE navaja tu: sw.js ga prebere iz `assets/audio/manifest.json`, ki ga
zgenerira `tools/make-voice-pack.sh`.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Mape, ki v aplikacijo ne gredo.
SKIP_DIRS = {".git", "dev", "tools", "node_modules", ".DS_Store"}

CODE_SUFFIXES = {".js", ".css"}
IMG_SUFFIXES = {".webp", ".png", ".jpg", ".jpeg", ".svg"}


def rel(p: Path) -> str:
    return "./" + p.relative_to(ROOT).as_posix()


def walk(base: Path):
    for p in sorted(base.rglob("*")):
        if not p.is_file():
            continue
        if any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts):
            continue
        if p.name.startswith("."):
            continue
        yield p


def collect_core() -> list[str]:
    """Vse, kar mora biti na voljo, da se aplikacija zažene brez omrežja."""
    core = ["./", "./index.html", "./manifest.webmanifest"]
    for sub in ("css", "js"):
        base = ROOT / sub
        if base.is_dir():
            core += [rel(p) for p in walk(base) if p.suffix in CODE_SUFFIXES]
    fonts = ROOT / "assets" / "fonts"
    if fonts.is_dir():
        core += [rel(p) for p in walk(fonts) if p.suffix == ".woff2"]
    return core


def collect_images() -> list[str]:
    """Poti relativno na `assets/img/` — tako jih pričakuje sw.js."""
    base = ROOT / "assets" / "img"
    if not base.is_dir():
        return []
    return [p.relative_to(base).as_posix() for p in walk(base) if p.suffix in IMG_SUFFIXES]


def render_core_block(core: list[str]) -> str:
    body = "\n".join(f"  '{p}'," for p in core).rstrip(",")
    return "const CORE_ASSETS = [\n" + body + "\n];"


def main() -> int:
    check = "--check" in sys.argv

    core = collect_core()
    images = collect_images()

    sw_path = ROOT / "sw.js"
    sw = sw_path.read_text(encoding="utf-8")

    m = re.search(r"const CORE_ASSETS = \[.*?\];", sw, re.S)
    if not m:
        print("NAPAKA: v sw.js ne najdem bloka CORE_ASSETS", file=sys.stderr)
        return 1

    new_block = render_core_block(core)
    core_changed = m.group(0) != new_block

    img_path = ROOT / "assets" / "img" / "manifest.json"
    old_images = []
    if img_path.is_file():
        try:
            old_images = json.loads(img_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            old_images = []
    img_changed = old_images != images

    if check:
        if core_changed or img_changed:
            if core_changed:
                print("ZASTARELO: CORE_ASSETS v sw.js se ne ujema z diskom")
            if img_changed:
                print("ZASTARELO: assets/img/manifest.json se ne ujema z diskom")
            return 1
        print(f"V redu: {len(core)} datotek jedra, {len(images)} slik.")
        return 0

    if img_changed:
        img_path.parent.mkdir(parents=True, exist_ok=True)
        img_path.write_text(json.dumps(images, indent=0, ensure_ascii=False) + "\n", encoding="utf-8")

    if core_changed:
        sw = sw[: m.start()] + new_block + sw[m.end() :]

    # Nova vsebina = nov predpomnilnik, sicer brskalnik obdrži staro.
    if core_changed or img_changed:
        vm = re.search(r"const VERSION = 'da-v(\d+)';", sw)
        if vm:
            nxt = int(vm.group(1)) + 1
            sw = sw[: vm.start()] + f"const VERSION = 'da-v{nxt}';" + sw[vm.end() :]
            print(f"VERSION → da-v{nxt}")
        sw_path.write_text(sw, encoding="utf-8")

    print(f"Jedro: {len(core)} datotek · slike: {len(images)}")
    if not (core_changed or img_changed):
        print("Nič se ni spremenilo.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
