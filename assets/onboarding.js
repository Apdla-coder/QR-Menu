/* self signup: a cafe opens its own account, then adds its first items */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = { profile: null, tenant: null, cats: [], items: [], slugTouched: false };

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function msg(box, text, kind) {
    const host = $(box);
    host.innerHTML = '';
    if (text) host.appendChild(el('div', 'msg ' + (kind || 'err'), text));
  }
  function money(v) { return (Math.round(Number(v) * 100) / 100) + ' ج.م'; }

  function humanErr(e) {
    const m = (e && e.message) || '';
    if (/slug taken/i.test(m)) return 'اللينك ده محجوز لكافيه تاني. غيّره وحاول تاني.';
    if (/already has a cafe/i.test(m)) return 'عندك كافيه مفتوح بالفعل.';
    if (/name required/i.test(m)) return 'اكتب اسم الكافيه.';
    if (/slug invalid/i.test(m)) return 'لينك المنيو لازم حرفين على الأقل، حروف إنجليزي وأرقام وشرطة.';
    if (/not signed in|no profile/i.test(m)) return 'الجلسة انتهت. سجّل دخول تاني.';
    if (/plan item limit reached/i.test(m)) return 'وصلت لحد الأصناف في خطتك.';
    if (/Could not find the function|PGRST202/i.test(m)) return 'التسجيل الذاتي لسه مش متفعّل على السيرفر. لازم ملف db/02_selfsignup.sql يتشغّل الأول.';
    return m || 'حصلت مشكلة. جرّب تاني.';
  }

  function slugFrom(name) {
    const latin = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (latin.length >= 2) return latin.slice(0, 24);
    return 'cafe' + Math.floor(100 + Math.random() * 900);
  }

  function paintSlug() {
    const v = $('cslug').value.trim();
    let base = '';
    try { base = (window.CFG && CFG.menuBase) ? CFG.menuBase() : new URL('menu.html', location.href).toString(); } catch (e) { base = 'menu.html'; }
    $('slugHint').textContent = base + '?c=' + (v || '...');
  }

  function step(n) {
    $('step1').classList.toggle('hide', n !== 1);
    $('step2').classList.toggle('hide', n !== 2);
    $('st1').classList.toggle('on', n >= 1);
    $('st2').classList.toggle('on', n >= 2);
    window.scrollTo(0, 0);
  }

  async function boot() {
    if (!API.session()) { location.replace('login.html'); return; }
    try { S.profile = await API.profile(); } catch (e) { S.profile = null; }
    if (!S.profile) { location.replace('login.html'); return; }
    if (S.profile.role === 'super') { location.replace('super.html'); return; }
    if (S.profile.tenant_id) { location.replace('admin.html'); return; }

    THEME.list.forEach(function (t) {
      const o = el('option', '', t.name);
      o.value = t.id;
      if (t.id === 'caramel') o.selected = true;
      $('ctheme').appendChild(o);
    });
    THEME.apply('caramel', '');
    const bd = document.getElementById('build');
    if (bd) bd.textContent = 'إصدار: ' + ((window.CFG && CFG.build) || '—');

    const guess = slugFrom(S.profile.name || '');
    $('cslug').value = guess;
    paintSlug();

    $('cname').oninput = function () {
      if (S.slugTouched) return;
      $('cslug').value = slugFrom($('cname').value);
      paintSlug();
    };
    $('cslug').oninput = function () {
      S.slugTouched = true;
      const clean = $('cslug').value.toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (clean !== $('cslug').value) $('cslug').value = clean;
      paintSlug();
    };
    $('ctheme').onchange = function () { THEME.apply($('ctheme').value, ''); };
    $('out').onclick = function () { API.signOut(); };
    $('create').onclick = create;
    $('addItem').onclick = addItem;
    $('iname').addEventListener('keydown', function (e) { if (e.key === 'Enter') addItem(); });
    $('finish').onclick = function () { location.href = 'admin.html'; };
    $('skip').onclick = function () { location.href = 'admin.html'; };
  }

  async function create() {
    const name = $('cname').value.trim();
    const slug = $('cslug').value.trim();
    const theme = $('ctheme').value;
    msg('msg1', '');
    if (name.length < 2) { msg('msg1', 'اكتب اسم الكافيه.'); $('cname').focus(); return; }
    if (slug.length < 2) { msg('msg1', 'اكتب لينك للمنيو، حرفين على الأقل.'); $('cslug').focus(); return; }

    const b = $('create');
    b.disabled = true; b.textContent = 'بيفتح...';
    try {
      const r = await API.rpc('self_signup_tenant', {
        p_name: name,
        p_slug: slug,
        p_theme: theme,
        p_phone: $('cphone').value.trim() || null,
        p_address: $('caddr').value.trim() || null
      });
      S.tenant = Array.isArray(r) ? r[0] : r;
      if (!S.tenant || !S.tenant.id) throw new Error('مش قادر أفتح الكافيه. جرّب تاني.');
      S.profile.tenant_id = S.tenant.id;
      $('obSub').textContent = S.tenant.name + ' اتفتح. تجربتك ' +
        ((window.CFG && CFG.plan && CFG.plan.trialDays) || 14) + ' يوم. أضف أول أصنافك.';
      await loadCats();
      step(2);
    } catch (e) {
      msg('msg1', humanErr(e));
      b.disabled = false; b.textContent = 'افتح الكافيه';
    }
  }

  async function loadCats() {
    const rows = await API.select('categories', {
      select: 'id,name,sort',
      tenant_id: 'eq.' + S.tenant.id,
      order: 'sort.asc'
    });
    S.cats = Array.isArray(rows) ? rows : [];
    const sel = $('icat');
    sel.innerHTML = '';
    S.cats.forEach(function (c) {
      const o = el('option', '', c.name);
      o.value = c.id;
      sel.appendChild(o);
    });
  }

  async function addItem() {
    const name = $('iname').value.trim();
    const price = Number($('iprice').value);
    msg('msg2', '');
    if (name.length < 1) { msg('msg2', 'اكتب اسم الصنف.'); $('iname').focus(); return; }
    if (!(price > 0)) { msg('msg2', 'اكتب سعر الصنف.'); $('iprice').focus(); return; }

    const b = $('addItem');
    b.disabled = true; b.textContent = 'بيضيف...';
    try {
      const same = S.items.filter(function (x) { return x.category_id === $('icat').value; });
      const r = await API.insert('items', {
        tenant_id: S.tenant.id,
        category_id: $('icat').value || null,
        name: name,
        price: price,
        available: true,
        sort: same.length
      });
      const row = Array.isArray(r) ? r[0] : r;
      if (!row || !row.id) throw new Error('السيرفر رفض الإضافة. جرّب تاني.');
      S.items.push(row);
      $('iname').value = '';
      $('iprice').value = '';
      $('iname').focus();
      renderItems();
    } catch (e) {
      msg('msg2', humanErr(e));
    }
    b.disabled = false; b.textContent = 'أضف الصنف';
  }

  function renderItems() {
    const host = $('itemList');
    host.innerHTML = '';
    if (!S.items.length) {
      const p = el('p', '', 'لسه مفيش أصناف. أول صنف بتضيفه هنا.');
      p.style.cssText = 'color:var(--muted);font-size:12.5px;text-align:center;padding:10px 0';
      host.appendChild(p);
      return;
    }
    S.items.forEach(function (it) {
      const row = el('div', 'irow');
      const info = el('div', 'info');
      info.appendChild(el('b', '', it.name));
      info.appendChild(el('span', '', money(it.price)));
      row.appendChild(info);
      const del = el('button', 'mini danger');
      del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';
      del.onclick = async function () {
        try {
          await API.remove('items', { id: 'eq.' + it.id });
          S.items = S.items.filter(function (x) { return x.id !== it.id; });
          renderItems();
        } catch (e) { msg('msg2', humanErr(e)); }
      };
      row.appendChild(del);
      host.appendChild(row);
    });
  }

  boot().catch(function (e) {
    if (window.__err) window.__err(e && (e.message || e));
  });
})();
