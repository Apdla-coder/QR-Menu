/* ===== Tably 3D scene backgrounds (runtime) ==========================
   <body data-bg3d="a|b|c"> paints a fixed, non-interactive scene behind
   the menu. Everything is pre-rendered transparent WebP moved with CSS
   transforms: no WebGL, no libraries, ~4KB gzip of JS.
   Content always wins: props only ever sit in empty page space, never
   behind text or item photos.
   ?bg=0 turns it off (the switch the per-tenant toggle writes).
   ==================================================================== */
(function () {
  'use strict';
  var body = document.body;
  var concept = body.getAttribute('data-bg3d');
  if (!concept) return;

  var q = new URLSearchParams(location.search);
  if (q.get('bg') === '0') { body.classList.remove('bg3d-on'); return; }

  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var A = 'assets/bg3d/';
  body.classList.add('bg3d-on');

  var root = document.createElement('div');
  root.className = 'bg3d';
  root.setAttribute('data-c', concept);
  root.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(root, document.body.firstChild);

  function cssv(k, fb) { return (getComputedStyle(document.documentElement).getPropertyValue(k) || '').trim() || fb; }
  function mix(a, b, t) { return (window.THEME && window.THEME.mix) ? window.THEME.mix(a, b, t) : a; }

  /* ---------- backdrop ---------- */
  function grad(p, acc, sand, bg) {
    return 'radial-gradient(130% 56% at 78% -6%,' + mix(acc, bg, .66) + ' 0%,rgba(0,0,0,0) 62%),' +
      'radial-gradient(100% 48% at 2% 20%,' + mix(p, bg, .86) + ' 0%,rgba(0,0,0,0) 66%),' +
      'radial-gradient(150% 64% at 50% 104%,' + mix(sand, bg, .45) + ' 0%,rgba(0,0,0,0) 72%),' +
      'linear-gradient(180deg,' + bg + ',' + bg + ')';
  }
  function paint() {
    var p = cssv('--primary', '#5B3A24'), acc = cssv('--accent', '#E9A73C');
    var sand = cssv('--sand', '#F0E2CE'), bg = cssv('--bg', '#FDF7ED');
    root.style.setProperty('--bggrad', grad(p, acc, sand, bg));
  }
  paint();

  /* ---------- layers ---------- */
  function layer(k, cls) {
    var d = document.createElement('div');
    d.className = 'pl' + (cls ? ' ' + cls : '');
    d.style.setProperty('--k', k);
    return d;
  }
  function prop(host, name, o) {
    var d = document.createElement('div');
    d.className = 'o' + (o.sh ? ' sh' : '');
    d.style.left = o.x; d.style.top = o.y; d.style.width = o.w + 'px';
    d.style.setProperty('--o', o.o != null ? o.o : .95);
    d.style.setProperty('--b', (o.b || 0) + 'px');
    d.style.setProperty('--dur', (o.dur || 26) + 's');
    d.style.setProperty('--del', (o.del || 0) + 's');
    if (o.anim) d.style.animationName = o.anim;
    if (o.rot) d.style.rotate = o.rot + 'deg';
    var img = document.createElement('img');
    img.src = A + name + (o.sm ? '-sm' : '') + '.webp';
    img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
    d.appendChild(img);
    host.appendChild(d);
    return d;
  }
  function bloom(host, o) {
    var d = document.createElement('div');
    d.className = 'blob';
    d.style.left = o.x; d.style.top = o.y; d.style.width = o.w + 'px';
    d.style.setProperty('--o', o.o); d.style.setProperty('--b', o.b + 'px');
    d.style.setProperty('--dur', o.dur + 's');
    d.style.setProperty('--bc', o.c);
    d.style.setProperty('--bm', 'url(' + new URL(A + 'blob.webp', location.href).href + ')');
    host.appendChild(d);
  }

  var amb = layer(.06, 'amb');
  root.appendChild(amb);

  if (concept === 'b') {
    var bg0 = cssv('--bg', '#FDF7ED');
    bloom(amb, { x: '-34%', y: '-12%', w: 430, o: .26, b: 34, dur: 40, c: mix(cssv('--accent', '#E9A73C'), bg0, .78) });
    bloom(amb, { x: '44%', y: '38%', w: 470, o: .26, b: 38, dur: 46, c: mix(cssv('--primary', '#5B3A24'), bg0, .90) });
    bloom(amb, { x: '-26%', y: '74%', w: 380, o: .22, b: 42, dur: 52, c: mix(cssv('--accent', '#E9A73C'), bg0, .84) });
    var sweep = document.createElement('div'); sweep.className = 'sweep';
    var vig = document.createElement('div'); vig.className = 'vig';
    root.appendChild(sweep); root.appendChild(vig);
  }

  /* ---------- soft depth shapes (a, c) ---------- */
  function shapes(host, set) {
    set.forEach(function (s, i) {
      prop(host, s[0], { x: s[1], y: s[2], w: s[3], o: s[4], b: s[5], dur: 38 + i * 6, del: i * 3, anim: i % 2 ? 'bgDriftB' : 'bgDriftC' });
    });
  }
  var SHAPES = {
    a: [['mug', '52%', '-6%', 300, .55, 7], ['croissant', '-34%', '10%', 330, .48, 8],
        ['beans', '58%', '42%', 270, .44, 8], ['glass', '-36%', '64%', 300, .40, 8],
        ['cupcake', '54%', '84%', 260, .38, 8]],
    drinks: [['mug', '52%', '-6%', 300, .55, 7], ['glass', '-34%', '16%', 300, .48, 8],
             ['beans', '58%', '50%', 270, .44, 8], ['cupcake', '-36%', '78%', 280, .38, 8]],
    food: [['croissant', '-34%', '-4%', 330, .55, 7], ['cupcake', '54%', '18%', 280, .48, 8],
           ['donut', '-34%', '52%', 290, .44, 8], ['beans', '58%', '82%', 260, .38, 8]],
    shop: [['bag', '-34%', '-2%', 310, .55, 7], ['coffeebag', '54%', '22%', 270, .48, 8],
           ['donut', '-34%', '58%', 290, .44, 8], ['croissant', '58%', '84%', 270, .38, 8]]
  };

  /* ---------- concept c: scene + tint per group ---------- */
  var curScene = null, curTint = null, show = function () {};
  if (concept === 'c') {
    var layers = {};
    function sceneFor(g) {
      if (layers[g]) return layers[g];
      var d = layer(.06, 'scene'); d.setAttribute('data-g', g);
      shapes(d, SHAPES[g] || SHAPES.drinks);
      root.appendChild(d); layers[g] = d;
      return d;
    }
    show = function (g) {
      if (g === curScene) return;
      var d = sceneFor(g);
      if (curScene && layers[curScene]) layers[curScene].classList.remove('on');
      d.classList.add('on'); curScene = g;
      if (g !== curTint) {
        curTint = g;
        var p = cssv('--primary', '#5B3A24'), acc = cssv('--accent', '#E9A73C');
        var sand = cssv('--sand', '#F0E2CE'), bg = cssv('--bg', '#FDF7ED');
        if (g === 'food') { acc = mix(acc, bg, .1); sand = mix(sand, acc, .25); }
        if (g === 'shop') { p = mix(p, sand, .4); sand = mix(sand, bg, .2); }
        root.style.setProperty('--bggrad', grad(p, acc, sand, bg));
      }
    };
    window.__bg3dShow = show;
    show('drinks');
  } else if (concept === 'a' || concept === 'd') {
    shapes(amb, SHAPES.a);
  }

  function groupOf(name) {
    var n = (name || '').replace(/[إأآا]/g, 'ا');
    if (/مشتر|منتج|معب|حبوب|هدايا|اكسسوار|متجر|باكدج|تجزئ|بن /.test(n)) return 'shop';
    if (/قهو|مشروب|بارد|ساخن|شاي|عصير|سموذي|كوكتيل|مياه|ايس|فراب/.test(n)) return 'drinks';
    if (/فطار|ساندو|اكل|طعام|برجر|بيتزا|حلو|مخبوز|كرواسون|وجب|مكرون|سلط|شورب|مقبل|بيض|توست/.test(n)) return 'food';
    return 'drinks';
  }

  /* ---------- concept c: follow the section in view ---------- */
  if (concept === 'c') {
    var io = new IntersectionObserver(function (rows) {
      var best = null;
      rows.forEach(function (r) {
        if (r.isIntersecting && (!best || r.intersectionRatio > best.intersectionRatio)) best = r;
      });
      if (!best) return;
      var g = groupOf((best.target.querySelector('h2') || {}).textContent || '');
      if (g === curScene) return;
      show(g);
    }, { rootMargin: '-28% 0px -48% 0px', threshold: [0, .2, .5] });
    function bindIO() {
      io.disconnect();
      [].slice.call(document.querySelectorAll('#grid section.mcat')).forEach(function (s) { io.observe(s); });
    }
    bindIO();
    var gridC = document.getElementById('grid');
    if (gridC) new MutationObserver(function () { bindIO(); }).observe(gridC, { childList: true });
  }

  /* ---------- parallax (one custom property, no layout reads) ---------- */
  if (!reduce) {
    var sy2 = 0, raf = 0;
    function tick() { raf = 0; root.style.setProperty('--sy', sy2); }
    window.addEventListener('scroll', function () {
      sy2 = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    tick();
  }

  /* ---------- option d: a short hero shelf with crisp 3D objects ---------- */
  if (concept === 'd') {
    var hero = document.createElement('div');
    hero.className = 'hero3d';
    hero.setAttribute('aria-hidden', 'true');
    var bar = document.querySelector('.msticky');
    var hdr = document.querySelector('.mhdr');
    if (bar && hdr && hdr.parentNode) hdr.parentNode.insertBefore(hero, bar);
    else {
      var oldHdr = document.querySelector('.hdr') || document.querySelector('header');
      if (oldHdr && oldHdr.parentNode) { hero.className = 'hero3d hero-gap'; oldHdr.parentNode.insertBefore(hero, oldHdr); }
      else document.body.insertBefore(hero, document.body.firstChild);
    }
    var objs = [
      ['muffin', 3.6, 84, 'heroA', 0],
      ['icelatte', 38.7, 84, 'heroB', 1.2],
      ['mugdark', 73.3, 84, 'heroC', 2.1]
    ];
    objs.forEach(function (o) {
      var d = document.createElement('div');
      d.className = 'ho';
      d.style.left = o[1] + '%';
      d.style.width = o[2] + 'px';
      d.style.animationName = o[3];
      d.style.animationDelay = o[4] + 's';
      var img = document.createElement('img');
      img.src = A + o[0] + '.webp';
      img.alt = ''; img.decoding = 'async'; img.width = 460; img.height = 460;
      d.appendChild(img);
      hero.appendChild(d);
    });
    var sh = document.createElement('div'); sh.className = 'heroShadow';
    hero.appendChild(sh);
  }

  /* ---------- measure after the menu renders ---------- */
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(paint, 220); }, { passive: true });
  document.addEventListener('themeapplied', paint);
})();
