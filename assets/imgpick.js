/* image picker: file picker + drag & drop + clipboard paste + a direct image link */
(function () {
  var seq = 0;
  window.__imgpickActive = 0;

  function validUrl(u) {
    u = String(u || '').trim();
    return /^https?:\/\/[^\s]+$/i.test(u);
  }

  function mount(o) {
    var host = o.host;
    var id = ++seq;
    window.__imgpickActive = id;

    var file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.style.display = 'none';

    function paint() {
      var v = o.get ? o.get() : null;
      host.innerHTML = '';
      if (v) {
        var im = document.createElement('img');
        im.src = v;
        im.alt = '';
        host.appendChild(im);
      } else if (o.emptyIcon) {
        host.innerHTML = o.emptyIcon;
      } else {
        host.innerHTML = '<span style="color:var(--muted);font-size:13px">مفيش صورة</span>';
      }
      var cam = document.createElement('div');
      cam.className = 'cam';
      cam.innerHTML = (o.camIcon || '') + '<span>' + (o.label || 'الصورة') + '</span>';
      host.appendChild(cam);
    }

    function fail(msg) { if (o.onError) o.onError(msg); }

    function apply(url) {
      o.set(url);
      paint();
      if (o.onPick) o.onPick(url);
    }

    function upload(f) {
      if (!f) return;
      if (String(f.type || '').indexOf('image/') !== 0) { fail('الملف ده مش صورة.'); return; }
      if (!o.tenantId) { fail('ارفع الصورة بعد ما تحفظ الكافيه.'); return; }
      host.classList.add('busy');
      API.upload(f, o.tenantId).then(function (url) {
        host.classList.remove('busy');
        apply(url);
      }).catch(function (e) {
        host.classList.remove('busy');
        fail((e && e.message) || 'فشل رفع الصورة.');
      });
    }

    host.onclick = function () { file.click(); };
    file.onchange = function () { if (file.files && file.files[0]) upload(file.files[0]); file.value = ''; };
    host.appendChild(file);

    host.addEventListener('dragover', function (e) { e.preventDefault(); host.classList.add('drag'); });
    host.addEventListener('dragleave', function () { host.classList.remove('drag'); });
    host.addEventListener('drop', function (e) {
      e.preventDefault();
      host.classList.remove('drag');
      var dt = e.dataTransfer;
      if (!dt) return;
      var f = dt.files && dt.files[0];
      if (f) { upload(f); return; }
      var txt = dt.getData ? (dt.getData('text/uri-list') || dt.getData('text/plain')) : '';
      if (validUrl(txt)) { apply(String(txt).trim()); return; }
      fail('اللي سحبته مش صورة ولا لينك صورة.');
    });

    function onPaste(e) {
      if (window.__imgpickActive !== id) return;
      if (!host.isConnected) return;
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (f) { e.preventDefault(); upload(f); return; }
        }
      }
      var txt = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
      if (validUrl(txt)) { e.preventDefault(); apply(String(txt).trim()); }
    }
    document.addEventListener('paste', onPaste);

    var wrap = document.createElement('div');
    var row = document.createElement('div');
    row.className = 'imgurl';
    var inp = document.createElement('input');
    inp.type = 'text';
    inp.dir = 'ltr';
    inp.placeholder = 'أو الصق لينك صورة https://…';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn accent sm';
    btn.textContent = 'استخدم';
    var useUrl = function () {
      var v = String(inp.value || '').trim();
      if (!v) { fail('الصق لينك الصورة الأول.'); inp.focus(); return; }
      if (!validUrl(v)) { fail('اللينك لازم يبدأ بـ http أو https ويكون رابط صورة مباشر.'); inp.focus(); return; }
      apply(v);
      inp.value = '';
    };
    btn.onclick = useUrl;
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); useUrl(); }
    });
    row.appendChild(inp);
    row.appendChild(btn);
    var hint = document.createElement('p');
    hint.className = 'imghint';
    hint.textContent = 'أو اسحب الصورة على المربع فوق، أو اعمل Ctrl+V بعد ما تنسخها.';
    wrap.appendChild(row);
    wrap.appendChild(hint);

    paint();

    return { wrap: wrap, paint: paint, setUrl: apply, input: inp };
  }

  window.IMGPICK = { mount: mount, validUrl: validUrl };
})();
