/* No Worry Bridge service worker — cache version bumped for the
   VoiceBridge transcript overlap fix, so installed copies pick up the
   new layout instead of serving the old cached page. */
var CACHE = "no-worry-bridge-v44";

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* App root, whether this worker is served beside index.html
         (published PWA) or from assets/ (preview hosting). */
      var root = self.registration.scope.replace(/assets\/$/, "");
      var urls = [
        root,
        root + "index.html",
        root + "manifest.webmanifest",
        root + "icon-192.png",
        root + "icon-512.png",
        root + "apple-touch-icon.png",
        root + "assets/app-icon.png",
        root + "assets/app-icon-512.png",
        root + "assets/no-worry-bridge.jpg"
      ];
      return Promise.allSettled(urls.map(function (url) {
        return cache.add(new Request(url, { cache: "reload" }));
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE && key.indexOf("no-worry-bridge-") === 0) {
          return caches.delete(key);
        }
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  /* Pages: network first, so a new published version (like this
     overlap fix) is what installed copies open; cache is only the
     offline fallback. */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match(
            self.registration.scope.replace(/assets\/$/, ""));
        });
      })
    );
    return;
  }

  /* Assets: serve the cached copy fast, refresh it in the background. */
  event.respondWith(
    caches.match(req).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
