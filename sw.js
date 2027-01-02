const prefix = "prime:" + self.registration.scope + ":";
const key = prefix + version;
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((cache) =>
        cache.addAll(
          files.map(
            (path) =>
              new Request(new URL(path, self.registration.scope), {
                cache: "reload",
              }),
          ),
        ),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== key) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(self.registration.scope)
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(key);
      return (
        (await cache.match(
          e.request.mode === "navigate" ? "index.html" : e.request,
          { ignoreSearch: true },
        )) || fetch(e.request)
      );
    })(),
  );
});

self.addEventListener("message",event=>{
  if(event.data==="prime-activate" && event.source && new URL(event.source.url).origin===self.location.origin)
    event.waitUntil(self.skipWaiting());
});
