/**
 * Poteze glifov — podatki za sledenje s prstom (motorično kodiranje).
 *
 * Zakaj sploh obstaja: otrok, ki črko OBRIŠE, si jo zapomni z roko, ne le z
 * očmi. Prav ta motorična sled je edini zanesljiv popravek za zamenjave b/d —
 * zato `b` začne s PALICO, `d` pa s KROGCEM. To ni estetska izbira; to je
 * razlika, ki jo roka pomni.
 *
 * Koordinatni sistem
 * ------------------
 * Vse točke so normalizirane v ENOTSKI KVADRAT (0…1), izhodišče zgoraj levo,
 * y raste navzdol (kot na zaslonu). Kvadrat vsebuje CELO črkovno polje —
 * od zgornjega roba podaljška navzgor do dna podaljška navzdol — zato so
 * velike in male črke med seboj pravilno velike, brez dodatnega računanja.
 *
 *   y = 0.06  ASC   vrh podaljška navzgor (b d f h k l)
 *   y = 0.13  CAP   vrh velikih črk
 *   y = 0.36  XH    x-višina (vrh malih črk brez podaljška)
 *   y = 0.86  BASE  osnovna črta
 *   y = 0.99  DESC  dno podaljška navzdol (g j p q y)
 *
 * Oblika sledi pisavi **Andika**: enonadstropna `a` in `g`, `l` je gola
 * navpičnica, veliki `I` ima zgornjo in spodnjo prečko (razločljivost l / I).
 *
 * Vrstni red potez je ŠOLSKI
 * --------------------------
 *  1. od zgoraj navzdol, od leve proti desni,
 *  2. najprej nosilna oblika (steblo ali krogec), potem prislonjeni deli,
 *  3. vodoravna prečka, ki NEKAJ PREČKA (A E F H t), gre nazadnje,
 *  4. streha črke T ni prečka — steblo visi z nje, zato gre streha prva,
 *  5. pika na i / j gre nazadnje, strešica na Č Š Ž č š ž prav tako.
 *
 * Oblika zapisa
 * -------------
 *   STROKES['A'] = {
 *     glyph: 'A',
 *     strokes: [ { points:[[x,y],…], hint:'…', dir:[dx,dy], length:0.8, dot:false } ],
 *     box: { x, y, w, h },     // tesen okvir vseh točk
 *     length                    // skupna dolžina poti
 *   }
 *
 * `hint` je RAZVOJNA oznaka (dev/strokes-review.html za starše), ne UI besedilo —
 * otroški vmesnik je nikoli ne izpiše, zato ne gre skozi i18n.
 */

/* ══════════════════════════════════════════════════════════════════════════
   Merilo
   ══════════════════════════════════════════════════════════════════════════ */

const ASC = 0.06;
const CAP = 0.13;
const XH = 0.36;
const BASE = 0.86;
const DESC = 0.99;

/** Sredina velike črke in sredina x-višine — pogosti sidri krivulj. */
const MID = (CAP + BASE) / 2; // 0.495
const XMID = (XH + BASE) / 2; // 0.61

/** Polovična višina malega trebuščka (o, a, c …). */
const BOWL_RY = (BASE - XH) / 2; // 0.25
/** Polovična širina malega trebuščka — Andika je skoraj okrogla. */
const BOWL_RX = 0.22;

/** Rame pri n m h r: krivulja od stebla do x-višine. */
const SHOULDER_RY = 0.135;
const SHOULDER_CY = XH + SHOULDER_RY; // 0.495

export const METRICS = Object.freeze({ ASC, CAP, XH, BASE, DESC, MID, XMID });

/* ══════════════════════════════════════════════════════════════════════════
   Geometrijski pomočki (čisti, deterministični)
   ══════════════════════════════════════════════════════════════════════════ */

/** Tri decimalke so pod ločljivostjo prsta in obdržijo datoteko berljivo. */
function r3(n) {
  return Math.round(n * 1000) / 1000;
}

/**
 * Lok elipse. Kot 0° kaže desno, 90° navzdol (y raste navzdol), zato
 * NARAŠČAJOČ kot teče v smeri urinega kazalca, padajoč pa proti njej.
 * Krivulje so vzorčene na ~11°, kar je za prst gladko in poceni.
 */
