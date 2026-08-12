/**
 * Okostje ⇄ živa žival — dvojna ilustracija na muzejski kartici.
 *
 * Otrok vidi izkopano OKOSTJE. Ko prst pritisne in DRŽI, se meso pretopi nazaj
 * na kosti; ko prst spusti, žival spet postane fosil. Prehod sledi prstu, zato
 * je odziv taktilen in ne "nagrada" — nič ne poskoči, nič ne utripa.
 *
 * Sliki sta namenoma generirani v PARU (isti izrez, isti položaj, ista
 * svetloba), zato se silhueti prekrivata in pretapljanje bere kot ena žival.
 *
 *   assets/img/fossils/<id>.webp   okostje  (osnovna plast)
 *   assets/img/dinos/<id>.webp     živa žival (plast nad njo)
 *
 * Degradacija je tiha in stopenjska:
 *   obe sliki   → okostje + držanje oživi
 *   samo ena    → ta slika, brez držanja
 *   nobene      → nadomestni SVG, ki ga poda klicatelj (silhueta)
 */

import { t } from '../content/i18n.js';

const STYLE_ID = 'da-style-dino-art';

const CSS = `
.da-morph {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-radius: inherit;
  touch-action: manipulation;
  -webkit-user-select: none;
          user-select: none;
  -webkit-touch-callout: none;
}
.da-morph-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  pointer-events: none;
  -webkit-user-drag: none;
}
/* Živa plast je nad okostjem; --alive vodi pretapljanje (0 = kosti, 1 = žival). */
.da-morph-life {
  opacity: var(--alive, 0);
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.da-morph[data-holding] .da-morph-life { transition-duration: var(--dur-enter); }

/* Topel pridih ob oživljanju — sij, ne blisk. */
.da-morph-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: calc(var(--alive, 0) * 0.55);
  background: radial-gradient(70% 55% at 50% 52%,
    color-mix(in srgb, var(--lantern-400) 34%, transparent), transparent 72%);
  transition: opacity var(--dur-ui) var(--ease-ui);
}

/* Namig se pokaže mirno in po prvi uporabi izgine za vedno. */
.da-morph-hint {
  position: absolute;
  left: 50%;
  bottom: var(--sp-3);
  transform: translate3d(-50%, 0, 0);
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-2) var(--sp-3);
  border-radius: var(--r-pill);
  background: color-mix(in srgb, var(--night-900) 62%, transparent);
  color: var(--bone-100);
  font-family: var(--font-ui);
  font-size: min(3.6vw, 15px);
  font-weight: 600;
  letter-spacing: .01em;
  white-space: nowrap;
  pointer-events: none;
  opacity: .92;
  transition: opacity var(--dur-ui) var(--ease-ui);
}
.da-morph[data-holding] .da-morph-hint,
.da-morph[data-used] .da-morph-hint { opacity: 0; }
.da-morph-hint svg { width: 18px; height: 18px; display: block; }

/* Gostitelji uporabljajo mrežo s place-items, ki elementa ne raztegne —
   ilustracija mora zapolniti celotno okno kartice, zato jo raztegnemo sami. */
.mus-card-sil > .da-morph,
.cer-card-top > .da-morph { place-self: stretch; }

/* Kartica nagrade ima širok pas, slika pa je pokončna 4:5 — s "contain" bi
   žival obvisela kot znamka sredi praznine. Tu jo režemo na pas. */
.cer-card-top .da-morph-layer {
  object-fit: cover;
  object-position: 50% 54%;
}

@media (prefers-reduced-motion: reduce) {
  .da-morph-life,
  .da-morph-glow { transition-duration: 120ms; }
}
`;

const ICON_HOLD =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/>' +
  '<path d="M12 11V4.5a1.5 1.5 0 0 1 3 0V11"/>' +
  '<path d="M15 11.5V7a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6h-1.2a5 5 0 0 1-3.9-1.9L5 15.5' +
  'a1.6 1.6 0 0 1 2.3-2.2L9 15"/>' +
  '</svg>';

/** Predpomnilnik razpoložljivosti slik — vsako pot preverimo enkrat na sejo. */
const probed = new Map();

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = CSS;
  document.head.append(el);
}

/** Naloži sliko in pove, ali obstaja. Manjkajoča slika ni napaka. */
function probe(src) {
  if (probed.has(src)) return probed.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  probed.set(src, p);
  return p;
}

export function fossilSrc(dino) {
  return `assets/img/fossils/${dino.id}.webp`;
}

