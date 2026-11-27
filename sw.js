// Boulder Scout offline support: app shell + map tiles you have viewed.
const SHELL = "bs-shell-v5", TILES = "bs-tiles-v1", MAX_TILES = 4000;
const SHELL_URLS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
  "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js", "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css",
  "https://unpkg.com/three@0.147.0/build/three.min.js",
  "https://cdn.jsdelivr.net/npm/laz-perf@0.0.7/lib/laz-perf.js", "https://cdn.jsdelivr.net/npm/laz-perf@0.0.7/lib/laz-perf.wasm"];
const TILE_HOSTS = /server\.arcgisonline\.com|basemap\.nationalmap\.gov|tile\.opentopomap\.org|tile\.openstreetmap\.org|elevation-tiles-prod|tiles\.macrostrat\.org/;
self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_URLS.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
let trimming = false;
async function trim() { if (trimming) return; trimming = true; try { const c = await caches.open(TILES), ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); } finally { trimming = false; } }
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = req.url;
  if (TILE_HOSTS.test(url)) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok) { c.put(req, r.clone()); trim(); } return r; }).catch(() => hit || Response.error());
      return hit || net;
    }));
    return;
  }
  const sameOrigin = new URL(url).origin === location.origin;
  if (sameOrigin || SHELL_URLS.includes(url)) {
    // network first for the app itself (so updates arrive), cache fallback offline
    e.respondWith(fetch(req).then(r => { if (r.ok) caches.open(SHELL).then(c => c.put(req, r.clone())); return r; }).catch(() => caches.match(req).then(r => r || caches.match("./index.html"))));
  }
  // everything else (lidar, APIs, AI) goes straight to the network
});
