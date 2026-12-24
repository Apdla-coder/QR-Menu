/* QR لكل ترابيزة: لينك المنيو، رسم الكيو ار، تنزيله كصورة، وطباعة ورقة فيها كل الترابيزات.
   بيعتمد على assets/qrcode.js (Kazuhiko Arase, MIT) اللي بيحط window.qrcode */
(function () {
  function menuBase() {
    if (window.CFG && CFG.menuBase) return CFG.menuBase();
    var u = new URL('menu.html', location.href);
    u.hash = '';
    u.search = '';
    return u.toString();
  }

  function linkFor(slug, code) {
    if (window.CFG && CFG.menuUrl) return CFG.menuUrl(slug || '', code || '');
    var u = menuBase() + '?c=' + encodeURIComponent(slug || '');
    if (code) u += '&t=' + encodeURIComponent(code);
    return u;
  }

  /* رسم الموديولات على كانفس — أوضح من تكبير صورة صغيرة */
  function paint(ctx, qr, x, y, cell) {
    var n = qr.getModuleCount();
    ctx.fillStyle = '#000';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
      }
    }
    return n * cell;
  }

  function make(text) {
    var q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q;
  }

  /* صورة PNG فيها الكيو ار + اسم الكافيه + اسم الترابيزة */
  function poster(text, title, sub) {
    var q = make(text);
    var cell = 12, pad = 56, head = 118, foot = 104;
    var side = q.getModuleCount() * cell;
    var W = side + pad * 2;
    var H = W + head + foot;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    paint(ctx, q, pad, head, cell);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2B1A2E';
    ctx.font = '700 40px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
    if (title) ctx.fillText(title, W / 2, 74);
    ctx.fillStyle = '#6B5B6E';
    ctx.font = '600 34px system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif';
    if (sub) ctx.fillText(sub, W / 2, H - 44);
    return cv.toDataURL('image/png');
  }

  function save(dataUrl, filename) {
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename || 'qr.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 300);
  }

  /* كارت كيو ار جوه الصفحة (شكل الطباعة) — الاسم ورقم الترابيزة مطبوعين جوه الصورة نفسها */
  function card(text, label, sub) {
    var wrap = document.createElement('div');
    wrap.className = 'qrcard';
    var img = document.createElement('img');
    img.alt = (sub ? sub + ' - ' : '') + (label || 'QR');
    img.loading = 'lazy';
    img.src = poster(text, sub || '', label || '');
    wrap.appendChild(img);
    return wrap;
  }

  window.QRLIB = {
    menuBase: menuBase,
    linkFor: linkFor,
    dataUrl: function (text, cell, margin) {
      return make(text).createDataURL(cell || 8, margin == null ? 2 : margin);
    },
    poster: poster,
    save: save,
    card: card
  };
})();
