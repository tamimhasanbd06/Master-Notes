const CACHE = "master-notes-shell-v2";
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

async function primeShell() {
  const cache = await caches.open(CACHE);
  const page = await fetch("/");
  if (!page.ok) throw new Error("Unable to cache the application shell.");
  await cache.put("/", page.clone());
  const html = await page.text();
  const assetPaths = [...html.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)]
    .map(match => match[1])
    .filter(path => path.startsWith("/") && !path.startsWith("//"));
  await Promise.allSettled([...new Set([...SHELL.slice(1), ...assetPaths])].map(async path => {
    const response = await fetch(path);
    if (response.ok) await cache.put(path, response);
  }));
}

self.addEventListener("install", event => {
  event.waitUntil(primeShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put("/", copy));
          return response;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      });
      return cached || network;
    })
  );
});
