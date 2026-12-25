// Writes sw.js, which keeps the game for offline play. Run it before every release: node tools/sw.mjs
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const dir = d => fs.readdirSync(d).sort().map(f => `${d}/${f}`);
export const files = () => ['index.html', 'style.css', 'icon.svg', 'manifest.webmanifest', ...dir('src'), ...dir('fonts'), ...dir('audio')];
export const text = () => { const h = createHash('sha256'), l = files(); for (const f of l) h.update(f).update(fs.readFileSync(f)); return `// Written by tools/sw.mjs. Keeps the game for offline play. An update shows on the visit after it is downloaded.
const SCOPE = new URL('./', self.location).href, PREFIX = 'tocks-big-night:' + new URL(SCOPE).pathname + ':', CORE = PREFIX + '${h.digest('hex').slice(0, 10)}';
const FILES = ${JSON.stringify(['./', ...l])}.map(f => new URL(f, SCOPE).href);
self.addEventListener('install', e => e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PREFIX) && k !== CORE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = e.request.url.split(/[?#]/)[0]; if (e.request.method !== 'GET' || !url.startsWith(SCOPE)) return;
  e.respondWith(caches.open(CORE).then(c => c.match(url)).then(hit => hit || fetch(e.request)));
});
`; };
if (process.argv[1] === fileURLToPath(import.meta.url)) { fs.writeFileSync('sw.js', text()); console.log('sw.js', files().length, 'files'); }
