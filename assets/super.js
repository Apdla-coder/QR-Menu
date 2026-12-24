/* platform super admin */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = { profile: null, tenants: [], counts: {}, tablesBy: {}, tablesRows: {}, q: '', qrTenant: null, authMode: 'login' };

  const ICO = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>',
    qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3"/></svg>',
    power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/></svg>'
  };

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function openSheet(node) {
    $('sheetIn').innerHTML = '';
    $('sheetIn').appendChild(node);
    $('mask').classList.add('on');
    $('sheet').classList.add('on');
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    $('mask').classList.remove('on');
    $('sheet').classList.remove('on');
    document.body.style.overflow = '';
  }
  $('mask').addEventListener('click', closeSheet);
  function sheetHead(title) {
    const w = el('div');
    w.style.position = 'relative';
    w.style.marginBottom = '8px';
    w.appendChild(el('h2', '', title));
    const c = el('button', 'close');
    c.innerHTML = ICO.close;
    c.onclick = closeSheet;
    w.appendChild(c);
    return w;
  }
  function toLoginId(v) {
    v = String(v || '').trim();
    if (v.indexOf('@') > -1) return v;
    let d = v.replace(/[^0-9]/g, '');
    if (d.slice(0, 2) === '00') d = d.slice(2);
    if (d.slice(0, 1) === '0') d = '20' + d.slice(1);
    if (d.length === 10 && d.slice(0, 1) === '1') d = '20' + d;
    return d + '@tably.app';
  }

  function humanErr(e) {
    const m = (e && e.message) || '';
    if (/not allowed/i.test(m)) return 'حسابك مش مسجّل سوبر أدمن في قاعدة البيانات، فمش مسموح لك تعمل الحاجة دي. شغّل سطر إصلاح حساب السوبر، أو ادخل بحساب السوبر الصح.';
    if (/email already exists/i.test(m)) return 'الإيميل ده متسجل بالفعل. سيبه من غير باسورد واضغط حفظ تاني وهو هيتربط بالكافيه.';
    if (/no account with this login|no account with this email/i.test(m)) return 'مفيش حساب بالرقم ده. خليه يعمل حساب من صفحة الدخول الأول، وبعدها اربطه من هنا.';
    if (/account already exists|email already exists/i.test(m)) return 'فيه حساب بالرقم ده بالفعل. سيبه من غير باسورد واضغط حفظ تاني وهو هيتربط بالكافيه.';
    if (/phone invalid/i.test(m)) return 'رقم الموبايل مش صح. اكتبه بالشكل 01012345678.';
    if (/password too short/i.test(m)) return 'الباسورد قصير، خليه ٦ حروف على الأقل.';
    return m || 'حصلت مشكلة. جرّب تاني.';
  }

  function arDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime()) || d.getFullYear() > 2500) return '';
    return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function subInfo(t) {
    if (t.is_demo) return { k: 'demo', text: 'ديمو' };
    if (t.status !== 'active') return { k: 'bad', text: 'موقوف' };
    if (t.sub_status === 'active') return { k: 'ok', text: 'مشترك' };
    if (t.sub_status === 'trial') {
      const left = t.trial_ends_at ? Math.max(0, Math.ceil((new Date(t.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
      if (left > 0) return { k: 'trial', text: 'تجربة · ' + left + ' يوم' };
      return t.menu_live === false
        ? { k: 'bad', text: 'انتهت · المنيو واقف' }
        : { k: 'warn', text: 'انتهت · المنيو شغّال' };
    }
    return t.menu_live === false
      ? { k: 'bad', text: 'متوقف · المنيو واقف' }
      : { k: 'warn', text: 'متوقف · المنيو شغّال' };
  }

  function subPill(t) {
    const i = subInfo(t);
    return el('span', 'pill ' + i.k, i.text);
  }

  function authMsg(text, kind) {
    $('authMsg').innerHTML = '';
    if (text) $('authMsg').appendChild(el('div', 'msg ' + (kind || 'err'), text));
  }

  /* ---------- auth ---------- */


  $('doLogin').onclick = async function () {
    const email = $('email').value.trim(), pass = $('password').value;
    if (!email || !pass) { authMsg('اكتب الإيميل والباسورد.'); return; }
    $('doLogin').disabled = true; authMsg('');
    try {
      await API.login(toLoginId(email), pass);
      location.reload();
    } catch (e) { authMsg(e.message || 'حصلت مشكلة.'); $('doLogin').disabled = false; }
  };

  /* ---------- boot ---------- */
  async function boot() {
    if (!API.session()) { $('auth').classList.remove('hide'); return; }
    try { S.profile = await API.profile(); } catch (e) { S.profile = null; }
    if (!S.profile) { $('auth').classList.remove('hide'); return; }
    if (S.profile.role !== 'super') {
      $('auth').classList.remove('hide');
      authMsg('الملف ده للسوبر أدمن بس. لو انت صاحب كافيه، ادخل من admin.html.');
      return;
    }
    $('auth').classList.add('hide');
    $('app').classList.remove('hide');
    $('who').textContent = (S.profile.email || '') + ' · ' + ((window.CFG && CFG.build) || '');
    try {
      const real = await API.rpc('is_super');
      if (real === false || real === null) {
        const box = el('div', 'warnbox');
        box.textContent = 'تنبيه: حسابك (' + (S.profile.email || '') + ') مسجّل هنا بدور «' +
          (S.profile.role || 'مش معروف') + '»، لكن قاعدة البيانات شايفاك مش سوبر أدمن. ' +
          'الأزرار اللي تحت مش هتشتغل لحد ما الحساب يتحوّل لسوبر أدمن.';
        const host = $('mainView');
        host.insertBefore(box, host.firstChild);
      }
    } catch (e) { }
    $('logout').onclick = function () { API.signOut(); };
    $('addBtn').onclick = function () { tenantForm(null); };
    $('q').oninput = function (e) { S.q = e.target.value; renderList(); };
    $('qrBack').onclick = function () {
      $('qrView').classList.add('hide'); $('mainView').classList.remove('hide');
      $('qrTools').style.display = '';
    };
    $('printBtn').onclick = function () { window.print(); };
    $('printAllBtn').onclick = function () { printAll(); };
    $('nTables').onchange = async function () {
      const t = S.qrTenant;
      if (!t) return;
      const n = Math.max(1, Math.min(60, Number($('nTables').value) || 1));
      const msg = $('nTablesMsg');
      if (msg) msg.textContent = 'بيظبط الترابيزات...';
      try {
        await syncTablesFor(t.id, n);
        if (msg) msg.textContent = 'اتظبطت: ' + n + ' ترابيزة';
        renderQR();
      } catch (e) {
        if (msg) msg.textContent = 'مش قادر أظبط العدد: ' + ((e && e.message) || '');
      }
    };
    await load();
  }

  async function load() {
    let rows = null;
    try { rows = await API.rpc('admin_tenant_list'); } catch (e) { rows = null; }
    S.counts = {};
    S.tablesBy = {};
    S.tablesRows = {};
    let allTables = [];
    try {
      allTables = await API.select('tables', { select: 'id,tenant_id,code,label', order: 'code.asc' }) || [];
    } catch (e) { allTables = []; }
    allTables.forEach(function (x) {
      (S.tablesRows[x.tenant_id] = S.tablesRows[x.tenant_id] || []).push(x);
    });
    if (Array.isArray(rows)) {
      rows.forEach(function (x) {
        S.counts[x.id] = Number(x.items) || 0;
        S.tablesBy[x.id] = (S.tablesRows[x.id] || []).length || Number(x.tables) || 0;
      });
      S.tenants = rows;
    } else {
      const [t, items] = await Promise.all([
        API.select('tenants', { select: '*', order: 'created_at.asc' }),
        API.select('items', { select: 'id,tenant_id' })
      ]);
      (items || []).forEach(function (i) { S.counts[i.tenant_id] = (S.counts[i.tenant_id] || 0) + 1; });
      S.tenants = (t || []).map(function (x) {
        x.items = S.counts[x.id] || 0;
        x.tables = (S.tablesRows[x.id] || []).length;
        return x;
      });
    }
    renderStats(); renderList();
  }

  function renderStats() {
    const st = $('stats');
    st.innerHTML = '';
    st.classList.add('four');
    const real = S.tenants.filter(function (x) { return !x.is_demo; });
    const trial = real.filter(function (x) { return x.sub_status === 'trial' && x.status === 'active'; }).length;
    const paid = real.filter(function (x) { return x.sub_status === 'active' && x.status === 'active'; }).length;
    const stopped = real.filter(function (x) { return x.status !== 'active' || x.menu_live === false; }).length;
    [['' + real.length, 'كافيه'], ['' + trial, 'تجربة'], ['' + paid, 'مشترك'], ['' + stopped, 'واقف']].forEach(function (p) {
      const c = el('div', 'stat');
      c.appendChild(el('b', '', p[0]));
      c.appendChild(el('span', '', p[1]));
      st.appendChild(c);
    });
  }

  function renderList() {
    const list = $('list');
    list.innerHTML = '';
    const q = S.q.trim();
    const rows = S.tenants.filter(function (t) { return !q || (t.name + ' ' + t.slug).indexOf(q) > -1; });
    if (!rows.length) {
      const p = el('p', '', 'مفيش كافيهات. اضغط + تضيف أول كافيه.');
      p.style.cssText = 'color:var(--muted);text-align:center;padding:24px 0';
      list.appendChild(p);
    }
    rows.forEach(function (t) {
      const row = el('div', 'trow');
      row.appendChild(el('div', 'dot' + (t.status === 'active' ? '' : ' off')));
      const info = el('div', 'info');
      const b = el('b', '', t.name);
      b.onclick = function () { window.open('menu.html?c=' + t.slug, '_blank'); };
      info.appendChild(b);
      const meta = el('div', 'tline');
      meta.appendChild(el('span', '', (S.counts[t.id] || 0) + ' صنف'));
      meta.appendChild(subPill(t));
      info.appendChild(meta);
      row.appendChild(info);

      const acts = el('div', 'acts');
      const qb = el('button', 'mini'); qb.innerHTML = ICO.qr; qb.title = 'كيو ار';
      qb.onclick = function () { showQR(t); };
      const eb = el('button', 'mini'); eb.innerHTML = ICO.pencil; eb.title = 'تعديل';
      eb.onclick = function () { tenantForm(t); };
      const pb = el('button', 'mini'); pb.innerHTML = ICO.power;
      pb.title = t.status === 'active' ? 'إيقاف' : 'تشغيل';
      pb.onclick = async function () {
        const next = t.status === 'active' ? 'suspended' : 'active';
        if (!confirm((next === 'suspended' ? 'توقف منيو ' : 'تشغّل منيو ') + t.name + '؟')) return;
        try { await API.rpc('admin_set_status', { p_tenant: t.id, p_status: next }); t.status = next; renderStats(); renderList(); }
        catch (e) { alert(humanErr(e)); }
      };
      const db = el('button', 'mini danger'); db.innerHTML = ICO.trash;
      db.onclick = async function () {
        if (!confirm('حذف ' + t.name + ' بكل أصنافه؟ مفيش رجوع.')) return;
        try { await API.rpc('admin_delete_tenant', { p_tenant: t.id }); await load(); }
        catch (e) { alert(humanErr(e)); }
      };
      acts.appendChild(qb); acts.appendChild(eb); acts.appendChild(pb); acts.appendChild(db);
      row.appendChild(acts);
      list.appendChild(row);
    });
  }

  /* ---------- café form ---------- */
  async function syncTablesFor(tid, n) {
    n = Math.max(1, Math.min(60, n));
    const rows = await API.select('tables', { select: 'id,code', tenant_id: 'eq.' + tid });
    const have = (rows || []).slice().sort(function (x, y) {
      const nx = Number((x.code || '').replace(/\D/g, '')) || 0;
      const ny = Number((y.code || '').replace(/\D/g, '')) || 0;
      return nx - ny;
    });
    for (let i = have.length - 1; i >= n; i--) await API.remove('tables', { id: 'eq.' + have[i].id });
    const used = {};
    have.forEach(function (x) { used[x.code] = 1; });
    for (let i = have.length; i < n; i++) {
      let k = i + 1, code = 'T' + k;
      while (used[code]) { k++; code = 'T' + k; }
      used[code] = 1;
      await API.insert('tables', { tenant_id: tid, code: code, label: 'ترابيزة ' + k });
    }
    const fresh = await API.select('tables', { select: 'id,tenant_id,code,label', tenant_id: 'eq.' + tid, order: 'code.asc' }) || [];
    S.tablesRows[tid] = fresh;
    S.tablesBy[tid] = fresh.length;
  }

  function subSection(t) {
    const sec = el('div');
    sec.style.cssText = 'margin-top:16px;border-top:1px solid var(--sand);padding-top:12px';
    sec.appendChild(el('h2', '', 'الاشتراك')).style.cssText = 'font-size:16px;margin:0 0 6px';
    const info = subInfo(t);
    const line = el('p', '', info.text);
    line.style.cssText = 'font-size:12.5px;margin:0 0 4px;font-weight:700';
    sec.appendChild(line);
    const dates = el('p', '', 'نهاية التجربة: ' + (arDate(t.trial_ends_at) || '—') +
      ' · مدفوع لحد: ' + (arDate(t.paid_until) || '—') +
      ' · المنيو للزوار: ' + (t.menu_live === false ? 'واقف' : 'شغّال'));
    dates.style.cssText = 'color:var(--muted);font-size:12px;margin:0 0 8px;line-height:1.7';
    sec.appendChild(dates);

    const grid = el('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';
    const act = function (label, fn) {
      const b = el('button', 'btn sm', label);
      b.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800';
      b.onclick = async function () {
        b.disabled = true;
        try { await fn(); closeSheet(); await load(); }
        catch (e) { alert(humanErr(e)); b.disabled = false; }
      };
      return b;
    };
    grid.appendChild(act('فعّل شهر', function () { return API.rpc('admin_set_plan', { p_tenant: t.id, p_months: 1 }); }));
    grid.appendChild(act('فعّل ٣ شهور', function () { return API.rpc('admin_set_plan', { p_tenant: t.id, p_months: 3 }); }));
    grid.appendChild(act('فعّل سنة', function () { return API.rpc('admin_set_plan', { p_tenant: t.id, p_months: 12 }); }));
    grid.appendChild(act('تجربة +٧ أيام', function () { return API.rpc('admin_extend_trial', { p_tenant: t.id, p_days: 7 }); }));
    grid.appendChild(act('تجربة +٣٠ يوم', function () { return API.rpc('admin_extend_trial', { p_tenant: t.id, p_days: 30 }); }));
    grid.appendChild(act('وقّف الاشتراك', function () { return API.rpc('admin_set_sub_status', { p_tenant: t.id, p_status: 'canceled' }); }));
    sec.appendChild(grid);
    return sec;
  }

  function tenantForm(t) {
    const isNew = !t;
    const d = Object.assign({
      name: '', slug: '', phone: '', whatsapp: '', address: '', theme: 'caramel',
      logo_url: null, order_mode: 'inapp', tables: 6
    }, t || {});
    const w = el('div');
    w.appendChild(sheetHead(isNew ? 'كافيه جديد' : 'تعديل ' + d.name));

    const f1 = el('div', 'field'); f1.appendChild(el('label', '', 'اسم الكافيه'));
    const nIn = el('input'); nIn.value = d.name; nIn.placeholder = 'كافيه سمايل';
    nIn.oninput = function () { d.name = nIn.value; };
    f1.appendChild(nIn); w.appendChild(f1);

    const f2 = el('div', 'field');
    f2.appendChild(el('label', '', 'اسم اللينك بتاع المنيو (الرابط القصير)'));
    const sIn = el('input');
    sIn.value = d.slug; sIn.placeholder = 'smile';
    sIn.dir = 'ltr'; sIn.autocomplete = 'off'; sIn.autocapitalize = 'none'; sIn.spellcheck = false;
    f2.appendChild(sIn);
    const base = (window.CFG && CFG.menuBase) ? CFG.menuBase() : new URL('menu.html', location.href).toString();
    const prev = el('p', '');
    prev.style.cssText = 'font-size:12px;margin:6px 2px 0;color:var(--muted);direction:ltr;text-align:right;word-break:break-all';
    const warn = el('p', '');
    warn.style.cssText = 'font-size:12px;margin:6px 2px 0;font-weight:700;line-height:1.6';
    f2.appendChild(prev); f2.appendChild(warn);
    w.appendChild(f2);

    const slugState = { ok: true };
    const checkSlug = function (raw) {
      const v = d.slug;
      const taken = (S.tenants || []).some(function (x) { return x.slug === v && (!t || x.id !== t.id); });
      const badChars = /[^a-z0-9-]/.test(raw || '');
      let msg = 'الاسم متاح', color = '#1f7a4d', ok = true;
      if (taken) { msg = 'الاسم ده محجوز لكافيه تاني، اختار اسم غيره'; color = 'var(--red)'; ok = false; }
      else if (badChars) { msg = 'اللينك بيقبل حروف إنجليزي صغيرة وأرقام وشرطة (-) بس، شيلنا الباقي'; color = '#a86b00'; }
      else if (!v) { msg = 'اكتب اسم للينك، مثلاً smile'; color = 'var(--red)'; ok = false; }
      else if (v.length < 2) { msg = 'الاسم قصير أوي، خليه حرفين على الأقل'; color = 'var(--red)'; ok = false; }
      prev.textContent = base + '?c=' + (v || '...');
      warn.textContent = msg;
      warn.style.color = color;
      slugState.ok = ok;
    };
    sIn.oninput = function () {
      const raw = sIn.value;
      const clean = raw.toLowerCase().replace(/[^a-z0-9-]/g, '');
      d.slug = clean;
      if (clean !== raw) sIn.value = clean;
      checkSlug(raw);
    };
    checkSlug(d.slug || '');

    const two = el('div', 'two');
    [['phone', 'تليفون', '01000000000'], ['whatsapp', 'واتساب (بكود الدولة)', '201000000000']].forEach(function (f) {
      const box = el('div', 'field');
      box.appendChild(el('label', '', f[1]));
      const i = el('input'); i.value = d[f[0]] || ''; i.placeholder = f[2]; i.dir = 'ltr';
      i.oninput = function () { d[f[0]] = i.value; };
      box.appendChild(i); two.appendChild(box);
    });
    w.appendChild(two);

    const f4 = el('div', 'field'); f4.appendChild(el('label', '', 'العنوان'));
    const aIn = el('input'); aIn.value = d.address || ''; aIn.placeholder = 'القاهرة الجديدة';
    aIn.oninput = function () { d.address = aIn.value; };
    f4.appendChild(aIn); w.appendChild(f4);

    const f3 = el('div', 'field'); f3.appendChild(el('label', '', 'السمة'));
    const sel = el('select');
    THEME.list.forEach(function (th) {
      const o = el('option', '', th.name); o.value = th.id;
      if (th.id === d.theme) o.selected = true;
      sel.appendChild(o);
    });
    sel.onchange = function () { d.theme = sel.value; };
    f3.appendChild(sel); w.appendChild(f3);

    const f5 = el('div', 'field'); f5.appendChild(el('label', '', 'اللوجو'));
    const lbox = el('div', 'upload');
    const pickLogo = IMGPICK.mount({
      host: lbox,
      tenantId: t ? t.id : null,
      get: function () { return d.logo_url; },
      set: function (v) { d.logo_url = v; },
      emptyIcon: '',
      camIcon: ICO.pencil,
      label: 'تغيير',
      onError: function (m) { alert(m); }
    });
    f5.appendChild(lbox); f5.appendChild(pickLogo.wrap);
    w.appendChild(f5);

    const f6 = el('div', 'field'); f6.appendChild(el('label', '', 'وضع الطلب'));
    const ms = el('select');
    [['inapp', 'الطلب من المنيو'], ['whatsapp', 'واتساب'], ['off', 'تصفح بس']].forEach(function (m) {
      const o = el('option', '', m[1]); o.value = m[0];
      const cur = d.ordering_enabled === false ? 'off' : (d.order_mode || 'inapp');
      if (cur === m[0]) o.selected = true;
      ms.appendChild(o);
    });
    ms.onchange = function () { d.order_mode = ms.value; };
    f6.appendChild(ms); w.appendChild(f6);

    const f7 = el('div', 'field'); f7.appendChild(el('label', '', 'عدد الترابيزات'));
    const tb = el('input'); tb.type = 'number'; tb.min = '1'; tb.max = '60';
    tb.value = (t && S.tablesBy[t.id]) ? S.tablesBy[t.id] : d.tables;
    tb.oninput = function () { d.tables = tb.value; };
    f7.appendChild(tb);
    const th2 = el('p', '', 'الكيو ار بيتولد لكل ترابيزة بالرقم ده.');
    th2.style.cssText = 'color:var(--muted);font-size:12px;margin:6px 2px 0';
    f7.appendChild(th2);
    w.appendChild(f7);

    if (!isNew) {
      const adminLink = el('button', 'btn sm', 'افتح أصناف وأقسام الكافيه ده');
      adminLink.style.cssText = 'width:100%;margin:4px 0 6px;background:var(--sand);color:var(--primary);font-weight:800';
      adminLink.onclick = function () { window.open('admin.html?t=' + t.id, '_blank'); };
      w.appendChild(adminLink);
    }

    if (!isNew) w.appendChild(subSection(t));

    const ownerSec = el('div');
    ownerSec.style.cssText = 'margin-top:16px;border-top:1px solid var(--sand);padding-top:12px';
    ownerSec.appendChild(el('h2', '', 'حساب صاحب الكافيه')).style.cssText = 'font-size:16px;margin:0 0 4px';
    if (!isNew) {
      const cur = el('p', '', 'بيتحقق من المالك...');
      cur.style.cssText = 'color:var(--muted);font-size:12.5px;margin:0 0 8px';
      ownerSec.appendChild(cur);
      API.select('profiles', { select: 'email,role', tenant_id: 'eq.' + t.id })
        .then(function (pr) {
          const emails = (pr || []).map(function (x) { return x.email; });
          cur.textContent = emails.length ? 'المالك الحالي: ' + emails.join(' / ') : 'مفيش مالك مربوط بالكافيه ده.';
        })
        .catch(function () { cur.textContent = ''; });
    }
    const oh = el('p', '', 'لو الحساب جديد: اكتب رقم الموبايل والباسورد، وصاحب الكافيه يدخل بالرقم على طول. لو عنده حساب بالفعل: اكتب رقمه وسيب الباسورد فاضي. (بيتقبل إيميل كمان لو الحساب قديم بالإيميل.)');
    oh.style.cssText = 'color:var(--muted);font-size:12px;margin:0 0 8px;line-height:1.7';
    ownerSec.appendChild(oh);
    const oe = el('div', 'field'); oe.appendChild(el('label', '', 'رقم موبايل صاحب الكافيه'));
    const oi = el('input'); oi.type = 'tel'; oi.dir = 'ltr'; oi.placeholder = '01012345678'; oi.inputMode = 'tel';
    oe.appendChild(oi); ownerSec.appendChild(oe);
    const op = el('div', 'field'); op.appendChild(el('label', '', 'باسورد مؤقت (لو حساب جديد)'));
    const pi = el('input'); pi.type = 'text'; pi.dir = 'ltr'; pi.placeholder = '6 حروف على الأقل';
    op.appendChild(pi); ownerSec.appendChild(op);
    w.appendChild(ownerSec);

    const save = el('button', 'btn accent');
    save.style.cssText = 'width:100%;margin-top:12px';
    save.textContent = isNew ? 'إضافة الكافيه' : 'حفظ التعديلات';
    w.appendChild(save);

    save.onclick = async function () {
      if (!d.name.trim()) { alert('اكتب اسم الكافيه'); return; }
      if (!slugState.ok) { alert(warn.textContent || 'اللينك مش مظبوط'); sIn.focus(); return; }
      save.disabled = true;
      const ordering = d.order_mode !== 'off';
      try {
        let tid = t ? t.id : null;
        if (isNew) {
          const created = await API.rpc('admin_create_tenant', {
            p_name: d.name.trim(), p_slug: d.slug, p_phone: d.phone || null,
            p_whatsapp: d.whatsapp || null, p_theme: d.theme || 'caramel'
          });
          const row = Array.isArray(created) ? created[0] : created;
          tid = row && row.id;
          if (tid) {
            await API.update('tenants', { id: 'eq.' + tid }, {
              address: d.address || null,
              order_mode: d.order_mode === 'off' ? 'inapp' : d.order_mode,
              ordering_enabled: ordering
            });
          }
        } else {
          await API.update('tenants', { id: 'eq.' + tid }, {
            name: d.name.trim(), slug: d.slug, phone: d.phone || null,
            whatsapp: d.whatsapp || null, address: d.address || null, theme: d.theme || 'caramel',
            logo_url: d.logo_url || null,
            order_mode: d.order_mode === 'off' ? (t.order_mode || 'inapp') : d.order_mode,
            ordering_enabled: ordering
          });
        }
        if (tid && Number(d.tables)) {
          try { await syncTablesFor(tid, Number(d.tables)); }
          catch (e) { alert('الكافيه اتحفظ، بس الترابيزات مش اتظبطت: ' + ((e && e.message) || '')); }
        }
        if (tid && oi.value.trim()) {
          const em = oi.value.trim(), pw = pi.value;
          try {
            if (pw) await API.rpc('admin_create_owner', { p_tenant: tid, p_login: em, p_password: pw });
            else await API.rpc('admin_link_owner', { p_tenant: tid, p_login: em });
            pi.value = '';
          } catch (e) {
            alert('الكافيه اتحفظ، بس حساب صاحب الكافيه مش اتربط: ' + e.message + '. لو الإيميل متسجل بالفعل سيبه من غير باسورد واضغط تاني.');
          }
        }
        closeSheet(); await load();
      } catch (e) { alert(humanErr(e)); save.disabled = false; }
    };
    openSheet(w);
  }

  /* ---------- QR ---------- */
  function tenantTables(tid) {
    return (S.tablesRows[tid] || []).slice().sort(function (a, b) {
      const na = Number(String(a.code || '').replace(/\D/g, '')) || 0;
      const nb = Number(String(b.code || '').replace(/\D/g, '')) || 0;
      return na - nb || String(a.code).localeCompare(String(b.code));
    });
  }
  function tableLabel(t, i) { return (t && t.label) || ('ترابيزة ' + (i + 1)); }

  function showQR(t) {
    S.qrTenant = t;
    $('mainView').classList.add('hide');
    $('qrView').classList.remove('hide');
    $('qrTools').style.display = '';
    $('qrTitle').textContent = 'كيو ار · ' + t.name;
    $('nTables').value = Math.max(1, Math.min(40, tenantTables(t.id).length || 1));
    renderQR();
  }

  function qrCard(t, table, idx) {
    const url = QRLIB.linkFor(t.slug, table.code);
    const label = tableLabel(table, idx);
    const card = QRLIB.card(url, label, t.name);
    const dl = el('button', 'mini noprint');
    dl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>';
    dl.title = 'تنزيل الصورة';
    dl.style.cssText = 'margin:6px auto 0;display:flex;align-items:center;justify-content:center;width:100%';
    dl.onclick = function () { QRLIB.save(QRLIB.poster(url, t.name, label), 'qr-' + t.slug + '-' + table.code + '.png'); };
    card.appendChild(dl);
    return card;
  }

  function menuBase() { return QRLIB.menuBase(); }

  function renderQR() {
    const t = S.qrTenant;
    if (!t) return;
    const rows = tenantTables(t.id);
    const grid = $('qrGrid');
    grid.innerHTML = '';
    $('printHead').textContent = t.name + ' · منيو الكيو ار';
    if (!rows.length) {
      const p = el('p', '', 'مفيش ترابيزات للكافيه ده لسه. حدّد العدد فوق واضغط على الشاشة تاني، أو ضيفهم من تاب «الترابيزات» في لوحة صاحب الكافيه.');
      p.style.cssText = 'grid-column:1/-1;color:var(--muted);font-size:13px;text-align:center;padding:20px 0;line-height:1.9';
      grid.appendChild(p);
      return;
    }
    rows.forEach(function (x, i) { grid.appendChild(qrCard(t, x, i)); });
  }

  /* one print job for every café and every table */
  function printAll() {
    if (!S.tenants.length) { alert('مفيش كافيهات لسه.'); return; }
    S.qrTenant = null;
    $('mainView').classList.add('hide');
    $('qrView').classList.remove('hide');
    $('qrTools').style.display = 'none';
    $('qrTitle').textContent = 'كل الكيو ار';
    $('printHead').textContent = 'كيو ار المنيو · Taply';
    const grid = $('qrGrid');
    grid.innerHTML = '';
    S.tenants.forEach(function (t) {
      const rows = tenantTables(t.id);
      const g = el('div', 'qrgroup');
      g.appendChild(el('b', '', t.name));
      g.appendChild(el('span', '', rows.length + ' ترابيزة'));
      grid.appendChild(g);
      if (!rows.length) {
        const p = el('p', '', 'مفيش ترابيزات');
        p.style.cssText = 'grid-column:1/-1;color:var(--muted);font-size:12px';
        grid.appendChild(p);
      }
      rows.forEach(function (x, i) { grid.appendChild(qrCard(t, x, i)); });
    });
    setTimeout(function () { window.print(); }, 300);
  }

  boot();
})();
