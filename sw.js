// Written by tools/sw.mjs. Keeps the game for offline play. An update shows on the visit after it is downloaded.
const SCOPE = new URL('./', self.location).href, PREFIX = 'tocks-big-night:' + new URL(SCOPE).pathname + ':', CORE = PREFIX + '06abc20a28';
const FILES = ["./","index.html","style.css","icon.svg","manifest.webmanifest","src/acts.js","src/audio.js","src/build.js","src/cast.js","src/game.js","src/levels.js","src/sim.js","src/store.js","src/timing.js","src/tones.js","src/view.js","fonts/Fraunces-OFL.txt","fonts/Inter-OFL.txt","fonts/fraunces.woff2","fonts/inter.woff2","audio/brass.mp3","audio/clockwork.mp3","audio/encore.mp3","audio/fx.mp3","audio/menu.mp3","audio/rehearsal.mp3","audio/strings.mp3","audio/waltz.mp3"].map(f => new URL(f, SCOPE).href);
self.addEventListener('install', e => e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PREFIX) && k !== CORE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0]; if (e.request.method !== 'GET' || !url.startsWith(SCOPE)) return;
  e.respondWith(caches.open(CORE).then(c => c.match(url)).then(hit => hit || fetch(e.request)));
});
