/* Taply service worker: shell من الكاش، والبيانات دايماً من الشبكة */
const V = 'taply-v2';
const SHELL = [
  './',
  './index.html',
  './login.html',
  './admin.html',
  './super.html',
  './menu.html',
  './onboarding.html',
  './assets/style.css',
  './assets/landing.css',
  './assets/super.css',
  './assets/pwa.css',
  './assets/config.js',
  './assets/api.js',
  './assets/theme.js',
  './assets/pwa.js',
  './assets/qrcode.js',
  './assets/qr.js',
  './assets/menu.js',
  './assets/menu.css',
  './assets/bg3d.js',
  './assets/fonts/plex.css',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () { });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isCode(url) {
  return /\.(css|js)$/i.test(url.pathname);
}
function isStatic(url) {
  return /\.(png|jpg|jpeg|webp|svg|woff2?|ttf|ico)$/i.test(url.pathname) ||
    /\/assets\/fonts\//.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  /* أي حاجة على دومين تاني (Supabase، صور خارجية) بتعدي للشبكة ومش بتتكاش */
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () { });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html') || caches.match('./menu.html');
        });
      })
    );
    return;
  }

  /* الكود (js/css) دايماً من الشبكة الأول: مفيش نسخة قديمة عالقة على الموبايل */
  if (isCode(url)) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () { });
        }
        return res;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  if (isStatic(url)) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        const net = fetch(req).then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () { });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
  }
});
