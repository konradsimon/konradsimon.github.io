// Seite: erst Netz (max. 1,5 s), sonst Zwischenspeicher. Code/Schrift: sofort aus dem
// Zwischenspeicher, Update im Hintergrund. Icons und Manifest: nie zwischenspeichern.
const C = "lampe-v7";
const FILES = ["/lampe/style.css", "/lampe/app.js", "/lampe/mqtt.min.js", "/fonts/Haskoy-Regular.ttf", "/fonts/Haskoy-Medium.ttf"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (/\.(png|svg|webmanifest)$/.test(u.pathname)) return;
  if (e.request.mode === "navigate") {
    e.respondWith(caches.open(C).then(async c => {
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
      const slow = new Promise(res => setTimeout(res, 1500)).then(() => c.match(e.request));
      try { return await Promise.race([net, slow.then(h => h || net)]); }
      catch { return (await c.match(e.request)) || Response.error(); }
    }));
    return;
  }
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