function arc(cx, cy, rx, ry, a0, a1, steps) {
  const n = Math.max(2, steps || Math.ceil(Math.abs(a1 - a0) / 11));
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const deg = a0 + ((a1 - a0) * i) / n;
    const rad = (deg * Math.PI) / 180;
    out.push([r3(cx + rx * Math.cos(rad)), r3(cy + ry * Math.sin(rad))]);
  }
  return out;
}

/** Ravna poteza skozi podane točke (že zaokrožene ali ne). */
function line(...pts) {
  return pts.map(([x, y]) => [r3(x), r3(y)]);
}

/** Zlepi odseke v eno potezo in odvrže podvojene stike. */
function join(...parts) {
  const out = [];
  for (const part of parts) {
    for (const p of part) {
      const last = out[out.length - 1];
      if (last && Math.abs(last[0] - p[0]) < 1e-4 && Math.abs(last[1] - p[1]) < 1e-4) continue;
      out.push([r3(p[0]), r3(p[1])]);
    }
  }
  return out;
}

/** Rame za n / m / h / r: od stebla čez vrh x-višine navzdol. */
function shoulder(xLeft, xRight, endDeg = 360) {
  const cx = (xLeft + xRight) / 2;
  const rx = (xRight - xLeft) / 2;
  return arc(cx, SHOULDER_CY, rx, SHOULDER_RY, 180, endDeg);
}

function polyLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return total;
}

/** Enotski vektor začetne smeri — puščica na zaslonu kaže tja. */
function startDirection(points) {
  const target = Math.min(0.09, polyLength(points) * 0.4);
  let walked = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i][0] - points[0][0];
    const dy = points[i][1] - points[0][1];
    walked += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    if (walked >= target || i === points.length - 1) {
      const len = Math.hypot(dx, dy) || 1;
      return [r3(dx / len), r3(dy / len)];
    }
  }
  return [1, 0];
}

/**
 * Poteza. `dot` označuje piko (i, j): pot je prekratka za drsenje, zato jo
 * gradnik dopolni že s tapom v tolerančnem krogu.
 */
function stroke(points, hint, opts) {
  const pts = points.map(([x, y]) => Object.freeze([r3(x), r3(y)]));
  return Object.freeze({
    points: Object.freeze(pts),
    hint,
    dir: Object.freeze(startDirection(pts)),
    length: r3(polyLength(pts)),
    dot: !!(opts && opts.dot)
  });
}

/** Pika nad i / j — kratka navpična sled, da ima tudi tap smer. */
function dot(cx, cy, hint) {
  return stroke(line([cx, cy - 0.012], [cx, cy + 0.012]), hint, { dot: true });
}

/** Strešica nad veliko črko (Č Š Ž) — nad velikostjo velikih črk. */
function caronUpper() {
  return stroke(line([0.36, 0.005], [0.5, 0.085], [0.64, 0.005]), 'strešica: navzdol in navzgor');
}

/** Strešica nad malo črko (č š ž) — nad x-višino. */
function caronLower() {
  return stroke(line([0.38, 0.155], [0.5, 0.255], [0.62, 0.155]), 'strešica: navzdol in navzgor');
}

/* ══════════════════════════════════════════════════════════════════════════
   Sestavljanje slovarja
   ══════════════════════════════════════════════════════════════════════════ */

const TABLE = Object.create(null);

