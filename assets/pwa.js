/* Taply — طبقة التطبيق: تسجيل الـservice worker، شاشة البداية، زر التثبيت، وتنقل ناعم */
(function () {
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  /* ---------- شاشة البداية ---------- */
  function hideSplash() {
    const s = document.getElementById('splash');
    if (!s) return;
    s.classList.add('off');
    setTimeout(function () { if (s.parentNode) s.remove(); }, 420);
  }
  if (document.readyState === 'complete') setTimeout(hideSplash, 120);
  else window.addEventListener('load', function () { setTimeout(hideSplash, 120); });
  /* لو حصل خطأ في التحميل، منسيبش الشاشة عالقة */
  setTimeout(hideSplash, 4000);

  /* ---------- service worker ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { });
    });
  }

  /* ---------- زر التثبيت ---------- */
  let deferred = null;
  function paintInstall() {
    const btns = document.querySelectorAll('[data-install]');
    btns.forEach(function (b) { b.classList.toggle('hide', !deferred || standalone); });
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    paintInstall();
  });
  window.addEventListener('appinstalled', function () {
    deferred = null;
    paintInstall();
    const b = document.querySelector('[data-install]');
    if (b) b.classList.add('hide');
  });
  document.addEventListener('click', function (e) {
    const b = e.target.closest && e.target.closest('[data-install]');
    if (!b || !deferred) return;
    e.preventDefault();
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; paintInstall(); });
  });
  paintInstall();

  /* ---------- تنقل ناعم بين الصفحات ---------- */
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.add('app-in');

  document.addEventListener('click', function (e) {
    if (reduce || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download') || a.dataset.noTransition != null) return;
    const href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|https?:)/i.test(href)) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    e.preventDefault();
    document.body.classList.add('app-out');
    setTimeout(function () { location.href = url.toString(); }, 130);
  }, true);

  /* ---------- تحميل مسبق للصفحات المحتملة ---------- */
  const prefetched = {};
  function prefetch(href) {
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin || prefetched[u.pathname]) return;
      prefetched[u.pathname] = 1;
      const l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = u.toString();
      document.head.appendChild(l);
    } catch (err) { }
  }
  document.addEventListener('pointerdown', function (e) {
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && a.getAttribute('href') && a.getAttribute('href').indexOf('.html') > -1) prefetch(a.getAttribute('href'));
  }, { passive: true });
})();
