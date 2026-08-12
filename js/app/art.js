/**
 * Ilustracije: naslikane scene in ikone namesto risanih SVG nadomestkov.
 *
 * Vsaka scena in vsaka postaja ima naslikano sliko. Dokler je ni (ali če se ne
 * naloži), ostane SVG nadomestek — aplikacija nikoli ne pokaže luknje.
 *
 * Zakaj ena cela slika namesto več parallax plasti: sestavljanke iz izrezanih
 * AI plasti se poznajo (robovi, neujemanje svetlobe). Ena dovršena naslikana
 * scena z zelo počasnim Ken Burns dihanjem bere bolje in je hitrejša.
 */

const STYLE_ID = 'da-style-art';

const CSS = `
.da-scene {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--dur-scene) var(--ease-scene);
}
.da-scene[data-ready] { opacity: 1; }
.da-scene-img {
  position: absolute;
  inset: -2%;
  width: 104%;
  height: 104%;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  transform-origin: 50% 42%;
  animation: da-breathe 26s var(--ease-scene) infinite alternate;
}
/* Vinjeta: sceno posede v noč in dvigne berljivost vmesnika nad njo. */
.da-scene::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(122% 78% at 50% 34%, transparent 42%, var(--night-900) 100%),
    linear-gradient(180deg, transparent 38%, color-mix(in srgb, var(--night-900) 72%, transparent) 100%);
}
@keyframes da-breathe {
  from { transform: scale(1); }
  to   { transform: scale(1.035); }
}

/* Ikona postaje: naslikan predmet nadomesti SVG, ko je na voljo.
   Ovoj nima lastnega okvirja (display: contents), da nadomestni SVG podeduje
   natanko isto postavitev, kot bi jo imel kot neposreden otrok gostitelja. */
.da-ico-wrap { display: contents; }
.da-ico-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 50%;
}

@media (prefers-reduced-motion: reduce) {
  .da-scene-img { animation: none; }
  .da-scene { transition-duration: 120ms; }
}
`;

/** Vsako pot preverimo enkrat na sejo; manjkajoča slika ni napaka. */
const probes = new Map();

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = CSS;
  document.head.append(el);
}

/**
 * Ali slika obstaja? Vrne naloženi `Image` ali `null`.
 * @param {string} src
 * @returns {Promise<HTMLImageElement|null>}
 */
export function probeImage(src) {
  if (probes.has(src)) return probes.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  probes.set(src, p);
  return p;
}

/**
 * Scene po imenu iz `scene.backdrop`.
 *
 * `size`/`position` sta KADRIRANJE, ne okras: vmesnik pokrije spodnji del
 * zaslona, zato mora zanimivi del slike pasti nad njega. Pri taboru npr. šotor
 * s svetilko brez tega pristane točno za prvo vrstico ploščic.
 */
const BACKDROPS = {
  'scene-camp': {
    src: 'assets/img/scenes/camp/camp.webp',
    // Približaj in dvigni: šotor + svetilka + rebra gredo v glavo zaslona,
    // prazna temna tla pa ostanejo za ploščicami.
    size: 'auto 132%',
    position: '50% 86%'
  },
  'scene-museum': { src: 'assets/img/scenes/museum/hall.webp', position: '50% 30%' },
  'scene-dig': { src: 'assets/img/scenes/dig/field.webp', position: '50% 50%' }
};

/** @returns {{src:string,size?:string,position?:string}|null} */
export function backdropSpec(name) {
  if (!name) return null;
  if (BACKDROPS[name]) return BACKDROPS[name];
  // Odri modov: predmet je zgoraj, vnos spodaj — privzeto kadriranje zadošča.
  if (name.startsWith('stage-')) return { src: `assets/img/scenes/${name}.webp`, position: '50% 34%' };
  return null;
}

/**
 * Naslikano ozadje scene. Sliko naloži v ozadju in jo mirno pretopi čez
 * obstoječo vsebino plasti; če je ni, ne naredi ničesar in nadomestek ostane.
 *
 * @param {HTMLElement} layer  #scene-layer ali enakovreden vsebnik
 * @param {string} name        ime iz `scene.backdrop`
 * @returns {{destroy():void}}
 */
export function mountBackdrop(layer, name) {
  injectStyle();
  const spec = backdropSpec(name);
  let node = null;
  let cancelled = false;

  if (spec) {
    probeImage(spec.src).then((img) => {
      if (cancelled || !img || !layer.isConnected) return;
      node = document.createElement('div');
      node.className = 'da-scene';
      node.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('div');
      inner.className = 'da-scene-img';
      inner.style.backgroundImage = `url("${img.src}")`;
      if (spec.size) inner.style.backgroundSize = spec.size;
      if (spec.position) inner.style.backgroundPosition = spec.position;
      node.append(inner);
      layer.append(node);
      requestAnimationFrame(() => {
        if (node) node.dataset.ready = '';
      });
    });
  }

  return {
    destroy() {
      cancelled = true;
      node?.remove();
      node = null;
    }
  };
}

/**
 * Ikona postaje: vrne vsebnik z nadomestnim SVG, ki ga naslikana ikona
 * zamenja, brž ko se naloži.
 *
 * @param {string} src            pot do naslikane ikone
 * @param {string} fallbackMarkup SVG markup, ki drži mesto
 * @returns {HTMLElement}
 */
export function mountIcon(src, fallbackMarkup) {
  injectStyle();
  const wrap = document.createElement('span');
  wrap.className = 'da-ico-wrap';
  wrap.innerHTML = fallbackMarkup || '';

  // Brez preverjanja `isConnected`: ko je slika že v predpomnilniku, se obljuba
  // razreši, PREDEN gostitelj ploščico vstavi v dokument — takrat bi zamenjava
  // tiho odpadla in ostal bi nadomestni SVG.
  probeImage(src).then((img) => {
    if (!img) return;
    const el = document.createElement('img');
    el.className = 'da-ico-img';
    el.src = img.src;
    el.alt = '';
    el.draggable = false;
    wrap.replaceChildren(el);
  });

  return wrap;
}