function put(glyph, strokes) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let total = 0;
  for (const s of strokes) {
    total += s.length;
    for (const [x, y] of s.points) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  TABLE[glyph] = Object.freeze({
    glyph,
    strokes: Object.freeze(strokes),
    box: Object.freeze({ x: r3(minX), y: r3(minY), w: r3(maxX - minX), h: r3(maxY - minY) }),
    length: r3(total)
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   VELIKE ČRKE
   ══════════════════════════════════════════════════════════════════════════ */

put('A', [
  stroke(line([0.5, CAP], [0.16, BASE]), 'poševno navzdol na levo'),
  stroke(line([0.5, CAP], [0.84, BASE]), 'poševno navzdol na desno'),
  stroke(line([0.253, 0.66], [0.747, 0.66]), 'vodoravna prečka')
]);

put('B', [
  stroke(line([0.24, CAP], [0.24, BASE]), 'steblo navzdol'),
  stroke(arc(0.24, 0.3125, 0.44, 0.1825, 270, 450), 'zgornji trebušček'),
  stroke(arc(0.24, 0.6775, 0.5, 0.1825, 270, 450), 'spodnji trebušček')
]);

put('C', [stroke(arc(0.5, MID, 0.32, 0.365, 310, 50), 'lok nazaj čez vrh in okoli')]);

put('Č', [
  stroke(arc(0.5, MID, 0.32, 0.365, 310, 50), 'lok nazaj čez vrh in okoli'),
  caronUpper()
]);

put('D', [
  stroke(line([0.24, CAP], [0.24, BASE]), 'steblo navzdol'),
  stroke(arc(0.24, MID, 0.52, 0.365, 270, 450), 'velik trebušček od vrha do tal')
]);

put('E', [
  stroke(line([0.24, CAP], [0.24, BASE]), 'steblo navzdol'),
  stroke(line([0.24, CAP], [0.76, CAP]), 'zgornja vodoravna'),
  stroke(line([0.24, MID], [0.7, MID]), 'srednja vodoravna'),
  stroke(line([0.24, BASE], [0.76, BASE]), 'spodnja vodoravna')
]);

put('F', [
  stroke(line([0.26, CAP], [0.26, BASE]), 'steblo navzdol'),
  stroke(line([0.26, CAP], [0.76, CAP]), 'zgornja vodoravna'),
  stroke(line([0.26, MID], [0.68, MID]), 'srednja vodoravna')
]);

put('G', [
  stroke(
    join(arc(0.5, MID, 0.32, 0.365, 310, 45), line([0.775, 0.68], [0.8, 0.585], [0.8, MID])),
    'lok kot C, na koncu navzgor'
  ),
  stroke(line([0.6, MID], [0.8, MID]), 'vodoravna prečka noter')
]);

put('H', [
  stroke(line([0.22, CAP], [0.22, BASE]), 'levo steblo navzdol'),
  stroke(line([0.78, CAP], [0.78, BASE]), 'desno steblo navzdol'),
  stroke(line([0.22, MID], [0.78, MID]), 'vodoravna prečka')
]);

put('I', [
  stroke(line([0.5, CAP], [0.5, BASE]), 'steblo navzdol'),
  stroke(line([0.32, CAP], [0.68, CAP]), 'zgornja prečka'),
  stroke(line([0.32, BASE], [0.68, BASE]), 'spodnja prečka')
]);

put('J', [
  stroke(join(line([0.655, CAP], [0.655, 0.66]), arc(0.5, 0.66, 0.155, 0.2, 0, 150)), 'navzdol in kljuka na levo')
]);

put('K', [
  stroke(line([0.24, CAP], [0.24, BASE]), 'steblo navzdol'),
  stroke(line([0.76, CAP], [0.3, 0.5]), 'zgornja roka do stebla'),
  stroke(line([0.3, 0.5], [0.78, BASE]), 'spodnja noga navzdol')
]);

put('L', [
  stroke(line([0.28, CAP], [0.28, BASE]), 'steblo navzdol'),
  stroke(line([0.28, BASE], [0.76, BASE]), 'vodoravna noga')
]);

put('M', [
  stroke(line([0.16, CAP], [0.16, BASE]), 'levo steblo navzdol'),
  stroke(line([0.16, CAP], [0.5, 0.72]), 'poševno navzdol v sredino'),
  stroke(line([0.5, 0.72], [0.84, CAP]), 'poševno navzgor'),
  stroke(line([0.84, CAP], [0.84, BASE]), 'desno steblo navzdol')
]);

put('N', [
  stroke(line([0.22, CAP], [0.22, BASE]), 'levo steblo navzdol'),
  stroke(line([0.22, CAP], [0.78, BASE]), 'poševno navzdol'),
  stroke(line([0.78, CAP], [0.78, BASE]), 'desno steblo navzdol')
]);

put('O', [stroke(arc(0.5, MID, 0.34, 0.365, 270, -90), 'krog: z vrha na levo in okoli')]);

put('P', [
  stroke(line([0.24, CAP], [0.24, BASE]), 'steblo navzdol'),
  stroke(arc(0.24, 0.3125, 0.46, 0.1825, 270, 450), 'trebušček zgoraj')
]);

put('Q', [
  stroke(arc(0.5, MID, 0.34, 0.365, 270, -90), 'krog: z vrha na levo in okoli'),
  stroke(line([0.605, 0.66], [0.845, 0.905]), 'repek navzven')
]);

put('R', [
  stroke(line([0.24, CAP], [0.24, BASE]), 'steblo navzdol'),
  stroke(arc(0.24, 0.3125, 0.44, 0.1825, 270, 450), 'trebušček zgoraj'),
  stroke(line([0.24, MID], [0.78, BASE]), 'noga poševno navzdol')
]);

/** S: zgornji lok nazaj čez vrh, diagonala, spodnji lok naprej okoli. */
const S_UPPER = () => arc(0.505, 0.31, 0.215, 0.18, 330, 150);
const S_LOWER = () => arc(0.495, 0.675, 0.215, 0.185, 300, 510);

put('S', [stroke(join(S_UPPER(), S_LOWER()), 'kača: nazaj, poševno, naprej')]);

put('Š', [stroke(join(S_UPPER(), S_LOWER()), 'kača: nazaj, poševno, naprej'), caronUpper()]);

put('T', [
  // Streha ni prečka: steblo visi z nje, zato gre streha prva.
  stroke(line([0.18, CAP], [0.82, CAP]), 'streha od leve proti desni'),
  stroke(line([0.5, CAP], [0.5, BASE]), 'steblo navzdol')
]);

put('U', [
  stroke(
    join(line([0.22, CAP], [0.22, 0.62]), arc(0.5, 0.62, 0.28, 0.24, 180, 0), line([0.78, 0.62], [0.78, CAP])),
    'navzdol, okoli po dnu in navzgor'
  )
]);

put('V', [
  stroke(line([0.16, CAP], [0.5, BASE]), 'poševno navzdol v konico'),
  stroke(line([0.5, BASE], [0.84, CAP]), 'poševno navzgor')
]);

put('W', [
  stroke(line([0.1, CAP], [0.29, BASE]), 'poševno navzdol'),
  stroke(line([0.29, BASE], [0.5, CAP]), 'poševno navzgor'),
  stroke(line([0.5, CAP], [0.71, BASE]), 'poševno navzdol'),
  stroke(line([0.71, BASE], [0.9, CAP]), 'poševno navzgor')
]);

put('X', [
  stroke(line([0.2, CAP], [0.8, BASE]), 'poševno navzdol na desno'),
  stroke(line([0.8, CAP], [0.2, BASE]), 'poševno navzdol na levo')
]);

put('Y', [
  stroke(line([0.18, CAP], [0.5, 0.5]), 'poševno navzdol v sredino'),
  stroke(line([0.82, CAP], [0.5, 0.5]), 'poševno navzdol v sredino'),
  stroke(line([0.5, 0.5], [0.5, BASE]), 'steblo navzdol')
]);

put('Z', [
  stroke(line([0.22, CAP], [0.78, CAP], [0.22, BASE], [0.78, BASE]), 'čez, poševno nazaj, čez')
]);

put('Ž', [
  stroke(line([0.22, CAP], [0.78, CAP], [0.22, BASE], [0.78, BASE]), 'čez, poševno nazaj, čez'),
  caronUpper()
]);

/* ══════════════════════════════════════════════════════════════════════════
   MALE ČRKE
   Andika: enonadstropna a in g, gola navpična l.
   ══════════════════════════════════════════════════════════════════════════ */

/** Sklenjen krogec malih črk (a d g q) — z desne zgoraj proti levi in okoli. */
const BOWL = (cx) => arc(cx, XMID, BOWL_RX, BOWL_RY, 300, -60);

put('a', [
  stroke(BOWL(0.5), 'krogec: nazaj čez vrh in okoli'),
  stroke(line([0.72, XH], [0.72, BASE]), 'palica ob desni strani')
]);

put('b', [
  // b se ZAČNE s palico — po tem se loči od d.
  stroke(line([0.28, ASC], [0.28, BASE]), 'dolga palica navzdol'),
  stroke(arc(0.28, XMID, 0.44, BOWL_RY, 270, 450), 'trebušček naprej')
]);

put('c', [stroke(arc(0.5, XMID, BOWL_RX, BOWL_RY, 310, 50), 'lok nazaj čez vrh in okoli')]);

put('č', [
  stroke(arc(0.5, XMID, BOWL_RX, BOWL_RY, 310, 50), 'lok nazaj čez vrh in okoli'),
  caronLower()
]);

put('d', [
  // d se ZAČNE s krogcem — po tem se loči od b.
  stroke(BOWL(0.5), 'krogec: nazaj čez vrh in okoli'),
  stroke(line([0.72, ASC], [0.72, BASE]), 'dolga palica ob desni strani')
]);

put('e', [
  stroke(
    join(line([0.29, 0.584], [0.719, 0.584]), arc(0.5, XMID, BOWL_RX, BOWL_RY, -6, -310)),
    'vodoravno naprej, nato lok nazaj in okoli'
  )
]);

put('f', [
  stroke(
    join(line([0.7, 0.15], [0.63, 0.075], [0.545, ASC], [0.48, 0.1], [0.455, 0.19]), line([0.455, BASE])),
    'kljuka na vrhu, nato navzdol'
  ),
  stroke(line([0.3, XH], [0.66, XH]), 'vodoravna prečka')
]);

put('g', [
  stroke(BOWL(0.5), 'krogec: nazaj čez vrh in okoli'),
  stroke(
    join(line([0.72, XH], [0.72, 0.8]), line([0.712, 0.885], [0.678, 0.945], [0.605, 0.985], [0.51, 0.99], [0.428, 0.966], [0.382, 0.925])),
    'palica navzdol in rep na levo'
  )
]);

put('h', [
  stroke(line([0.28, ASC], [0.28, BASE]), 'dolga palica navzdol'),
  stroke(join(shoulder(0.28, 0.72), line([0.72, BASE])), 'rame čez in navzdol')
]);

put('i', [
  stroke(line([0.5, XH], [0.5, BASE]), 'kratka palica navzdol'),
  dot(0.5, 0.21, 'pika na vrhu')
]);

put('j', [
  stroke(
    join(line([0.62, XH], [0.62, 0.8]), line([0.612, 0.885], [0.578, 0.945], [0.505, 0.985], [0.42, 0.99], [0.365, 0.962])),
    'palica navzdol in rep na levo'
  ),
  dot(0.62, 0.21, 'pika na vrhu')
]);

put('k', [
  stroke(line([0.29, ASC], [0.29, BASE]), 'dolga palica navzdol'),
  stroke(line([0.71, XH], [0.34, 0.63]), 'zgornja roka do palice'),
  stroke(line([0.34, 0.63], [0.72, BASE]), 'spodnja noga navzdol')
]);

put('l', [stroke(line([0.5, ASC], [0.5, BASE]), 'dolga palica navzdol')]);

put('m', [
  stroke(line([0.19, XH], [0.19, BASE]), 'kratka palica navzdol'),
  stroke(join(shoulder(0.19, 0.5), line([0.5, BASE])), 'prvo rame čez in navzdol'),
  stroke(join(shoulder(0.5, 0.81), line([0.81, BASE])), 'drugo rame čez in navzdol')
]);

put('n', [
  stroke(line([0.29, XH], [0.29, BASE]), 'kratka palica navzdol'),
  stroke(join(shoulder(0.29, 0.71), line([0.71, BASE])), 'rame čez in navzdol')
]);

put('o', [stroke(arc(0.5, XMID, BOWL_RX, BOWL_RY, 270, -90), 'krog: z vrha na levo in okoli')]);

put('p', [
  stroke(line([0.29, XH], [0.29, DESC]), 'palica navzdol pod črto'),
  stroke(arc(0.29, XMID, 0.42, BOWL_RY, 270, 450), 'trebušček naprej')
]);

put('q', [
  stroke(BOWL(0.5), 'krogec: nazaj čez vrh in okoli'),
  stroke(line([0.72, XH], [0.72, DESC]), 'palica navzdol pod črto')
]);

put('r', [
  stroke(line([0.32, XH], [0.32, BASE]), 'kratka palica navzdol'),
  stroke(shoulder(0.32, 0.72, 320), 'kratko rame na desno')
]);

/** s: pomanjšana kača iz velike S, umeščena med x-višino in črto. */
const s_UPPER = () => arc(0.5, 0.485, 0.185, 0.125, 330, 150);
const s_LOWER = () => arc(0.49, 0.735, 0.185, 0.125, 300, 510);

put('s', [stroke(join(s_UPPER(), s_LOWER()), 'kača: nazaj, poševno, naprej')]);

put('š', [stroke(join(s_UPPER(), s_LOWER()), 'kača: nazaj, poševno, naprej'), caronLower()]);

put('t', [
  stroke(
    join(line([0.48, 0.155], [0.48, 0.755]), line([0.505, 0.825], [0.565, 0.86], [0.64, 0.845])),
    'palica navzdol z rahlim zavojem'
  ),
  stroke(line([0.28, XH], [0.72, XH]), 'vodoravna prečka')
]);

put('u', [
  stroke(
    join(line([0.29, XH], [0.29, 0.7]), arc(0.5, 0.7, 0.21, 0.16, 180, 0), line([0.71, 0.7], [0.71, XH])),
    'navzdol, okoli po dnu in navzgor'
  ),
  stroke(line([0.71, XH], [0.71, BASE]), 'palica navzdol')
]);

put('v', [
  stroke(line([0.29, XH], [0.5, BASE]), 'poševno navzdol v konico'),
  stroke(line([0.5, BASE], [0.71, XH]), 'poševno navzgor')
]);

put('w', [
  stroke(line([0.16, XH], [0.315, BASE]), 'poševno navzdol'),
  stroke(line([0.315, BASE], [0.5, XH]), 'poševno navzgor'),
  stroke(line([0.5, XH], [0.685, BASE]), 'poševno navzdol'),
  stroke(line([0.685, BASE], [0.84, XH]), 'poševno navzgor')
]);

put('x', [
  stroke(line([0.29, XH], [0.71, BASE]), 'poševno navzdol na desno'),
  stroke(line([0.71, XH], [0.29, BASE]), 'poševno navzdol na levo')
]);

put('y', [
  stroke(line([0.29, XH], [0.525, 0.815]), 'poševno navzdol v sredino'),
  stroke(
    join(line([0.71, XH], [0.45, 0.865]), line([0.412, 0.935], [0.352, 0.978], [0.278, 0.99])),
    'poševno navzdol in rep na levo'
  )
]);

put('z', [
  stroke(line([0.3, XH], [0.7, XH], [0.3, BASE], [0.7, BASE]), 'čez, poševno nazaj, čez')
]);

put('ž', [
  stroke(line([0.3, XH], [0.7, XH], [0.3, BASE], [0.7, BASE]), 'čez, poševno nazaj, čez'),
  caronLower()
]);

/* ══════════════════════════════════════════════════════════════════════════
   Javni vmesnik
   ══════════════════════════════════════════════════════════════════════════ */

/** Vsi glifi: velike A–Z + Č Š Ž, male a–z + č š ž. */
export const STROKES = Object.freeze(TABLE);

/** Seznam ključev v vrstnem redu vpisa (velike, nato male). */
export const GLYPHS = Object.freeze(Object.keys(TABLE));

export const GLYPHS_UPPER = Object.freeze(GLYPHS.filter((g) => g === g.toUpperCase()));
export const GLYPHS_LOWER = Object.freeze(GLYPHS.filter((g) => g !== g.toUpperCase()));

/**
 * Podatki za glif ali `null`. Sprejme tudi večznakovni niz (vzame prvi znak),
 * da klicatelju ni treba čistiti vhoda.
 * @param {string} glyph
 */
export function strokesFor(glyph) {
  if (typeof glyph !== 'string' || glyph === '') return null;
  const key = Array.from(glyph)[0];
  return Object.prototype.hasOwnProperty.call(TABLE, key) ? TABLE[key] : null;
}

/** Ali za glif sploh obstajajo poteze (mod lahko nalogo izpusti). */
export function hasStrokes(glyph) {
  return strokesFor(glyph) !== null;
}

export default { STROKES, GLYPHS, GLYPHS_UPPER, GLYPHS_LOWER, METRICS, strokesFor, hasStrokes };
