// Offline support. The build fills in the two constants (see vite.config.ts).
// Everything the game needs is stored once per version, except the 20 MB explainer video.
const VERSION = '78173042e55a';
const FILES = ["apple-touch-icon.png","assets/01-hello-0AcLrAcC.mp3","assets/02-your-cards-D-YYNtJg.mp3","assets/03-hide-five-PsGGhTQC.mp3","assets/04-rook-hid-22JRdzl1.mp3","assets/05-tap-ace-DDt-cX1p.mp3","assets/06-attack-rook-C_qadu-E.mp3","assets/07-won-queen-B_MimRKO.mp3","assets/08-refill-Cd3uoo6e.mp3","assets/09-rook-attacks-eZlL2HK1.mp3","assets/10-king-saved-BAFirlDv.mp3","assets/11-suits-CKxIanYi.mp3","assets/12-other-ace-BfzEsgoj.mp3","assets/13-glowing-row-BW79hKRh.mp3","assets/14-tie-war-c5uMgJJj.mp3","assets/15-war-target-BI9Hs7wv.mp3","assets/16-won-war-BMA5M7VP.mp3","assets/17-rook-again-CM4ilnn9.mp3","assets/18-zero-D5SfM7Qv.mp3","assets/19-try-jester-D24H2SVp.mp3","assets/20-good-luck-BM68gHIs.mp3","assets/21-dice-won-DVB6j7Cs.mp3","assets/22-rooks-turn-DzwWgmav.mp3","assets/23-tap-ten-8f2WQzuC.mp3","assets/24-glowing-DsdTKA06.mp3","assets/25-ten-scores-D76cO0Wv.mp3","assets/26-jack-DyLNrFNM.mp3","assets/27-ready-slap-Dvxa9lyX.mp3","assets/28-slap-won-rDjSpCOr.mp3","assets/29-slap-lost-C366NzpQ.mp3","assets/captions-BWwIY1VV.vtt","assets/index-C809zAOs.css","assets/index-OjXKR3ej.js","assets/poster-DjbJp8X5.jpg","assets/sculpt.worker-D1trQcmq.js","favicon.svg","icon-192.png","icon-512.png","icons.svg","index.html","manifest.webmanifest"];
// other games on the same web address have caches too: only ever touch our own
const MINE = `rogues-card ${self.registration.scope} `;
const CACHE = MINE + VERSION;
const url = (f) => new URL(f, self.registration.scope).href;
const KNOWN = new Set(FILES.map(url));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(url(f), { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(MINE) && k !== CACHE).map((k) => caches.delete(k)))));
});

/** Newest page when online; the stored one, which matches the stored files, when not. */
async function page(request) {
  const stored = () => caches.open(CACHE).then((c) => c.match(url('index.html')));
  const slow = new Promise((r) => setTimeout(r, 4000)).then(stored);
  const fresh = fetch(request).then((r) => (r.ok ? r : stored().then((s) => s ?? r)), stored);
  return (await Promise.race([fresh, slow])) ?? fresh;
}

/** Safari asks for sounds in pieces and refuses a complete answer. */
async function file(request) {
  const stored = await caches.open(CACHE).then((c) => c.match(request.url.split(/[?#]/)[0]));
  if (!stored) return fetch(request);
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!range) return stored;
  const all = await stored.arrayBuffer();
  const from = Number(range[1]);
  const to = Math.min(range[2] ? Number(range[2]) : Infinity, all.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.byteLength}` } });
  return new Response(all.slice(from, to + 1), {
    status: 206,
    headers: { 'Content-Type': stored.headers.get('Content-Type') ?? '', 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${all.byteLength}`, 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') e.respondWith(page(r));
  else if (KNOWN.has(r.url.split(/[?#]/)[0])) e.respondWith(file(r));
});
