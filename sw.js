/* sw.js — lets the app open without internet, and shows reminder notifications.
   When you change the app's files, bump VERSION so phones pick up the new copy. */
const VERSION = "teahouse-v4";
const FILES = [
  "./", "index.html", "config.js", "manifest.webmanifest", "css/styles.css",
  "js/core.js", "js/icons.js", "js/art.js", "js/map.js", "js/store.js", "js/push.js", "js/health.js", "js/app.js", "js/screens.js", "js/settings.js",
  "fonts/fonts.css", "fonts/bricolage-grotesque.woff2", "fonts/figtree.woff2", "fonts/figtree-ext.woff2",
  "icons/icon-192.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// App files: try the network first (so updates show up). If there's no internet, or it takes
// more than 4 seconds (bad signal), use the saved copy so the app always opens.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return; // GitHub calls always go straight to the network
  const saved = () => caches.match(req, { ignoreSearch: true });
  const fresh = fetch(req).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  });
  const slow = new Promise((resolve) => setTimeout(() => saved().then((hit) => hit && resolve(hit)), 4000));
  e.respondWith(
    Promise.race([fresh, slow]).catch(() => saved().then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});

self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { data = { body: e.data ? e.data.text() : "" }; }
  const title = data.title || "Tea House";
  e.waitUntil(self.registration.showNotification(title, {
    body: data.body || "Open the app to see what's due.",
    tag: data.tag || "reminder",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    data: { url: data.url || self.registration.scope }
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && "focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
