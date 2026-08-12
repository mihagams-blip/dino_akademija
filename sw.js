/**
 * Service worker — offline in hitrost.
 *
 * Strategija:
 *  - Koda in slog: stale-while-revalidate (takoj iz predpomnilnika, tiho osveži).
 *  - Pisave in zvok: cache-first (nespremenljivi).
 *  - Slike dinozavrov: PREDPOMNI VNAPREJ. Nagrada je redka; če bi se slika naložila
 *    lazy, bi bila ob edinem izplačilu brez omrežja zlomljena — to je nesprejemljivo.
 *  - Navigacija: network-first z zasilnim izhodom na predpomnjen index.html.
 *
 * OPOMBA: service worker zahteva secure context. Na iPhonu prek LAN IP-ja se NE
 * registrira (http://192.168.x.x ni secure) — offline se preverja po deployu na HTTPS.
 * Zato je registracija strogo aditivna: brez nje mora aplikacija delovati enako.
 */

const VERSION = 'da-v3';
const CORE = `${VERSION}-core`;
const MEDIA = `${VERSION}-media`;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/base.css',
  './css/fonts.css',
  './css/tokens.css',
  './js/app/art.js',
  './js/app/main.js',
  './js/app/parallax.js',
  './js/app/particles.js',
  './js/app/scene-manager.js',
  './js/content/dinos.js',
  './js/content/en.js',
  './js/content/i18n.js',
  './js/content/numwords-en.js',
  './js/content/numwords-sl.js',
  './js/content/sl.js',
  './js/content/strokes.js',
  './js/engine/audio.js',
  './js/engine/bands.js',
  './js/engine/input-widgets.js',
  './js/engine/reward.js',
  './js/engine/rng.js',
  './js/engine/round.js',
  './js/engine/store.js',
  './js/engine/trace-widget.js',
  './js/engine/tts.js',
  './js/modes/bignumbers.js',
  './js/modes/dinoquiz.js',
  './js/modes/letters-lower.js',
  './js/modes/letters-upper.js',
  './js/modes/math100.js',
  './js/modes/math20.js',
  './js/scenes/ceremony.js',
  './js/scenes/dino-art.js',
  './js/scenes/home.js',
  './js/scenes/museum.js',
  './js/scenes/parent.js',
  './js/scenes/round.js',
  './assets/fonts/andika-400-latin-ext.woff2',
  './assets/fonts/andika-400-latin.woff2',
  './assets/fonts/andika-700-latin-ext.woff2',
  './assets/fonts/andika-700-latin.woff2',
  './assets/fonts/fredoka-var-latin-ext.woff2',
  './assets/fonts/fredoka-var-latin.woff2'
];

/** Posamezna manjkajoča datoteka ne sme podreti celotne namestitve. */
async function addAllTolerant(cache, urls) {
  await Promise.all(
    urls.map((u) =>
      cache.add(new Request(u, { cache: 'reload' })).catch(() => {
        /* datoteka (še) ne obstaja — preskoči */
      })
    )
  );
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CORE);
      await addAllTolerant(cache, CORE_ASSETS);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
      // Slike dinozavrov in zvok predpomni po aktivaciji (ne blokiraj namestitve).
      precacheMedia().catch(() => {});
    })()
  );
});

async function precacheMedia() {
  const cache = await caches.open(MEDIA);
  const urls = [];
  try {
    const res = await fetch('./assets/audio/manifest.json');
    if (res.ok) {
      const m = (await res.json()) || {};
      // Oblika manifesta je {ext, langs:{sl:[ključ…], en:[…]}} — ključi NISO
      // imena datotek: `letter.a` → `letter-a.m4a`. Ista pretvorba je v
      // js/engine/audio.js (slug) in v tools/make-voice-pack.sh.
      const ext = typeof m.ext === 'string' ? m.ext : 'm4a';
      const slug = (k) => String(k).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const langs = m.langs && typeof m.langs === 'object' ? m.langs : {};
      for (const lang of Object.keys(langs)) {
        for (const key of langs[lang] || []) urls.push(`./assets/audio/${lang}/${slug(key)}.${ext}`);
      }
    }
  } catch { /* zvočnega paketa (še) ni */ }
  try {
    const res = await fetch('./assets/img/manifest.json');
    if (res.ok) {
      const list = await res.json();
      for (const p of list || []) urls.push(`./assets/img/${p}`);
    }
  } catch { /* slikovnega manifesta (še) ni */ }
  await addAllTolerant(cache, urls);
}

const isMedia = (url) =>
  /\/assets\/(img|audio|fonts)\//.test(url.pathname) ||
  /\.(png|webp|jpg|svg|m4a|mp3|woff2)$/.test(url.pathname);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigacija: omrežje najprej, sicer predpomnjen index.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(async () => (await caches.match('./index.html')) || Response.error())
    );
    return;
  }

  // Mediji: cache-first (nespremenljivi).
  if (isMedia(url)) {
    e.respondWith(
      (async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) (await caches.open(MEDIA)).put(req, res.clone());
        return res;
      })()
    );
    return;
  }

  // Koda in slog: stale-while-revalidate.
  e.respondWith(
    (async () => {
      const cache = await caches.open(CORE);
      const hit = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => hit || Response.error());
      return hit || network;
    })()
  );
});