export function lifeSrc(dino) {
  return dino.image ? `assets/img/${dino.image}` : `assets/img/dinos/${dino.id}.webp`;
}

/**
 * Vrne element s parom slik in vedenjem "drži = živo".
 *
 * @param {object} dino     zapis iz js/content/dinos.js
 * @param {object} opts
 * @param {Node}   opts.fallback   kaj pokazati, dokler (ali če) slik ni — npr. silhueta
 * @param {boolean} opts.hold      omogoči držanje (privzeto true)
 * @param {(alive:boolean)=>void} opts.onToggle  obvestilo ob začetku/koncu oživljanja
 * @returns {HTMLElement} element z metodo `destroy()`
 */
export function mountDinoArt(dino, opts = {}) {
  injectStyle();
  const allowHold = opts.hold !== false;

  const root = document.createElement('span');
  root.className = 'da-morph';
  root.setAttribute('role', 'img');

  // Dokler slike ne pridejo, drži mesto nadomestek (silhueta) — nič ne poskoči.
  if (opts.fallback) root.append(opts.fallback);

  const cleanups = [];
  let destroyed = false;

  Promise.all([probe(fossilSrc(dino)), probe(lifeSrc(dino))]).then(([fossilImg, lifeImg]) => {
    // `prefer: 'life'` obrne vlogi: v slovesnosti je otrok kosti pravkar izkopal,
    // zato mu kartica pokaže žival, ne še enkrat okostja.
    const wantLife = opts.prefer === 'life';
    const fossil = wantLife ? lifeImg || fossilImg : fossilImg;
    const life = wantLife ? null : lifeImg;
    if (destroyed || !fossil) return; // brez slike ostane nadomestek

    if (opts.fallback && opts.fallback.parentNode === root) opts.fallback.remove();

    const boneImg = document.createElement('img');
    boneImg.className = 'da-morph-layer da-morph-bone';
    boneImg.src = fossil.src;
    boneImg.alt = '';
    boneImg.draggable = false;
    root.append(boneImg);

    if (!life || !allowHold) {
      root.setAttribute('aria-label', opts.label || dino.id);
      return;
    }

    const lifeLayer = document.createElement('img');
    lifeLayer.className = 'da-morph-layer da-morph-life';
    lifeLayer.src = life.src;
    lifeLayer.alt = '';
    lifeLayer.draggable = false;

    const glow = document.createElement('span');
    glow.className = 'da-morph-glow';

    const hint = document.createElement('span');
    hint.className = 'da-morph-hint';
    hint.innerHTML = `${ICON_HOLD}<span>${t('museum.holdAlive')}</span>`;

    root.append(lifeLayer, glow, hint);
    root.setAttribute('aria-label', `${opts.label || dino.id} — ${t('a11y.holdAlive')}`);
    root.style.setProperty('--alive', '0');

    let heldBy = null;

    const setAlive = (on) => {
      root.style.setProperty('--alive', on ? '1' : '0');
      if (on) {
        root.dataset.holding = '';
        root.dataset.used = '';
      } else {
        delete root.dataset.holding;
      }
      opts.onToggle?.(on);
    };

    const down = (e) => {
      // Držanje je NAŠA gesta: kartica se ob njej ne sme obrniti na dejstva.
      e.stopPropagation();
      if (heldBy !== null) return; // drugi prst ne moti prvega
      heldBy = e.pointerId;
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        /* zajem ni nujen; brez njega delujeta pointerup in pointercancel */
      }
      setAlive(true);
    };

    const up = (e) => {
      if (heldBy === null || e.pointerId !== heldBy) return;
      e.stopPropagation();
      heldBy = null;
      try {
        if (root.hasPointerCapture?.(e.pointerId)) root.releasePointerCapture(e.pointerId);
      } catch {
        /* prazno */
      }
      setAlive(false);
    };

    root.addEventListener('pointerdown', down);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('pointerleave', up);
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    // Zavihek v ozadje ne sme pustiti živali "obtičane" v mesu.
    const onHidden = () => {
      if (document.hidden && heldBy !== null) {
        heldBy = null;
        setAlive(false);
      }
    };
    document.addEventListener('visibilitychange', onHidden);

    cleanups.push(() => {
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('pointerleave', up);
      document.removeEventListener('visibilitychange', onHidden);
    });
  });

  root.destroy = () => {
    destroyed = true;
    for (const fn of cleanups) fn();
    cleanups.length = 0;
  };

  return root;
}
