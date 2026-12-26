/* café owner dashboard */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = { profile: null, tenant: null, cats: [], items: [], offers: [], tables: [], orders: [], view: 'items', q: '', draft: null, authMode: 'login', oFilter: 'open', repDays: 1 };
  let ordersTimer = null;

  const ICO = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M7 3v3M11 3v3"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg>'
  };

  function notify(msg) {
    if (window.__err) window.__err(msg);
    else alert(msg);
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  const money = function (v) { return (Math.round(Number(v) * 100) / 100) + ' ج.م'; };
  function qtyText(it) {
    const q = Number(it && it.qty) || 0;
    if (it && it.unit === 'kg') return (Math.round(q * 1000) / 1000) + ' كجم';
    return String(Math.round(q));
  }

  const PLAN = (window.CFG && CFG.plan) || { trialDays: 14, maxItems: 30, maxBranches: 1, graceDays: 7 };
  function arDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime()) || d.getFullYear() > 2500) return '';
    return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function itemCap() {
    /* max_items = null معناها «بلا حد» (صاحب المنصة شال السقف للكافيه ده) */
    if (S.sub && Object.prototype.hasOwnProperty.call(S.sub, 'max_items')) {
      if (S.sub.max_items == null) return Infinity;
      const n = Number(S.sub.max_items);
      return n > 0 ? n : Infinity;
    }
    return PLAN.maxItems;
  }
  function capIsLimited() { return isFinite(itemCap()); }
  function capText() { return capIsLimited() ? (itemCap() + ' صنف') : 'بلا حد'; }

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

  function switchEl(on, cb) {
    const s = el('div', 'switch' + (on ? ' on' : ''));
    s.appendChild(el('i'));
    s.onclick = function () {
      const now = !s.classList.contains('on');
      s.classList.toggle('on', now);
      cb(now);
    };
    return s;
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

  /* ---------------- auth ---------------- */
  function showAuth() {
    $('auth').classList.remove('hide');
    $('app').classList.add('hide');
    $('picker').classList.add('hide');
  }
  function authMsg(text, kind) {
    $('authMsg').innerHTML = '';
    if (text) $('authMsg').appendChild(el('div', 'msg ' + (kind || 'err'), text));
  }


  $('doLogin').onclick = async function () {
    const email = $('email').value.trim(), pass = $('password').value;
    if (!email || !pass) { authMsg('اكتب الإيميل والباسورد.'); return; }
    $('doLogin').disabled = true;
    authMsg('');
    try {
      await API.login(toLoginId(email), pass);
      location.reload();
    } catch (e) {
      authMsg(e.message || 'حصلت مشكلة.');
      $('doLogin').disabled = false;
    }
  };

  /* ---------------- boot ---------------- */
  async function boot() {
    if (!API.session()) { showAuth(); return; }
    try { S.profile = await API.profile(); } catch (e) { S.profile = null; }
    if (!S.profile) { showAuth(); return; }

    const tid = new URLSearchParams(location.search).get('t');
    if (S.profile.role === 'super' && !tid) { showPicker(); return; }
    const tenantId = S.profile.role === 'super' ? tid : S.profile.tenant_id;
    if (!tenantId) { location.replace('onboarding.html'); return; }

    try {
      const t = await API.select('tenants', { select: '*', id: 'eq.' + tenantId, limit: 1 });
      if (!t || !t.length) throw new Error('الكافيه مش موجود');
      S.tenant = t[0];
    } catch (e) {
      showAuth(); authMsg('مش لاقي بيانات الكافيه.'); return;
    }
    $('auth').classList.add('hide');
    $('picker').classList.add('hide');
    $('app').classList.remove('hide');
    THEME.apply(S.tenant.theme, S.tenant.brand_color);
    $('tname').textContent = S.tenant.name;
    $('tmeta').textContent = S.tenant.address || 'منيو الكافيه';
    if (S.tenant.logo_url) { $('tlogo').src = S.tenant.logo_url; $('tlogo').classList.remove('hide'); }
    $('openMenu').onclick = function () { window.open('menu.html?c=' + S.tenant.slug, '_blank'); };
    $('logout').onclick = function () { API.signOut(); };
    $('qrBack').onclick = backFromQR;
    $('qrPrintBtn').onclick = function () { window.print(); };
    await loadData();
    showView('items');
    loadSub();
  }

  async function showPicker() {
    $('auth').classList.add('hide');
    $('app').classList.add('hide');
    $('picker').classList.remove('hide');
    $('toSuper').onclick = function () { location.href = 'super.html'; };
    const list = $('pickerList');
    list.innerHTML = '<p style="color:var(--muted)">بيحمّل...</p>';
    try {
      const t = await API.select('tenants', { select: 'id,name,slug,status', order: 'created_at.asc' });
      list.innerHTML = '';
      (t || []).forEach(function (x) {
        const r = el('div', 'trow');
        r.appendChild(el('div', 'dot' + (x.status === 'active' ? '' : ' off')));
        const i = el('div', 'info');
        i.appendChild(el('b', '', x.name));
        i.appendChild(el('span', '', x.slug));
        r.appendChild(i);
        const b = el('button', 'btn sm primary', 'ادخل');
        b.onclick = function () { location.href = 'admin.html?t=' + x.id; };
        r.appendChild(b);
        list.appendChild(r);
      });
    } catch (e) { list.textContent = 'حصلت مشكلة في التحميل.'; }
  }

  function bySort(a, b) { return (Number(a.sort) || 0) - (Number(b.sort) || 0); }
  function tNum(t) { const m = String(t.code || '').match(/\d+/); return m ? Number(m[0]) : 0; }

  async function loadData() {
    const [cats, items, tables] = await Promise.all([
      API.select('categories', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort.asc' }),
      API.select('items', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort.asc' }),
      API.select('tables', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'code.asc' })
    ]);
    S.cats = (Array.isArray(cats) ? cats : []).slice().sort(bySort);
    S.items = (Array.isArray(items) ? items : []).slice().sort(bySort);
    S.tables = Array.isArray(tables) ? tables : [];
    try {
      const offs = await API.select('offers', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort_order.asc' });
      S.offers = Array.isArray(offs) ? offs : [];
    } catch (e) { S.offers = []; }
    renderStats();
    loadOrders();
  }

  /* orders + reports */
  const STATUS = { new: 'جديد', preparing: 'بيتحضّر', ready: 'جاهز', done: 'اتسلّم', canceled: 'ملغي' };
  const OPEN = { new: 1, preparing: 1, ready: 1 };

  // order_items.unit موجود بعد db/07_weight.sql؛ قبل كده بنسحب من غيره
  async function selectOrders(selectWithUnit, selectWithoutUnit, params) {
    try {
      return await API.select('orders', Object.assign({}, params, { select: selectWithUnit }));
    } catch (e) {
      return await API.select('orders', Object.assign({}, params, { select: selectWithoutUnit }));
    }
  }

  async function loadOrders() {
    try {
      const rows = await selectOrders(
        'id,number,table_code,status,total,note,created_at,order_items(name,qty,price,unit)',
        'id,number,table_code,status,total,note,created_at,order_items(name,qty,price)',
        { tenant_id: 'eq.' + S.tenant.id, order: 'created_at.desc', limit: '80' }
      );
      S.orders = Array.isArray(rows) ? rows : [];
    } catch (e) { if (!Array.isArray(S.orders)) S.orders = []; }
    paintOrderBadge();
    if (S.view === 'orders') renderOrders();
  }

  function paintOrderBadge() {
    const tab = document.querySelector('#tabs button[data-v=orders]');
    if (!tab) return;
    const n = (Array.isArray(S.orders) ? S.orders : []).filter(function (o) { return o.status === 'new'; }).length;
    tab.textContent = 'الطلبات' + (n ? ' · ' + n : '');
  }

  function ago(iso) {
    const d = new Date(iso), now = new Date();
    const m = Math.round((now - d) / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return 'من ' + m + ' دقيقة';
    const h = Math.round(m / 60);
    if (h < 24) return 'من ' + h + ' ساعة';
    return 'من ' + Math.round(h / 24) + ' يوم';
  }

  function renderOrders() {
    const view = $('view');
    view.innerHTML = '';
    if (ordersTimer) { clearInterval(ordersTimer); ordersTimer = null; }

    const seg = el('div', 'seg');
    [['open', 'الشغال'], ['new', 'جديد'], ['preparing', 'بيتحضّر'], ['ready', 'جاهز'], ['done', 'اتسلّم'], ['all', 'الكل']]
      .forEach(function (p) {
        const b = el('button', S.oFilter === p[0] ? 'on' : '', p[1]);
        b.onclick = function () { S.oFilter = p[0]; renderOrders(); };
        seg.appendChild(b);
      });
    view.appendChild(seg);

    const tools = el('div');
    tools.style.cssText = 'display:flex;gap:8px;margin:0 0 12px';
    const ex = el('button', 'btn sm', 'تصدير CSV');
    ex.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);color:var(--primary);font-weight:800';
    ex.onclick = function () {
      const rows = (Array.isArray(S.orders) ? S.orders : []).filter(function (o) {
        if (S.oFilter === 'all') return true;
        if (S.oFilter === 'open') return OPEN[o.status];
        return o.status === S.oFilter;
      });
      if (!rows.length) { alert('مفيش طلبات تتصدّر في الفلتر ده.'); return; }
      exportOrders(rows, S.oFilter);
    };
    tools.appendChild(ex);
    view.appendChild(tools);

    const list = (Array.isArray(S.orders) ? S.orders : []).filter(function (o) {
      if (S.oFilter === 'all') return true;
      if (S.oFilter === 'open') return OPEN[o.status];
      return o.status === S.oFilter;
    });

    if (!list.length) {
      const p = el('p', '', S.oFilter === 'open' ? 'مفيش طلبات شغالة دلوقتي.' : 'مفيش طلبات في الحالة دي.');
      p.style.cssText = 'color:var(--muted);text-align:center;padding:26px 0';
      view.appendChild(p);
    }

    list.forEach(function (o) {
      const c = el('div', 'ocard');
      const head = el('div', 'ohead');
      head.appendChild(el('b', '', '#' + o.number));
      head.appendChild(el('span', '', (o.table_code ? 'ترابيزة ' + o.table_code + ' · ' : '') + ago(o.created_at)));
      head.appendChild(el('i', 'ostat ' + o.status, STATUS[o.status] || o.status));
      c.appendChild(head);

      const items = el('div', 'oitems');
      (o.order_items || []).forEach(function (it) {
        const r = el('div', 'oline');
        r.appendChild(el('span', '', it.name + ' × ' + qtyText(it)));
        r.appendChild(el('b', '', money(it.price * it.qty)));
        items.appendChild(r);
      });
      c.appendChild(items);

      if (o.note) {
        const n = el('p', 'onote', 'ملاحظة: ' + o.note);
        c.appendChild(n);
      }

      const foot = el('div', 'ofoot');
      foot.appendChild(el('b', 'price', money(o.total)));
      const acts = el('div', 'oacts');
      const setStatus = async function (st) {
        try {
          await API.update('orders', { id: 'eq.' + o.id }, { status: st, updated_at: new Date().toISOString() });
          o.status = st; paintOrderBadge(); renderOrders();
        } catch (e) { alert(e.message); }
      };
      if (o.status === 'new') {
        const b1 = el('button', 'btn sm accent', 'ابدأ التحضير'); b1.onclick = function () { setStatus('preparing'); };
        acts.appendChild(b1);
      }
      if (o.status === 'new' || o.status === 'preparing') {
        const b2 = el('button', 'btn sm', 'جاهز'); b2.style.background = 'var(--sand)'; b2.onclick = function () { setStatus('ready'); };
        acts.appendChild(b2);
      }
      if (o.status === 'ready') {
        const b3 = el('button', 'btn sm accent', 'اتسلّم'); b3.onclick = function () { setStatus('done'); };
        acts.appendChild(b3);
      }
      if (o.status === 'new' || o.status === 'preparing') {
        const bx = el('button', 'mini danger'); bx.innerHTML = ICO.close;
        bx.onclick = function () { if (confirm('تلغي الطلب #' + o.number + '؟')) setStatus('canceled'); };
        acts.appendChild(bx);
      }
      foot.appendChild(acts);
      c.appendChild(foot);
      view.appendChild(c);
    });

    ordersTimer = setInterval(function () { loadOrders(); }, 20000);
  }

  async function renderReports() {
    const view = $('view');
    view.innerHTML = '';
    const seg = el('div', 'seg');
    [[1, 'اليوم'], [7, '٧ أيام'], [30, '٣٠ يوم']].forEach(function (p) {
      const b = el('button', S.repDays === p[0] ? 'on' : '', p[1]);
      b.onclick = function () { S.repDays = p[0]; renderReports(); };
      seg.appendChild(b);
    });
    view.appendChild(seg);

    const box = el('div');
    box.innerHTML = '<p style="color:var(--muted);text-align:center;padding:24px 0">بيحسب...</p>';
    view.appendChild(box);

    const since = new Date(Date.now() - (S.repDays - 1) * 86400000);
    since.setHours(0, 0, 0, 0);
    let rows = [];
    try {
      rows = await selectOrders(
        'id,status,total,created_at,order_items(name,qty,price,unit)',
        'id,status,total,created_at,order_items(name,qty,price)',
        { tenant_id: 'eq.' + S.tenant.id, created_at: 'gte.' + since.toISOString(), order: 'created_at.desc', limit: '1000' }
      ) || [];
    } catch (e) { }

    const live = rows.filter(function (o) { return o.status !== 'canceled'; });
    const rev = live.reduce(function (a, o) { return a + Number(o.total); }, 0);
    const avg = live.length ? rev / live.length : 0;
    const m0 = function (v) { return Math.round(Number(v)) + ' ج.م'; };

    box.innerHTML = '';

    const rTools = el('div');
    rTools.style.cssText = 'display:flex;gap:8px;margin:10px 0 2px';
    const rCsv = el('button', 'btn sm', 'تصدير CSV');
    rCsv.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);color:var(--primary);font-weight:800';
    rCsv.onclick = function () {
      if (!live.length) { alert('مفيش طلبات في الفترة دي.'); return; }
      exportOrders(live, 'report-' + S.repDays + 'd');
    };
    rTools.appendChild(rCsv);
    box.appendChild(rTools);

    const stats = el('div', 'stats');
    stats.style.margin = '14px 0 4px';
    [[String(live.length), 'طلب'], [m0(rev), 'مبيعات'], [m0(avg), 'متوسط الطلب']].forEach(function (p) {
      const c = el('div', 'stat');
      c.appendChild(el('b', '', p[0]));
      c.appendChild(el('span', '', p[1]));
      stats.appendChild(c);
    });
    box.appendChild(stats);

    const byItem = {};
    live.forEach(function (o) {
      (o.order_items || []).forEach(function (it) {
        const k = it.name + (it.unit === 'kg' ? '\u0000kg' : '');
        byItem[k] = byItem[k] || { name: it.name, unit: it.unit === 'kg' ? 'kg' : 'piece', qty: 0, rev: 0 };
        byItem[k].qty += Number(it.qty) || 0;
        byItem[k].rev += Number(it.price) * Number(it.qty);
      });
    });
    const top = Object.keys(byItem).map(function (k) { return byItem[k]; })
      .sort(function (a, b) { return b.rev - a.rev; }).slice(0, 6);

    box.appendChild(el('h2', '', 'الأكثر مبيعًا')).style.cssText = 'font-size:16px;margin:18px 0 10px';
    if (!top.length) {
      const p = el('p', '', 'مفيش مبيعات في الفترة دي.');
      p.style.cssText = 'color:var(--muted);font-size:13px';
      box.appendChild(p);
    }
    const max = top.length ? top[0].rev : 1;
    top.forEach(function (t) {
      const row = el('div', 'rrow');
      const line = el('div', 'rline');
      line.appendChild(el('span', '', t.name));
      line.appendChild(el('b', '', qtyText(t) + ' · ' + money(t.rev)));
      row.appendChild(line);
      const bar = el('div', 'rbar');
      const fill = el('i'); fill.style.width = Math.max(6, Math.round(t.rev / max * 100)) + '%';
      bar.appendChild(fill); row.appendChild(bar);
      box.appendChild(row);
    });

    if (S.repDays > 1) {
      box.appendChild(el('h2', '', 'اليوم بيوم')).style.cssText = 'font-size:16px;margin:20px 0 10px';
      const days = {};
      for (let i = S.repDays - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        days[d.toISOString().slice(0, 10)] = 0;
      }
      live.forEach(function (o) {
        const k = new Date(o.created_at).toISOString().slice(0, 10);
        if (k in days) days[k] += Number(o.total);
      });
      const keys = Object.keys(days);
      const dmax = Math.max.apply(null, keys.map(function (k) { return days[k]; }).concat([1]));
      const chart = el('div', 'chart');
      keys.forEach(function (k) {
        const col = el('div', 'ccol');
        const b = el('i'); b.style.height = Math.max(3, Math.round(days[k] / dmax * 90)) + 'px';
        col.appendChild(b);
        const lb = el('span', '', k.slice(8) + '/' + k.slice(5, 7));
        col.appendChild(lb);
        col.title = days[k] + ' ج.م';
        chart.appendChild(col);
      });
      box.appendChild(chart);
    }
  }

  /* ---------------- tables + QR ---------------- */
  function tablesSorted() {
    return (Array.isArray(S.tables) ? S.tables : []).slice().sort(function (a, b) {
      const d = tNum(a) - tNum(b);
      return d || String(a.code).localeCompare(String(b.code));
    });
  }
  function tableLabel(t) {
    return (t && t.label) || ('ترابيزة ' + (tNum(t) || ''));
  }
  function nextCode() {
    let max = 0;
    tablesSorted().forEach(function (t) { const n = tNum(t); if (n > max) max = n; });
    let n = max + 1, code = 'T' + n;
    const used = {};
    S.tables.forEach(function (t) { used[t.code] = 1; });
    while (used[code]) { n++; code = 'T' + n; }
    return { code: code, label: 'ترابيزة ' + n };
  }
  async function reloadTables() {
    S.tables = await API.select('tables', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'code.asc' }) || [];
    return S.tables;
  }

  function copyText(txt, btn) {
    const done = function () {
      if (!btn) return;
      const old = btn.getAttribute('data-lbl') || btn.textContent;
      btn.setAttribute('data-lbl', old);
      btn.textContent = 'اتنسخ';
      setTimeout(function () { btn.textContent = old; }, 1400);
    };
    try {
      navigator.clipboard.writeText(txt).then(done).catch(function () { fallback(); });
    } catch (e) { fallback(); }
    function fallback() {
      const i = el('input');
      i.value = txt; i.style.cssText = 'position:fixed;top:-100px;right:-100px';
      document.body.appendChild(i); i.select();
      try { document.execCommand('copy'); done(); } catch (e2) { alert(txt); }
      i.remove();
    }
  }

  function qrSheet(t) {
    const url = QRLIB.linkFor(S.tenant.slug, t.code);
    const w = el('div');
    w.appendChild(sheetHead(tableLabel(t)));
    const img = el('img');
    img.src = QRLIB.poster(url, S.tenant.name, tableLabel(t));
    img.alt = tableLabel(t);
    img.style.cssText = 'width:100%;max-width:320px;display:block;margin:0 auto;border-radius:16px;border:1px solid var(--sand)';
    w.appendChild(img);
    const code = el('p', '', 'كود الترابيزة: ' + t.code);
    code.style.cssText = 'text-align:center;color:var(--muted);font-size:12.5px;margin:10px 0 2px';
    w.appendChild(code);
    const link = el('p', '', url);
    link.dir = 'ltr';
    link.style.cssText = 'text-align:center;color:var(--muted);font-size:11.5px;word-break:break-all;margin:0 0 10px';
    w.appendChild(link);

    const row = el('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:6px';
    const dl = el('button', 'btn accent sm', 'تنزيل الصورة');
    dl.style.flex = '1';
    dl.onclick = function () { QRLIB.save(QRLIB.poster(url, S.tenant.name, tableLabel(t)), 'qr-' + S.tenant.slug + '-' + t.code + '.png'); };
    const cp = el('button', 'btn sm', 'نسخ اللينك');
    cp.style.cssText = 'flex:1;background:var(--sand);color:var(--primary);font-weight:800';
    cp.onclick = function () { copyText(url, cp); };
    row.appendChild(dl); row.appendChild(cp);
    w.appendChild(row);
    openSheet(w);
  }

  function showQRView(title, items) {
    const main = $('view').closest('.wrap');
    main.classList.add('hide');
    $('qrView').classList.remove('hide');
    $('qrTitle').textContent = title;
    $('printHead').textContent = S.tenant.name + ' · كيو ار المنيو';
    const grid = $('qrGrid');
    grid.innerHTML = '';
    items.forEach(function (x) { grid.appendChild(QRLIB.card(x.url, x.label, S.tenant.name)); });
    window.scrollTo(0, 0);
  }
  function backFromQR() {
    $('qrView').classList.add('hide');
    $('view').closest('.wrap').classList.remove('hide');
  }

  function renderTables() {
    const view = $('view');
    view.innerHTML = '';

    const top = el('div');
    top.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:12px';
    const add = el('button', 'btn accent sm', 'ترابيزة +');
    add.style.flex = '1';
    add.onclick = function () { addTable(1); };
    const pr = el('button', 'btn sm', 'طباعة الكل');
    pr.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);color:var(--primary);font-weight:800';
    pr.onclick = function () { printTables(); };
    top.appendChild(add); top.appendChild(pr);
    view.appendChild(top);

    const hint = el('p', '', 'كل ترابيزة ليها كود وكيو ار بلينك لوحدها. نزّل صورة الكيو ار أو اطبعهم كلهم وحطهم على الترابيزات — العميل يفتح المنيو وطلبه يوصلك برقم الترابيزة.');
    hint.style.cssText = 'color:var(--muted);font-size:12.5px;line-height:1.9;margin:0 2px 12px';
    view.appendChild(hint);

    const list = tablesSorted();
    if (!list.length) {
      const g = el('div', 'guide');
      g.appendChild(el('b', '', 'مفيش ترابيزات لسه'));
      g.appendChild(el('p', '', 'اضغط «ترابيزة +» وضيف ترابيزاتك، وهيتولد لكل واحدة كيو ار بلينكها. تقدر تغيّر اسم الترابيزة بعدين.'));
      view.appendChild(g);
      return;
    }

    list.forEach(function (t) {
      const url = QRLIB.linkFor(S.tenant.slug, t.code);
      const row = el('div', 'irow');
      const th = el('button', 'thumb tqthumb');
      th.style.cssText = 'padding:0;border:0;background:#fff;overflow:hidden';
      const im = el('img');
      im.src = QRLIB.poster(url, '', '');
      im.alt = tableLabel(t);
      im.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#fff';
      th.appendChild(im);
      th.onclick = function () { qrSheet(t); };
      row.appendChild(th);

      const info = el('div', 'info');
      info.appendChild(el('b', '', tableLabel(t)));
      info.appendChild(el('span', '', 'كود ' + t.code + (t.active === false ? ' · مقفولة' : '')));
      row.appendChild(info);

      const acts = el('div', 'acts acts2');
      const dl = el('button', 'mini'); dl.innerHTML = ICO.down; dl.title = 'تنزيل الكيو ار';
      dl.onclick = function () { QRLIB.save(QRLIB.poster(url, S.tenant.name, tableLabel(t)), 'qr-' + S.tenant.slug + '-' + t.code + '.png'); };
      const cp = el('button', 'mini'); cp.innerHTML = ICO.link; cp.title = 'نسخ اللينك';
      cp.onclick = function () { copyText(url); };
      const ed = el('button', 'mini'); ed.innerHTML = ICO.pencil; ed.title = 'تغيير الاسم';
      ed.onclick = async function () {
        const v = prompt('اسم الترابيزة', tableLabel(t));
        if (!v || !v.trim() || v.trim() === t.label) return;
        try {
          await API.update('tables', { id: 'eq.' + t.id }, { label: v.trim() });
          t.label = v.trim();
          renderTables();
        } catch (e) { alert(e.message || 'مش قادر أغيّر الاسم.'); }
      };
      const del = el('button', 'mini danger'); del.innerHTML = ICO.trash; del.title = 'حذف الترابيزة';
      del.onclick = async function () {
        if (!confirm('تحذف ' + tableLabel(t) + '؟ الكيو ار بتاعها هيقف.')) return;
        try {
          await API.remove('tables', { id: 'eq.' + t.id });
          S.tables = S.tables.filter(function (x) { return x.id !== t.id; });
          renderTables();
        } catch (e) { alert(e.message || 'مش قادر أحذف الترابيزة.'); }
      };
      acts.appendChild(dl); acts.appendChild(cp); acts.appendChild(ed); acts.appendChild(del);
      row.appendChild(acts);
      view.appendChild(row);
    });

    const set = el('button', 'btn sm', 'ظبط العدد (إضافة/حذف بالجملة)');
    set.style.cssText = 'width:100%;margin-top:14px;background:var(--sand);color:var(--primary);font-weight:800';
    set.onclick = function () { setCount(); };
    view.appendChild(set);
  }

  async function addTable(n) {
    n = Math.max(1, Math.min(20, Number(n) || 1));
    try {
      for (let i = 0; i < n; i++) {
        const c = nextCode();
        const r = await API.insert('tables', { tenant_id: S.tenant.id, code: c.code, label: c.label });
        const row = Array.isArray(r) ? r[0] : r;
        if (!row || !row.id) throw new Error('السيرفر رفض إضافة الترابيزة. اتأكد إن حسابك مربوط بالكافيه.');
        S.tables.push(row);
      }
      await reloadTables();
      renderTables();
    } catch (e) {
      alert((e && e.message) || 'مش قادر أضيف ترابيزة.');
    }
  }

  async function setCount() {
    const cur = S.tables.length;
    const v = prompt('عدد الترابيزات اللي عايزها (1 لـ 60)', String(cur || 6));
    if (v === null) return;
    const n = Math.max(1, Math.min(60, Number(v) || 0));
    if (!n) { alert('اكتب رقم من 1 لـ 60.'); return; }
    if (n > cur && !confirm('هضيف ' + (n - cur) + ' ترابيزة جديدة. تمام؟')) return;
    if (n < cur && !confirm('هحذف ' + (cur - n) + ' ترابيزة من الآخر. الكيو ار بتاعهم هيقف. تمام؟')) return;
    try {
      if (n > cur) await addTable(n - cur);
      else if (n < cur) {
        const drop = tablesSorted().slice(n);
        for (let i = 0; i < drop.length; i++) await API.remove('tables', { id: 'eq.' + drop[i].id });
        await reloadTables();
        renderTables();
      }
    } catch (e) { alert((e && e.message) || 'مش قادر أظبط العدد.'); }
  }

  function printTables() {
    const list = tablesSorted();
    if (!list.length) { alert('مفيش ترابيزات. ضيف ترابيزة الأول.'); return; }
    showQRView('كيو ار الترابيزات', list.map(function (t) {
      return { url: QRLIB.linkFor(S.tenant.slug, t.code), label: tableLabel(t) };
    }));
    setTimeout(function () { window.print(); }, 250);
  }

  function renderStats() {
    const st = $('stats');
    st.innerHTML = '';
    const off = S.items.filter(function (i) { return i.available === false; }).length;
    [['' + S.items.length, 'صنف'], ['' + S.cats.length, 'أقسام'], ['' + off, 'غير متاح']].forEach(function (p) {
      const c = el('div', 'stat');
      c.appendChild(el('b', '', p[0]));
      c.appendChild(el('span', '', p[1]));
      st.appendChild(c);
    });
  }

  /* ---------------- subscription ---------------- */
  async function loadSub() {
    try {
      S.sub = await API.rpc('my_subscription', {
        p_tenant: S.profile && S.profile.role === 'super' ? S.tenant.id : null
      });
    } catch (e) { S.sub = null; }
    paintSub();
  }

  function switchTab(v) {
    const b = document.querySelector('#tabs button[data-v=' + v + ']');
    if (b) b.click();
  }

  function paintSub() {
    const host = document.getElementById('subbar');
    if (!host) return;
    host.innerHTML = '';
    const s = S.sub;
    if (!s) return;
    let text = '', tone = 'trial';
    if (s.is_demo) {
      text = 'ده حساب تجريبي للمنصة — بيتصفّر لوحده'; tone = 'demo';
    } else if (s.status === 'active') {
      text = 'اشتراكك شغّال' + (arDate(s.paid_until) ? ' لحد ' + arDate(s.paid_until) : ''); tone = 'ok';
    } else if (s.status === 'trial') {
      if (s.days_left > 0) { text = 'تجربة مجانية — فاضل ' + s.days_left + ' يوم'; tone = 'trial'; }
      else if (s.menu_live) { text = 'التجربة خلصت — المنيو شغّال للزوار لحد ' + arDate(s.menu_live_until); tone = 'warn'; }
      else { text = 'التجربة خلصت والمنيو وقف للزوار'; tone = 'bad'; }
    } else {
      text = s.menu_live
        ? 'الاشتراك متوقف — المنيو شغّال للزوار لحد ' + arDate(s.menu_live_until)
        : 'الاشتراك متوقف والمنيو وقف للزوار';
      tone = s.menu_live ? 'warn' : 'bad';
    }
    const bar = el('div', 'subbar ' + tone);
    bar.appendChild(el('span', '', text));
    bar.appendChild(el('span', 'subuse', (s.items_used || 0) + ' صنف · ' + (capIsLimited() ? 'من ' + itemCap() : 'بلا حد')));
    bar.onclick = function () { switchTab('settings'); };
    host.appendChild(bar);
  }

  /* ---------------- tabs ---------------- */
  Array.prototype.forEach.call($('tabs').children, function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call($('tabs').children, function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      showView(b.getAttribute('data-v'));
    };
  });

  function showView(v) {
    S.view = v;
    if (ordersTimer) { clearInterval(ordersTimer); ordersTimer = null; }
    if (v === 'items') renderItems();
    if (v === 'cats') renderCats();
    if (v === 'offers') renderOffers();
    if (v === 'tables') renderTables();
    if (v === 'orders') renderOrders();
    if (v === 'reports') renderReports();
    if (v === 'settings') renderSettings();
  }

  /* ---------------- تصدير CSV ---------------- */
  function csvCell(v) {
    const t = String(v === null || v === undefined ? '' : v);
    return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }
  function downloadCsv(filename, rows) {
    const body = rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    const blob = new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  function arTime(iso) {
    try {
      return new Date(iso).toLocaleString('ar-EG-u-nu-latn', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }
  function exportOrders(list, label) {
    const rows = [['رقم الطلب', 'التاريخ', 'الترابيزة', 'الحالة', 'الصنف', 'الكمية', 'الوحدة', 'سعر الوحدة', 'الإجمالي', 'ملاحظة']];
    (list || []).forEach(function (o) {
      (o.order_items || []).forEach(function (it) {
        rows.push([
          o.number, arTime(o.created_at), o.table_code || '', STATUS[o.status] || o.status,
          it.name, it.qty, it.unit === 'kg' ? 'كجم' : 'قطعة',
          it.price, (Number(it.price) * Number(it.qty)).toFixed(2), o.note || ''
        ]);
      });
    });
    downloadCsv('tably-orders-' + (label || '') + '-' + new Date().toISOString().slice(0, 10) + '.csv', rows);
  }

  /* ---------------- items ---------------- */
  function renderItems() {
    const view = $('view');
    view.innerHTML = '';

    const bar = el('div');
    bar.style.cssText = 'display:flex;gap:8px;margin-bottom:12px';
    const inp = el('input');
    inp.type = 'search'; inp.placeholder = 'ابحث عن صنف';
    inp.value = S.q;
    inp.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);border-radius:14px;padding:12px 14px;outline:0';
    inp.oninput = function () { S.q = inp.value; renderItems(); };
    bar.appendChild(inp);
    const add = el('button', 'btn accent sm');
    add.innerHTML = ICO.plus;
    add.style.width = '48px';
    add.onclick = function () { itemForm(null); };
    bar.appendChild(add);

    const impBtn = el('button', 'btn sm', 'استيراد');
    impBtn.style.cssText = 'background:#fff;border:1.5px solid var(--sand);color:var(--primary);font-weight:800;white-space:nowrap';
    impBtn.onclick = function () { importForm(); };
    bar.appendChild(impBtn);
    view.appendChild(bar);

    if (!S.items.length) {
      const g = el('div', 'guide');
      g.appendChild(el('b', '', 'أول منيو لكافيهك'));
      g.appendChild(el('p', '', '١) من تاب «الأقسام» ضيف الأقسام اللي عندك (مشروبات ساخنة، باردة، حلويات). ٢) ارجع هنا واضغط + تضيف أول صنف بسعره. ٣) من تاب «الترابيزات» ضيف ترابيزاتك واطبع الكيو ار وحطه على كل ترابيزة.'));
      view.appendChild(g);
    }

    const q = S.q.trim();
    const match = S.items.filter(function (i) { return !q || (i.name + ' ' + (i.description || '')).indexOf(q) > -1; });
    const groups = (Array.isArray(S.cats) ? S.cats : []).slice().sort(bySort).map(function (c) {
      return { name: c.name, items: match.filter(function (i) { return i.category_id === c.id; }) };
    });
    const orphan = match.filter(function (i) {
      return !i.category_id || !S.cats.some(function (c) { return c.id === i.category_id; });
    });
    if (orphan.length) groups.push({ name: 'بدون قسم', items: orphan });

    if (!match.length) {
      const p = el('p', '', q ? 'مفيش نتايج للبحث.' : 'مفيش أصناف. اضغط + تضيف أول صنف.');
      p.style.color = 'var(--muted)'; p.style.textAlign = 'center'; p.style.padding = '24px 0';
      view.appendChild(p);
      return;
    }

    groups.forEach(function (g) {
      if (q && !g.items.length) return;
      const head = el('div', 'ghead');
      head.appendChild(el('b', '', g.name));
      head.appendChild(el('span', '', g.items.length + ' صنف'));
      view.appendChild(head);
      if (!g.items.length) {
        const e = el('p', '', 'مفيش أصناف في القسم ده لسه.');
        e.style.cssText = 'color:var(--muted);font-size:12.5px;padding:0 4px 8px';
        view.appendChild(e);
        return;
      }
      g.items.forEach(function (it, idx) {
        const row = el('div', 'irow');
        const th = el('div', 'thumb');
        if (it.image_url) { const im = el('img'); im.src = it.image_url; th.appendChild(im); }
        else { const e = el('div', 'ph-empty'); e.innerHTML = ICO.cup; th.appendChild(e); }
        row.appendChild(th);

        const info = el('div', 'info');
        const b = el('b', '', it.name);
        if (it.available === false) b.style.color = 'var(--muted)';
        info.appendChild(b);
        info.appendChild(el('span', '', money(it.price) + (it.unit === 'kg' ? ' / كجم' : '')));
        row.appendChild(info);

        row.appendChild(switchEl(it.available !== false, async function (on) {
          try { await API.update('items', { id: 'eq.' + it.id }, { available: on }); it.available = on; renderStats(); }
          catch (e) { alert(e.message); }
        }));

        const acts = el('div', 'acts acts2');
        const up = el('button', 'mini'); up.innerHTML = ICO.up; up.disabled = idx === 0;
        up.title = 'فوق';
        up.onclick = function () { moveRow(g.items, idx, -1); };
        const dn = el('button', 'mini'); dn.innerHTML = ICO.down; dn.disabled = idx === g.items.length - 1;
        dn.title = 'تحت';
        dn.onclick = function () { moveRow(g.items, idx, 1); };
        const ed = el('button', 'mini'); ed.innerHTML = ICO.pencil;
        ed.onclick = function () { itemForm(it); };
        const del = el('button', 'mini danger'); del.innerHTML = ICO.trash;
        del.onclick = async function () {
          if (!confirm('تحذف "' + it.name + '"؟')) return;
          try { await API.remove('items', { id: 'eq.' + it.id }); S.items = S.items.filter(function (x) { return x.id !== it.id; }); renderItems(); renderStats(); }
          catch (e) { alert(e.message); }
        };
        acts.appendChild(up); acts.appendChild(dn); acts.appendChild(ed); acts.appendChild(del);
        row.appendChild(acts);
        view.appendChild(row);
      });
    });
  }

  /* move a row inside its own group and persist the new order */
  async function moveRow(list, idx, dir) {
    const arr = list.slice();
    const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    const t = arr[idx]; arr[idx] = arr[j]; arr[j] = t;
    try {
      for (let k = 0; k < arr.length; k++) {
        if (Number(arr[k].sort) !== k) await API.update('items', { id: 'eq.' + arr[k].id }, { sort: k });
        arr[k].sort = k;
      }
      S.items = S.items.slice().sort(bySort);
      renderItems();
    } catch (e) { alert(e.message); }
  }

  function itemForm(item) {
    const isNew = !item;
    if (isNew && capIsLimited() && S.items.length >= itemCap()) {
      notify('وصلت لحد خطتك: ' + itemCap() + ' صنف. عشان تزوّد أصناف أكتر، فعّل خطة أكبر مع صاحب المنصة.');
      return;
    }
    const d = Object.assign({ name: '', price: '', description: '', category_id: '', badge: '', featured: false, available: true, image_url: null }, item || {});
    const w = el('div');
    w.appendChild(sheetHead(isNew ? 'صنف جديد' : 'تعديل صنف'));

    const up = el('div', 'upload');
    const pick = IMGPICK.mount({
      host: up,
      tenantId: S.tenant.id,
      get: function () { return d.image_url; },
      set: function (v) { d.image_url = v; },
      emptyIcon: ICO.cup,
      camIcon: ICO.cam,
      label: 'الصورة',
      onError: function (m) { alert(m); },
      onPick: function () { rmImg.style.display = d.image_url ? '' : 'none'; }
    });
    const rmImg = el('button', 'btn sm', 'مسح الصورة');
    rmImg.style.cssText = 'width:100%;margin-top:8px;background:transparent;color:var(--red);font-weight:800';
    rmImg.onclick = function () {
      d.image_url = null;
      rmImg.style.display = 'none';
      pick.paint();
    };
    if (!d.image_url) rmImg.style.display = 'none';
    w.appendChild(up); w.appendChild(pick.wrap); w.appendChild(rmImg);

    const f1 = el('div', 'field'); f1.appendChild(el('label', '', 'اسم الصنف'));
    const nIn = el('input'); nIn.value = d.name; nIn.placeholder = 'لاتيه ساخن';
    nIn.oninput = function () { d.name = nIn.value; };
    f1.appendChild(nIn); w.appendChild(f1);

    const fu = el('div', 'field'); fu.appendChild(el('label', '', 'الوحدة'));
    const segU = el('div', 'seg');
    [['piece', 'بالقطعة'], ['kg', 'بالكيلو']].forEach(function (u) {
      const b = el('button', (d.unit || 'piece') === u[0] ? 'on' : '', u[1]);
      b.onclick = function () {
        d.unit = u[0];
        Array.prototype.forEach.call(segU.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        priceLabel.textContent = d.unit === 'kg' ? 'السعر (ج.م / كجم)' : 'السعر (ج.م)';
      };
      segU.appendChild(b);
    });
    fu.appendChild(segU);
    const uh = el('p', '', 'لو الصنف بيتوزن، السعر يبقى للكيلو، والعميل يختار الوزن بنفسه على المنيو.');
    uh.style.cssText = 'color:var(--muted);font-size:12px;margin:6px 2px 0;line-height:1.7';
    fu.appendChild(uh);
    w.appendChild(fu);

    const two = el('div', 'two');
    const f2 = el('div', 'field');
    const priceLabel = el('label', '', (d.unit === 'kg') ? 'السعر (ج.م / كجم)' : 'السعر (ج.م)');
    f2.appendChild(priceLabel);
    const pIn = el('input'); pIn.type = 'number'; pIn.inputMode = 'decimal'; pIn.step = '0.5'; pIn.value = d.price;
    pIn.oninput = function () { d.price = pIn.value; };
    f2.appendChild(pIn); two.appendChild(f2);

    const f3 = el('div', 'field'); f3.appendChild(el('label', '', 'القسم'));
    const sel = el('select');
    const o0 = el('option', '', 'بدون قسم'); o0.value = ''; sel.appendChild(o0);
    S.cats.forEach(function (c) {
      const o = el('option', '', c.name); o.value = c.id;
      if (c.id === d.category_id) o.selected = true;
      sel.appendChild(o);
    });
    sel.onchange = function () { d.category_id = sel.value || null; };
    f3.appendChild(sel); two.appendChild(f3);
    w.appendChild(two);

    const f4 = el('div', 'field'); f4.appendChild(el('label', '', 'الوصف'));
    const dIn = el('textarea'); dIn.value = d.description || ''; dIn.placeholder = 'إسبريسو مع حليب مبخّر';
    dIn.oninput = function () { d.description = dIn.value; };
    f4.appendChild(dIn); w.appendChild(f4);

    /* حساسية وسعرات ومعرض صور */
    const fA = el('div', 'field');
    fA.appendChild(el('label', '', 'حساسية وسعرات (اختياري)'));
    const alIn = el('input');
    alIn.placeholder = 'جلوتين، ألبان، مكسرات';
    alIn.value = Array.isArray(d.allergens) ? d.allergens.join('، ') : '';
    alIn.oninput = function () { d.allergens = alIn.value.split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean); };
    fA.appendChild(alIn);
    const calIn = el('input');
    calIn.type = 'number'; calIn.placeholder = 'سعرات (مثال 180)'; calIn.value = d.calories || '';
    calIn.oninput = function () { d.calories = calIn.value; };
    calIn.style.marginTop = '8px';
    fA.appendChild(calIn);
    w.appendChild(fA);

    const fG = el('div', 'field');
    fG.appendChild(el('label', '', 'صور زيادة للصنف (لينك في كل سطر)'));
    const galIn = el('textarea');
    galIn.placeholder = 'https://…\nhttps://…';
    galIn.dir = 'ltr';
    galIn.value = Array.isArray(d.gallery) ? d.gallery.join('\n') : '';
    galIn.oninput = function () {
      d.gallery = galIn.value.split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return /^https?:\/\//i.test(x); });
    };
    fG.appendChild(galIn);
    w.appendChild(fG);

    const f5 = el('div', 'field'); f5.appendChild(el('label', '', 'الشارة'));
    const seg = el('div', 'seg');
    ['', 'الأكثر طلبًا', 'جديد', 'عرض'].forEach(function (b) {
      const btn = el('button', (d.badge || '') === b ? 'on' : '', b || 'بدون');
      btn.onclick = function () {
        d.badge = b || null;
        Array.prototype.forEach.call(seg.children, function (x) { x.classList.remove('on'); });
        btn.classList.add('on');
      };
      seg.appendChild(btn);
    });
    f5.appendChild(seg); w.appendChild(f5);

    /* ---------- خيارات الصنف (أحجام / إضافات) ---------- */
    const fOpt = el('div', 'field');
    fOpt.appendChild(el('label', '', 'خيارات الصنف (حجم / إضافات)'));
    const optHost = el('div', 'optedit');
    const optNote = el('p', '');
    optNote.style.cssText = 'color:var(--muted);font-size:11.5px;line-height:1.7;margin:4px 2px 0';
    const optAdd = el('button', 'btn sm', 'أضف خيار');
    optAdd.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800;margin-top:8px';
    let optOk = true;
    const optRows = [];
    const paintOpts = function () {
      optHost.innerHTML = '';
      if (!optRows.length) {
        const e = el('p', '', 'مفيش خيارات. لو الصنف ليه أحجام (صغير/وسط/كبير) أو إضافات (لبن نباتي +10)، ضيفهم هنا.');
        e.style.cssText = 'color:var(--muted);font-size:12px;margin:0 2px 4px;line-height:1.7';
        optHost.appendChild(e);
      }
      optRows.forEach(function (r, i) {
        const row = el('div', 'optrow-edit');
        const g = el('input'); g.placeholder = 'المجموعة (الحجم)'; g.value = r.group;
        g.oninput = function () { r.group = g.value; };
        const n = el('input'); n.placeholder = 'الاسم (وسط)'; n.value = r.name;
        n.oninput = function () { r.name = n.value; };
        const d = el('input'); d.type = 'number'; d.step = '1'; d.placeholder = '+ سعر'; d.value = r.delta;
        d.oninput = function () { r.delta = d.value; };
        d.style.flex = '0 0 72px';
        const m = el('button', 'mini', r.multi ? '✓' : '1');
        m.title = r.multi ? 'إضافات (تختار أكتر من واحد)' : 'اختيار واحد بس';
        m.style.cssText = 'flex:0 0 34px;' + (r.multi ? 'background:var(--accent);color:#fff' : '');
        m.onclick = function () { r.multi = !r.multi; paintOpts(); };
        const del = el('button', 'mini danger');
        del.innerHTML = ICO.trash;
        del.style.flex = '0 0 34px';
        del.onclick = function () { optRows.splice(i, 1); paintOpts(); };
        [g, n, d, m, del].forEach(function (x) { row.appendChild(x); });
        optHost.appendChild(row);
      });
    };
    optAdd.onclick = function () { optRows.push({ group: 'الحجم', name: '', delta: '', multi: false }); paintOpts(); };
    fOpt.appendChild(optHost); fOpt.appendChild(optAdd); fOpt.appendChild(optNote);
    w.appendChild(fOpt);

    if (item && item.id) {
      API.select('item_options', { select: '*', item_id: 'eq.' + item.id, order: 'sort.asc' })
        .then(function (rows) {
          (rows || []).forEach(function (o) {
            optRows.push({ group: o.group_name || 'الحجم', name: o.name, delta: String(o.price_delta || 0), multi: !!o.multi });
          });
          paintOpts();
          optNote.textContent = rows && rows.length ? 'العميل هيختار من الخيارات دي قبل ما يضيف للسلة.' : '';
        })
        .catch(function () {
          optOk = false;
          optAdd.disabled = true;
          optNote.textContent = 'الخيارات محتاجة تشغيل db/08_item_options.sql في سوبابيز مرة واحدة. بعدها الأزرار دي هتشتغل.';
        });
    }
    paintOpts();

    const rowA = el('div', 'row');
    rowA.appendChild(el('b', '', 'يظهر في «الأكثر طلبًا»'));
    rowA.appendChild(switchEl(!!d.featured, function (on) { d.featured = on; }));
    w.appendChild(rowA);
    w.appendChild(el('div', 'sep'));
    const rowB = el('div', 'row');
    rowB.appendChild(el('b', '', 'متاح'));
    rowB.appendChild(switchEl(d.available !== false, function (on) { d.available = on; }));
    w.appendChild(rowB);

    const save = el('button', 'btn accent');
    save.style.cssText = 'width:100%;margin-top:12px';
    save.textContent = 'حفظ الصنف';
    save.onclick = async function () {
      if (!d.name.trim()) { alert('اكتب اسم الصنف'); return; }
      const patch = {
        name: d.name.trim(),
        price: Number(d.price) || 0,
        description: d.description || null,
        category_id: d.category_id || null,
        badge: d.badge || null,
        featured: !!d.featured,
        available: d.available !== false,
        image_url: d.image_url || null,
        unit: d.unit === 'kg' ? 'kg' : 'piece',
        allergens: Array.isArray(d.allergens) ? d.allergens : [],
        calories: d.calories === '' || d.calories === null ? null : Number(d.calories),
        gallery: Array.isArray(d.gallery) ? d.gallery : []
      };
      save.disabled = true;
      const write = async function (p) {
        if (isNew) {
          p.tenant_id = S.tenant.id;
          const same = S.items.filter(function (x) { return (x.category_id || null) === (p.category_id || null); });
          p.sort = same.length;
          const r = await API.insert('items', p);
          const row = Array.isArray(r) ? r[0] : r;
          if (!row || !row.id) throw new Error('مش قادر أحفظ الصنف. اتأكد إن حسابك مربوط بالكافيه، وجرّب تحديث الصفحة.');
          return row;
        }
        await API.update('items', { id: 'eq.' + item.id }, p);
        return null;
      };
      try {
        let used = patch;
        let row = null;
        try {
          row = await write(used);
        } catch (e1) {
          const m1 = (e1 && e1.message) || '';
          // قبل تشغيل db/07_weight.sql مش موجود عمود unit — احفظ الصنف من غيره بدل ما الحفظ يفشل
          if (/unit/i.test(m1) && /column|does not exist|schema cache/i.test(m1)) {
            used = Object.assign({}, patch);
            delete used.unit;
            row = await write(used);
          } else {
            throw e1;
          }
        }
        if (optOk) {
          const iid = isNew ? (row && row.id) : item.id;
          const keep = optRows.filter(function (r) { return String(r.name || '').trim(); });
          if (iid) {
            try {
              await API.remove('item_options', { item_id: 'eq.' + iid });
              if (keep.length) {
                await API.insert('item_options', keep.map(function (r, i) {
                  return {
                    tenant_id: S.tenant.id, item_id: iid,
                    group_name: String(r.group || '').trim() || 'الحجم',
                    name: String(r.name).trim(),
                    price_delta: Number(r.delta) || 0,
                    sort: i, multi: !!r.multi
                  };
                }));
              }
            } catch (e) {
              alert('الصنف اتحفظ، بس الخيارات مش اتحفظت: ' + ((e && e.message) || '') + '\nلو الرسالة بتقول الجدول مش موجود، شغّل db/08_item_options.sql مرة واحدة.');
            }
          }
        }
        if (isNew) S.items.push(row);
        else Object.assign(item, used);
        if (used !== patch) {
          alert('الصنف اتحفظ بالقطعة. ميزة البيع بالوزن محتاجة تحديث قاعدة البيانات (db/07_weight.sql) يتشغل الأول.');
        }
        S.items = S.items.slice().sort(bySort);
        closeSheet(); renderItems(); renderStats();
      } catch (e) {
        const m = (e && e.message) || '';
        if (/plan item limit reached/i.test(m)) {
          alert('وصلت لحد الأصناف في خطتك (' + itemCap() + ' صنف). عشان تزوّد، فعّل خطة أكبر مع صاحب المنصة.');
        } else {
          alert(m || 'حصلت مشكلة.');
        }
        save.disabled = false;
      }
    };
    w.appendChild(save);
    openSheet(w);
  }

  /* ---------------- categories ---------------- */
  function renderCats() {
    const view = $('view');
    view.innerHTML = '';

    const addRow = el('div');
    addRow.style.cssText = 'display:flex;gap:8px;margin-bottom:14px';
    const inp = el('input');
    inp.placeholder = 'اسم القسم الجديد';
    inp.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);border-radius:14px;padding:12px 14px;outline:0';
    const btn = el('button', 'btn accent sm', 'إضافة');
    btn.onclick = async function () {
      const name = inp.value.trim();
      if (!name) { say('اكتب اسم القسم الأول، وبعدين اضغط إضافة.'); inp.focus(); return; }
      say('');
      btn.disabled = true;
      btn.textContent = 'بيضيف...';
      try {
        const r = await API.insert('categories', { tenant_id: S.tenant.id, name: name, sort: S.cats.length });
        const row = Array.isArray(r) ? r[0] : r;
        if (!row || !row.id) throw new Error('السيرفر رفض الإضافة من غير رسالة. اتأكد إن حسابك مربوط بالكافيه.');
        S.cats.push(row); S.cats = S.cats.slice().sort(bySort);
        inp.value = ''; renderCats(); renderStats();
      } catch (e) {
        say('مش قادر أضيف القسم: ' + (e && (e.message || e)) + (e && e.status ? ' (كود ' + e.status + ')' : ''));
      }
      btn.textContent = 'إضافة';
      btn.disabled = false;
    };
    addRow.appendChild(inp); addRow.appendChild(btn);
    view.appendChild(addRow);
    const note = el('div');
    note.style.cssText = 'color:#b3261e;font-size:13px;line-height:1.6;margin:-6px 0 10px;min-height:0';
    function say(t) { note.textContent = t || ''; }
    view.appendChild(note);

    if (!S.cats.length) {
      const p = el('p', '', 'مفيش أقسام لسه. اكتب اسم القسم فوق واضغط إضافة.');
      p.style.color = 'var(--muted)'; p.style.textAlign = 'center'; p.style.padding = '20px 0';
      view.appendChild(p);
    }

    const list = (Array.isArray(S.cats) ? S.cats : []).slice().sort(bySort);
    list.forEach(function (c, idx) {
      const n = S.items.filter(function (i) { return i.category_id === c.id; }).length;
      const row = el('div', 'irow');
      const info = el('div', 'info');
      info.appendChild(el('b', '', c.name));
      info.appendChild(el('span', '', n + ' صنف'));
      row.appendChild(info);
      const acts = el('div', 'acts');
      const up = el('button', 'mini'); up.innerHTML = ICO.up; up.disabled = idx === 0;
      up.onclick = function () { moveCat(list, idx, -1); };
      const dn = el('button', 'mini'); dn.innerHTML = ICO.down; dn.disabled = idx === list.length - 1;
      dn.onclick = function () { moveCat(list, idx, 1); };
      const ed = el('button', 'mini'); ed.innerHTML = ICO.pencil;
      ed.onclick = async function () {
        const v = prompt('اسم القسم', c.name);
        if (!v || v.trim() === c.name) return;
        try { await API.update('categories', { id: 'eq.' + c.id }, { name: v.trim() }); c.name = v.trim(); renderCats(); }
        catch (e) { alert(e.message); }
      };
      const del = el('button', 'mini danger'); del.innerHTML = ICO.trash;
      del.onclick = async function () {
        if (!confirm('تحذف قسم "' + c.name + '"؟ الأصناف هتفضل موجودة من غير قسم.')) return;
        try {
          await API.remove('categories', { id: 'eq.' + c.id });
          S.cats = S.cats.filter(function (x) { return x.id !== c.id; });
          renderCats(); renderStats();
        } catch (e) { alert(e.message); }
      };
      acts.appendChild(up); acts.appendChild(dn); acts.appendChild(ed); acts.appendChild(del);
      row.appendChild(acts);
      view.appendChild(row);
    });
  }

  async function moveCat(list, idx, dir) {
    const arr = list.slice();
    const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    const t = arr[idx]; arr[idx] = arr[j]; arr[j] = t;
    try {
      for (let k = 0; k < arr.length; k++) {
        if (Number(arr[k].sort) !== k) await API.update('categories', { id: 'eq.' + arr[k].id }, { sort: k });
        arr[k].sort = k;
      }
      S.cats = arr;
      renderCats();
    } catch (e) { alert(e.message); }
  }

  /* ---------------- offers ---------------- */
  function offersSorted() {
    return (Array.isArray(S.offers) ? S.offers : []).slice().sort(function (a, b) {
      return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
    });
  }

  function renderOffers() {
    const view = $('view');
    view.innerHTML = '';

    const top = el('div');
    top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px';
    const hint = el('span', '', 'العروض بتظهر في أول المنيو للعميل.');
    hint.style.cssText = 'font-size:12px;color:var(--muted)';
    const add = el('button', 'btn accent sm', 'عرض جديد');
    add.onclick = function () { offerForm(null); };
    top.appendChild(hint); top.appendChild(add);
    view.appendChild(top);

    const list = offersSorted();
    if (!list.length) {
      const p = el('p', '', 'مفيش عروض لسه. اضغط «عرض جديد» تضيف أول عرض.');
      p.style.cssText = 'color:var(--muted);text-align:center;padding:20px 0';
      view.appendChild(p);
    }

    list.forEach(function (o, idx) {
      const row = el('div', 'irow');
      const th = el('div', 'thumb');
      if (o.image_url) { const im = el('img'); im.src = o.image_url; th.appendChild(im); }
      else th.innerHTML = ICO.cup;
      row.appendChild(th);

      const info = el('div', 'info');
      const b = el('b', '', o.title);
      if (o.is_active === false) b.style.color = 'var(--muted)';
      info.appendChild(b);
      const before = Number(o.price_before) || 0;
      const after = Number(o.price_after) || 0;
      info.appendChild(el('span', '', before > after ? money(before) + ' ← ' + money(after) : money(after)));
      row.appendChild(info);

      row.appendChild(switchEl(o.is_active !== false, async function (on) {
        try { await API.update('offers', { id: 'eq.' + o.id }, { is_active: on }); o.is_active = on; }
        catch (e) { alert(e.message); }
      }));

      const acts = el('div', 'acts acts2');
      const up = el('button', 'mini'); up.innerHTML = ICO.up; up.disabled = idx === 0;
      up.onclick = function () { moveOffer(idx, -1); };
      const dn = el('button', 'mini'); dn.innerHTML = ICO.down; dn.disabled = idx === list.length - 1;
      dn.onclick = function () { moveOffer(idx, 1); };
      const ed = el('button', 'mini'); ed.innerHTML = ICO.pencil;
      ed.onclick = function () { offerForm(o); };
      const del = el('button', 'mini danger'); del.innerHTML = ICO.trash;
      del.onclick = async function () {
        if (!confirm('تحذف عرض "' + o.title + '"؟')) return;
        try {
          await API.remove('offers', { id: 'eq.' + o.id });
          S.offers = S.offers.filter(function (x) { return x.id !== o.id; });
          renderOffers();
        } catch (e) { alert(e.message); }
      };
      acts.appendChild(up); acts.appendChild(dn); acts.appendChild(ed); acts.appendChild(del);
      row.appendChild(acts);
      view.appendChild(row);
    });
  }

  async function moveOffer(idx, dir) {
    const arr = offersSorted();
    const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    const t = arr[idx]; arr[idx] = arr[j]; arr[j] = t;
    try {
      for (let k = 0; k < arr.length; k++) {
        if (Number(arr[k].sort_order) !== k) await API.update('offers', { id: 'eq.' + arr[k].id }, { sort_order: k });
        arr[k].sort_order = k;
      }
      S.offers = arr;
      renderOffers();
    } catch (e) { alert(e.message); }
  }

  function offerForm(o) {
    const isNew = !o;
    const d = Object.assign({ title: '', description: '', price_before: '', price_after: '', image_url: null, is_active: true }, o || {});
    const w = el('div');
    w.appendChild(sheetHead(isNew ? 'عرض جديد' : 'تعديل العرض'));

    const up = el('div', 'upload');
    const pick = IMGPICK.mount({
      host: up,
      tenantId: S.tenant.id,
      get: function () { return d.image_url; },
      set: function (v) { d.image_url = v; },
      emptyIcon: ICO.cup,
      camIcon: ICO.cam,
      label: 'صورة العرض',
      onError: function (m) { alert(m); },
      onPick: function () { rmImg.style.display = d.image_url ? '' : 'none'; }
    });
    const rmImg = el('button', 'btn sm', 'مسح الصورة');
    rmImg.style.cssText = 'width:100%;margin-top:8px;background:transparent;color:var(--red);font-weight:800';
    rmImg.onclick = function () {
      d.image_url = null;
      rmImg.style.display = 'none';
      pick.paint();
    };
    if (!d.image_url) rmImg.style.display = 'none';
    w.appendChild(up); w.appendChild(pick.wrap); w.appendChild(rmImg);

    const f1 = el('div', 'field'); f1.appendChild(el('label', '', 'عنوان العرض'));
    const tIn = el('input'); tIn.value = d.title || ''; tIn.placeholder = 'مثلاً: كومبو الصبح';
    tIn.oninput = function () { d.title = tIn.value; };
    f1.appendChild(tIn); w.appendChild(f1);

    const two = el('div', 'two');
    const f2 = el('div', 'field'); f2.appendChild(el('label', '', 'السعر قبل (ج.م)'));
    const bIn = el('input'); bIn.type = 'number'; bIn.inputMode = 'decimal'; bIn.step = '0.5'; bIn.value = d.price_before;
    bIn.oninput = function () { d.price_before = bIn.value; };
    f2.appendChild(bIn); two.appendChild(f2);
    const f3 = el('div', 'field'); f3.appendChild(el('label', '', 'السعر بعد (ج.م)'));
    const aIn = el('input'); aIn.type = 'number'; aIn.inputMode = 'decimal'; aIn.step = '0.5'; aIn.value = d.price_after;
    aIn.oninput = function () { d.price_after = aIn.value; };
    f3.appendChild(aIn); two.appendChild(f3);
    w.appendChild(two);

    const f4 = el('div', 'field'); f4.appendChild(el('label', '', 'وصف قصير'));
    const dIn = el('textarea'); dIn.value = d.description || ''; dIn.placeholder = 'لاتيه + كرواسون بسعر واحد';
    dIn.oninput = function () { d.description = dIn.value; };
    f4.appendChild(dIn); w.appendChild(f4);

    w.appendChild(el('div', 'sep'));
    const rowA = el('div', 'row');
    rowA.appendChild(el('b', '', 'العرض شغال'));
    rowA.appendChild(switchEl(d.is_active !== false, function (on) { d.is_active = on; }));
    w.appendChild(rowA);

    const save = el('button', 'btn accent');
    save.style.cssText = 'width:100%;margin-top:14px';
    save.textContent = isNew ? 'حفظ العرض' : 'حفظ التعديل';
    save.onclick = async function () {
      if (!String(d.title || '').trim()) { alert('اكتب عنوان العرض'); return; }
      const patch = {
        title: String(d.title).trim(),
        description: d.description || null,
        price_before: d.price_before === '' || d.price_before === null ? null : Number(d.price_before),
        price_after: Number(d.price_after) || 0,
        image_url: d.image_url || null,
        is_active: d.is_active !== false
      };
      save.disabled = true;
      try {
        if (isNew) {
          patch.tenant_id = S.tenant.id;
          patch.sort_order = (S.offers || []).length;
          const r = await API.insert('offers', patch);
          const row = Array.isArray(r) ? r[0] : r;
          if (!row || !row.id) throw new Error('مش قادر أحفظ العرض. اتأكد إن ملف offers.sql اتشغّل.');
          S.offers.push(row);
        } else {
          await API.update('offers', { id: 'eq.' + o.id }, patch);
          Object.assign(o, patch);
        }
        closeSheet(); renderOffers();
      } catch (e) { alert(e.message); save.disabled = false; }
    };
    w.appendChild(save);
    openSheet(w);
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    const view = $('view');
    view.innerHTML = '';
    S.draft = {
      name: S.tenant.name || '',
      langs: Array.isArray(S.tenant.menu_langs) ? S.tenant.menu_langs.slice() : ['ar'],
      cover_enabled: S.tenant.cover_enabled === true,
      cover_qr: S.tenant.cover_qr === true,
      cover_photo: S.tenant.cover_photo || '',
      tagline: S.tenant.tagline || '',
      is_open: S.tenant.is_open !== false,
      social_instagram: S.tenant.social_instagram || '',
      social_facebook: S.tenant.social_facebook || '',
      social_tiktok: S.tenant.social_tiktok || '',
      theme: S.tenant.theme || 'caramel',
      brand_color: S.tenant.brand_color || '',
      ordering_enabled: S.tenant.ordering_enabled !== false,
      phone: S.tenant.phone || '',
      whatsapp: S.tenant.whatsapp || '',
      address: S.tenant.address || '',
      logo_url: S.tenant.logo_url || '',
      tables: S.tables.length || 6,
      order_mode: S.tenant.order_mode || 'whatsapp'
    };

    if (S.sub) {
      view.appendChild(el('h2', '', 'الخطة والاشتراك')).style.cssText = 'font-size:17px;margin:4px 0 10px';
      const card = el('div', 'plancard');
      const s = S.sub;
      const planName = s.is_demo ? 'حساب تجريبي' : (s.plan === 'basic' ? (PLAN.name || 'الأساسية') : 'تجربة مجانية');
      const stateText = s.is_demo ? 'ديمو'
        : s.status === 'active' ? 'شغّال'
        : s.status === 'trial' ? (s.days_left > 0 ? 'تجربة — فاضل ' + s.days_left + ' يوم' : 'التجربة خلصت')
        : s.status === 'past_due' ? 'متأخر'
        : 'متوقف';
      const menuText = s.menu_live
        ? (arDate(s.menu_live_until) ? 'شغّال للزوار لحد ' + arDate(s.menu_live_until) : 'شغّال للزوار')
        : 'واقف للزوار';
      [['الخطة', planName],
       ['الحالة', stateText],
       ['نهاية التجربة', arDate(s.trial_ends_at) || '—'],
       ['مدفوع لحد', arDate(s.paid_until) || '—'],
       ['الأصناف', capIsLimited() ? ((s.items_used || 0) + ' من ' + itemCap()) : ((s.items_used || 0) + ' · بلا حد')],
       ['الفروع', (s.branches || 1) + ' من ' + ((s.max_branches) || PLAN.maxBranches)],
       ['المنيو', menuText]].forEach(function (r) {
        const row = el('div', 'prow');
        row.appendChild(el('span', '', r[0]));
        row.appendChild(el('b', '', r[1]));
        card.appendChild(row);
      });
      view.appendChild(card);
      const hint = el('p', '', 'لترقية الخطة أو تمديد الاشتراك، كلم صاحب المنصة. لو الاشتراك وقف، المنيو بيفضل شغّال للزوار ' + PLAN.graceDays + ' أيام وبعدها بيقف.');
      hint.style.cssText = 'color:var(--muted);font-size:12.5px;margin:8px 2px 0;line-height:1.8';
      view.appendChild(hint);
    }

    view.appendChild(el('h2', '', 'بيانات الكافيه')).style.cssText = 'font-size:17px;margin:4px 0 10px';
    const nf = el('div', 'field');
    nf.appendChild(el('label', '', 'اسم الكافيه'));
    const nIn = el('input');
    nIn.value = S.draft.name;
    nIn.placeholder = 'كافيه سمايل';
    nIn.oninput = function () { S.draft.name = nIn.value; };
    nf.appendChild(nIn);
    view.appendChild(nf);

    const langF = el('div', 'field');
    langF.appendChild(el('label', '', 'لغات المنيو'));
    const langRow = el('div', 'seg');
    [['ar', 'عربي'], ['en', 'إنجليزي']].forEach(function (l) {
      const on = S.draft.langs.indexOf(l[0]) > -1;
      const b = el('button', on ? 'on' : '', l[1]);
      b.onclick = function () {
        const i = S.draft.langs.indexOf(l[0]);
        if (i > -1) {
          if (S.draft.langs.length === 1) { alert('المنيو لازم يفضل بلغة واحدة على الأقل.'); return; }
          S.draft.langs.splice(i, 1); b.classList.remove('on');
        } else { S.draft.langs.push(l[0]); b.classList.add('on'); }
      };
      langRow.appendChild(b);
    });
    langF.appendChild(langRow);
    const langHint = el('p', '', 'لو ضفت إنجليزي، العميل بيلاقي زرار EN في المنيو ويبدّل. الأسامي الإنجليزية بتتكتب من خانة الصنف (الاسم الإنجليزي).');
    langHint.style.cssText = 'color:var(--muted);font-size:11.5px;margin:6px 2px 0;line-height:1.7';
    langF.appendChild(langHint);
    view.appendChild(langF);

    view.appendChild(el('h2', '', 'الغلاف والبانر')).style.cssText = 'font-size:17px;margin:18px 0 10px';

    const cvRow = el('div', 'row');
    cvRow.appendChild(el('b', '', 'غلاف قبل المنيو'));
    cvRow.appendChild(switchEl(S.draft.cover_enabled, function (on) { S.draft.cover_enabled = on; }));
    view.appendChild(cvRow);
    const cvHint = el('p', '', 'الغلاف شاشة فيها صورة الكافيه ولوجو واسمه وأزرار المنيو/واتساب/التواصل. العميل بيدوس «المنيو» ويدخل. مقفول افتراضيًا.');
    cvHint.style.cssText = 'color:var(--muted);font-size:11.5px;margin:2px 2px 10px;line-height:1.7';
    view.appendChild(cvHint);

    const bp = el('div', 'field');
    bp.appendChild(el('label', '', 'صورة الغلاف / البانر'));
    const bbox = el('div', 'upload');
    const pickCover = IMGPICK.mount({
      host: bbox,
      tenantId: S.tenant.id,
      get: function () { return S.draft.cover_photo; },
      set: function (v) { S.draft.cover_photo = v; },
      emptyIcon: ICO.cam,
      camIcon: ICO.cam,
      label: 'صورة المكان',
      onError: function (m) { alert(m); }
    });
    bp.appendChild(bbox); bp.appendChild(pickCover.wrap);
    const bpNote = el('p', '', 'لو سيبتها فاضية، بنستخدم أول صورة من أصنافك كبانر.');
    bpNote.style.cssText = 'color:var(--muted);font-size:11.5px;margin:4px 2px 0';
    bp.appendChild(bpNote);
    view.appendChild(bp);

    const qrRow = el('div', 'row');
    qrRow.appendChild(el('b', '', 'QR على الغلاف'));
    qrRow.appendChild(switchEl(S.draft.cover_qr, function (on) { S.draft.cover_qr = on; }));
    view.appendChild(qrRow);
    const qrHint = el('p', '', 'بيحط كود QR صغير تحت أزرار الغلاف — كود الترابيزة لو العميل دخل بكود الترابيزة، وإلا كود المنيو العام. نفس مولّد الأكواد بتاع تبويب الترابيزات.');
    qrHint.style.cssText = 'color:var(--muted);font-size:11.5px;margin:2px 2px 12px;line-height:1.7';
    view.appendChild(qrHint);

    const tg = el('div', 'field');
    tg.appendChild(el('label', '', 'جملة قصيرة تحت الاسم'));
    const tgIn = el('input');
    tgIn.value = S.draft.tagline;
    tgIn.placeholder = 'قهوة مختصة · حلويات طازة';
    tgIn.oninput = function () { S.draft.tagline = tgIn.value; };
    tg.appendChild(tgIn);
    view.appendChild(tg);

    const opRow = el('div', 'row');
    opRow.appendChild(el('b', '', 'الكافيه مفتوح'));
    opRow.appendChild(switchEl(S.draft.is_open, function (on) { S.draft.is_open = on; }));
    view.appendChild(opRow);
    const opHint = el('p', '', 'بيظهر على المنيو «مفتوح» أو «مقفول». لو مقفول، المنيو بيفضل شغال بس البانر بيقول مقفول.');
    opHint.style.cssText = 'color:var(--muted);font-size:11.5px;margin:2px 2px 12px;line-height:1.7';
    view.appendChild(opHint);

    const socTitle = el('p', '', 'سوشيال (بيظهر في الغلاف)');
    socTitle.style.cssText = 'font-weight:700;font-size:13px;margin:6px 2px 6px';
    view.appendChild(socTitle);
    [['social_instagram', 'انستجرام', 'https://instagram.com/...'],
     ['social_facebook', 'فيسبوك', 'https://facebook.com/...'],
     ['social_tiktok', 'تيك توك', 'https://tiktok.com/@...']].forEach(function (f) {
      const box = el('div', 'field');
      box.appendChild(el('label', '', f[1]));
      const i = el('input');
      i.dir = 'ltr'; i.value = S.draft[f[0]]; i.placeholder = f[2];
      i.oninput = function () { S.draft[f[0]] = i.value; };
      box.appendChild(i);
      view.appendChild(box);
    });

    view.appendChild(el('h2', '', 'شكل المنيو')).style.cssText = 'font-size:17px;margin:18px 0 10px';

    const grid = el('div', 'themes');
    THEME.list.forEach(function (t) {
      const b = el('button', 'theme' + (S.draft.theme === t.id && !S.draft.brand_color ? ' on' : ''));
      const pv = el('div', 'prev');
      pv.style.background = t.bg;
      const head = el('div');
      head.style.cssText = 'position:absolute;inset:0 0 auto 0;height:22px;background:' + t.p + ';border-radius:10px 10px 0 0';
      pv.style.position = 'relative';
      pv.appendChild(head);
      const bar1 = el('b'); bar1.style.background = t.p; pv.appendChild(bar1);
      const dot = el('i'); dot.style.background = t.a; pv.appendChild(dot);
      b.appendChild(pv);
      b.appendChild(el('span', '', t.name));
      b.onclick = function () {
        S.draft.theme = t.id;
        S.draft.brand_color = '';
        renderSettings();
        THEME.apply(t.id, '');
      };
      grid.appendChild(b);
    });
    view.appendChild(grid);

    const cf = el('div', 'field');
    cf.appendChild(el('label', '', 'لون مخصص (يغلب السمة)'));
    const crow = el('div', 'colorrow');
    const ci = el('input'); ci.type = 'color'; ci.value = S.draft.brand_color || THEME.palette(S.draft.theme, '').primary;
    const sp = el('span', 'mono', S.draft.brand_color || 'مفيش');
    ci.oninput = function () { S.draft.brand_color = ci.value; sp.textContent = ci.value; THEME.apply(S.draft.theme, ci.value); };
    const clr = el('button', 'mini');
    clr.innerHTML = ICO.close;
    clr.onclick = function () { S.draft.brand_color = ''; renderSettings(); THEME.apply(S.draft.theme, ''); };
    crow.appendChild(ci); crow.appendChild(sp); crow.appendChild(clr);
    cf.appendChild(crow);
    view.appendChild(cf);

    view.appendChild(el('h2', '', 'الطلب')).style.cssText = 'font-size:17px;margin:18px 0 10px';
    const HINTS = {
      inapp: 'العميل بيطلب من المنيو، والطلب بيوصل هنا في «الطلبات» على طول، ومش محتاج واتساب.',
      whatsapp: 'العميل بيجهّز السلة وبعدها بتبعت رسالة واتساب للكافيه برقم الترابيزة.',
      off: 'مفيش سلة ولا أزرار طلب في المنيو، بس الصور والأسعار وزرار الاتصال.'
    };
    const seg = el('div', 'seg');
    [['inapp', 'الطلب من المنيو'], ['whatsapp', 'واتساب'], ['off', 'تصفح بس']].forEach(function (m) {
      const cur = S.draft.ordering_enabled === false ? 'off' : (S.draft.order_mode || 'whatsapp');
      const b = el('button', cur === m[0] ? 'on' : '', m[1]);
      b.onclick = function () {
        S.draft.order_mode = m[0] === 'off' ? 'inapp' : m[0];
        S.draft.ordering_enabled = m[0] !== 'off';
        Array.prototype.forEach.call(seg.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        hint.textContent = HINTS[m[0]];
      };
      seg.appendChild(b);
    });
    view.appendChild(seg);
    const curMode = S.draft.ordering_enabled === false ? 'off' : (S.draft.order_mode || 'whatsapp');
    const hint = el('p', '', HINTS[curMode]);
    hint.style.cssText = 'color:var(--muted);font-size:12.5px;margin:8px 2px 0;line-height:1.7';
    view.appendChild(hint);

    view.appendChild(el('h2', '', 'بيانات الكافيه')).style.cssText = 'font-size:17px;margin:18px 0 10px';

    const lg = el('div', 'field');
    lg.appendChild(el('label', '', 'اللوجو'));
    const lbox = el('div', 'upload');
    const pickLogo = IMGPICK.mount({
      host: lbox,
      tenantId: S.tenant.id,
      get: function () { return S.draft.logo_url; },
      set: function (v) { S.draft.logo_url = v; },
      emptyIcon: '',
      camIcon: ICO.cam,
      label: 'تغيير',
      onError: function (m) { alert(m); }
    });
    lg.appendChild(lbox); lg.appendChild(pickLogo.wrap);
    view.appendChild(lg);

    [['phone', 'تليفون', '01000000000'], ['whatsapp', 'واتساب', '201000000000'], ['address', 'العنوان', 'القاهرة الجديدة']].forEach(function (f) {
      const box = el('div', 'field');
      box.appendChild(el('label', '', f[1]));
      const i = el('input'); i.value = S.draft[f[0]]; i.placeholder = f[2];
      i.oninput = function () { S.draft[f[0]] = i.value; };
      box.appendChild(i);
      view.appendChild(box);
    });

    view.appendChild(el('h2', '', 'الترابيزات')).style.cssText = 'font-size:17px;margin:18px 0 10px';
    const tf = el('div', 'field');
    const tcount = el('p', '', 'عندك ' + (S.tables.length || 0) + ' ترابيزة، ولكل واحدة كيو ار بلينك لوحدها.');
    tcount.style.cssText = 'color:var(--muted);font-size:12.5px;margin:0 2px 8px;line-height:1.8';
    tf.appendChild(tcount);
    const tgo = el('button', 'btn sm', 'إدارة الترابيزات والكيو ار');
    tgo.style.cssText = 'width:100%;background:var(--sand);color:var(--primary);font-weight:800';
    tgo.onclick = function () { switchTab('tables'); };
    tf.appendChild(tgo);
    view.appendChild(tf);

    view.appendChild(el('h2', '', 'لينك المنيو')).style.cssText = 'font-size:17px;margin:18px 0 10px';
    const mf = el('div', 'field');
    const murl = (window.CFG && CFG.menuUrl) ? CFG.menuUrl(S.tenant.slug) : new URL('menu.html?c=' + S.tenant.slug, location.href).toString();
    const mrow = el('div');
    mrow.style.cssText = 'display:flex;gap:8px;align-items:center';
    const mIn = el('input');
    mIn.value = murl; mIn.dir = 'ltr'; mIn.readOnly = true;
    mIn.style.cssText = 'flex:1;font-size:12.5px';
    const cp = el('button', 'btn accent sm', 'نسخ');
    cp.onclick = async function () {
      try { await navigator.clipboard.writeText(murl); }
      catch (e) { mIn.select(); try { document.execCommand('copy'); } catch (e2) { } }
      cp.textContent = 'اتنسخ';
      setTimeout(function () { cp.textContent = 'نسخ'; }, 1500);
    };
    mrow.appendChild(mIn); mrow.appendChild(cp);
    mf.appendChild(mrow);
    const mh = el('p', '', 'ده لينك المنيو من غير رقم ترابيزة. الكيو ار لكل ترابيزة بيتطبع من تاب «الترابيزات».');
    mh.style.cssText = 'color:var(--muted);font-size:12.5px;margin:6px 2px 0';
    mf.appendChild(mh);
    view.appendChild(mf);

    view.appendChild(el('h2', '', 'رقم الموبايل للدخول')).style.cssText = 'font-size:17px;margin:18px 0 10px';
    const pf = el('div', 'field');
    pf.appendChild(el('label', '', 'رقم الموبايل'));
    const pIn = el('input');
    pIn.type = 'tel'; pIn.dir = 'ltr'; pIn.placeholder = '01012345678'; pIn.inputMode = 'tel';
    pIn.value = (S.profile && S.profile.phone) || '';
    pf.appendChild(pIn);
    const pnh = el('p', '', 'لو حطيت رقمك هنا تقدر تدخل بيه بدل الإيميل. اكتبه بالشكل 01012345678.');
    pnh.style.cssText = 'color:var(--muted);font-size:12.5px;margin:6px 2px 0';
    pf.appendChild(pnh);
    const pb = el('button', 'btn sm', 'حفظ الرقم');
    pb.style.cssText = 'width:100%;margin-top:8px;background:var(--sand);color:var(--primary);font-weight:800';
    pb.onclick = async function () {
      pb.disabled = true;
      try {
        await API.rpc('set_my_phone', { p_phone: pIn.value });
        if (S.profile) S.profile.phone = pIn.value;
        alert('الرقم اتحفظ. تقدر تدخل بيه من دلوقتي.');
      } catch (e) {
        const m = (e && e.message) || '';
        if (/phone already registered/i.test(m)) alert('الرقم ده مستخدم في حساب تاني.');
        else if (/phone invalid/i.test(m)) alert('الرقم مش صح. اكتبه بالشكل 01012345678.');
        else alert(m || 'حصلت مشكلة.');
      }
      pb.disabled = false;
    };
    pf.appendChild(pb);
    view.appendChild(pf);

    const save = el('button', 'btn accent');
    save.style.cssText = 'width:100%;margin:16px 0 8px';
    save.textContent = 'حفظ الإعدادات';
    save.onclick = async function () {
      save.disabled = true;
      const patch = {
        name: (S.draft.name || '').trim() || S.tenant.name,
        menu_langs: (S.draft.langs && S.draft.langs.length) ? S.draft.langs : ['ar'],
        cover_enabled: !!S.draft.cover_enabled,
        cover_qr: !!S.draft.cover_qr,
        cover_photo: S.draft.cover_photo || null,
        tagline: (S.draft.tagline || '').trim() || null,
        is_open: S.draft.is_open !== false,
        social_instagram: (S.draft.social_instagram || '').trim() || null,
        social_facebook: (S.draft.social_facebook || '').trim() || null,
        social_tiktok: (S.draft.social_tiktok || '').trim() || null,
        theme: S.draft.theme,
        brand_color: S.draft.brand_color || null,
        ordering_enabled: !!S.draft.ordering_enabled,
        order_mode: S.draft.ordering_enabled === false ? (S.tenant.order_mode || 'whatsapp') : (S.draft.order_mode || 'whatsapp'),
        phone: S.draft.phone || null,
        whatsapp: S.draft.whatsapp || null,
        address: S.draft.address || null,
        logo_url: S.draft.logo_url || null
      };
      try {
        try {
          await API.update('tenants', { id: 'eq.' + S.tenant.id }, patch);
        } catch (e1) {
          const m = (e1 && e1.message) || '';
          if (/menu_langs|cover_|tagline|is_open|social_/i.test(m)) {
            const p2 = Object.assign({}, patch);
            ['menu_langs', 'cover_enabled', 'cover_qr', 'cover_photo', 'tagline', 'is_open', 'social_instagram', 'social_facebook', 'social_tiktok'].forEach(function (k) { delete p2[k]; });
            await API.update('tenants', { id: 'eq.' + S.tenant.id }, p2);
            alert('اتحفظ. الغلاف والبانر محتاجين ملف db/12_menu_cover.sql يتشغّل الأول عشان يشتغلوا.');
          } else { throw e1; }
        }
        Object.assign(S.tenant, patch);
        THEME.apply(S.tenant.theme, S.tenant.brand_color);
        alert('اتحفظ.');
      } catch (e) { alert(e.message); }
      save.disabled = false;
    };
    view.appendChild(save);

    const ver = el('p', '', 'إصدار: ' + ((window.CFG && CFG.build) || '—'));
    ver.style.cssText = 'text-align:center;color:var(--muted);font-size:11.5px;margin:6px 0 2px';
    view.appendChild(ver);
  }


  /* ---------------- استيراد أصناف بالجملة ---------------- */
  /* قاموس عربي → إنجليزي. البحث بالعربي على أرشيف الصور بيرجّع صور عشوائية (طير على حلة، خزنة، كيكة
     بدل الفطير)، فبندوّر بالإنجليزي وبعدين نفلتر: لازم كلمة البحث الأساسية تكون في عنوان الصورة
     أو الوسوم، ومفيش كلمة ممنوعة. لو مفيش صورة نضيفة → الصنف يستورد من غير صورة، أحسن من صورة غلط. */
  var IMP_DICT = [
  ['قهوة تركي', 'turkish coffee'], ['قهوة فرنساوي', 'french coffee'], ['قهوة سادة', 'black coffee'],
  ['اسبريسو دوبل', 'espresso'], ['إسبريسو دوبل', 'espresso'], ['اسبريسو سنجل', 'espresso'],
  ['إسبريسو سنجل', 'espresso'], ['اسبريسو', 'espresso'], ['إسبريسو', 'espresso'],
  ['لاتيه', 'latte'], ['كابتشينو', 'cappuccino'], ['فلات وايت', 'flat white'], ['كورتادو', 'cortado'],
  ['امريكانو', 'americano'], ['أمريكانو', 'americano'], ['موكا', 'mocha latte'],
  ['هوت شوكليت', 'hot chocolate'], ['شوكولاتة ساخنة', 'hot chocolate'], ['شوكولاته ساخنة', 'hot chocolate'],
  ['نسكافيه بالحليب', 'instant coffee'], ['نسكافيه', 'instant coffee'],
  ['شاي بالنعناع', 'mint tea'], ['شاي اخضر', 'green tea'], ['شاي أخضر', 'green tea'], ['شاي', 'tea'],
  ['كركديه', 'hibiscus tea'], ['سحلب', 'sahlab'], ['حليب بالقرفة', 'milk cinnamon'],
  ['قهوة', 'coffee'], ['تركي', 'turkish coffee'],
  ['آيس كراميل ماكياتو', 'iced caramel macchiato'], ['ايس كراميل ماكياتو', 'iced caramel macchiato'],
  ['آيس كراميل', 'iced caramel latte'], ['ايس كراميل', 'iced caramel latte'],
  ['آيس سبانيش', 'iced spanish latte'], ['ايس سبانيش', 'iced spanish latte'],
  ['آيس لاتيه', 'iced latte'], ['ايس لاتيه', 'iced latte'], ['كولد برو', 'cold brew'],
  ['فرابيه كراميل', 'caramel frappe'], ['فرابيه', 'frappe coffee'],
  ['موهيتو', 'mojito'], ['ليمون بالنعناع', 'lemon mint juice'], ['عصير ليمون', 'lemonade'],
  ['عصير برتقال', 'orange juice'], ['برتقال', 'orange juice'], ['عصير مانجو', 'mango juice'],
  ['مانجو', 'mango juice'], ['عصير فراولة', 'strawberry juice'], ['فراولة', 'strawberry juice'],
  ['عصير جوافة', 'guava juice'], ['جوافة', 'guava juice'], ['عصير', 'juice'],
  ['مياه معدنية', 'bottle of water'], ['مياه', 'bottle of water'], ['ماء', 'bottle of water'],
  ['كولا', 'cola glass'], ['بيبسي', 'cola glass'], ['سفن', 'lemon soda'], ['مشروب غازي', 'soft drink'],
  ['ميلك شيك', 'milkshake'], ['سموذي', 'smoothie'], ['آيس تي', 'iced tea'], ['ايس تي', 'iced tea'],
  ['فطير مشلتت', 'egyptian feteer meshaltet'], ['فطير', 'egyptian pie'],
  ['كرواسون جبنة', 'cheese croissant'], ['كرواسون ساده', 'croissant'], ['كرواسون', 'croissant'],
  ['توست حلومي', 'halloumi toast'], ['توست', 'toast bread'],
  ['اومليت', 'omelette'], ['أومليت', 'omelette'], ['بيض', 'scrambled eggs'],
  ['بان كيك عسل', 'pancakes honey'], ['بان كيك', 'pancakes'], ['وافل', 'waffle'],
  ['فول', 'fava beans'], ['طعمية', 'falafel'], ['فلافل', 'falafel'], ['كشري', 'koshari'],
  ['شكشوكة', 'shakshuka'], ['بسطرمة', 'pastirma'], ['حواوشي', 'hawawshi'],
  ['كلوب ساندويتش', 'club sandwich'], ['كلوب', 'club sandwich'], ['ساندويتش', 'sandwich'],
  ['ساندوتش', 'sandwich'], ['برجر', 'burger'], ['بيتزا', 'pizza'], ['شاورما', 'shawarma'],
  ['كبدة', 'liver sandwich'], ['حمص', 'hummus'], ['متبل', 'mutabbal'], ['بابا غنوج', 'baba ghanoush'],
  ['مكرونة', 'pasta'], ['باستا', 'pasta'], ['سلطة', 'salad'], ['بطاطس', 'french fries'],
  ['فرايز', 'french fries'], ['شوربة', 'soup'], ['فراخ', 'grilled chicken'], ['دجاج', 'grilled chicken'],
  ['لحمة', 'beef steak'], ['ستيك', 'beef steak'], ['سمك', 'grilled fish'], ['رز', 'rice plate'],
  ['جبنة', 'cheese plate'],
  ['تشيز كيك', 'cheesecake'], ['براوني', 'brownie'], ['تيراميسو', 'tiramisu'],
  ['كوكيز شوكولاتة', 'chocolate cookies'], ['كوكيز', 'cookies'], ['بسبوسة', 'basbousa'],
  ['كنافة', 'kunafa'], ['ام علي', 'om ali dessert'], ['أم علي', 'om ali dessert'],
  ['مهلبية', 'muhallebi'], ['كريم كراميل', 'creme caramel'], ['دونات', 'donut'],
  ['كيك شوكولاتة', 'chocolate cake'], ['كيك', 'cake'], ['آيس كريم', 'ice cream'],
  ['ايس كريم', 'ice cream'], ['جيلاتي', 'gelato'], ['موس شوكولاتة', 'chocolate mousse'],
  ['وافل بالشوكولاتة', 'chocolate waffle'], ['بيتيفور', 'petit four'], ['لقمة القاضي', 'luqaimat'],
  ['زلابية', 'jalebi'], ['بسكويت', 'cookies'], ['حلويات شرقية', 'oriental sweets'],
  ['فواكه', 'fruit plate'], ['مكسرات', 'nuts']
  ].sort(function (a, b) { return b[0].length - a[0].length; });

  /* بدائل لما المصدر ملقاش صورة بكلمة البحث الأصلية */
  var IMP_FALLBACK = {
    'iced caramel macchiato': ['iced coffee'],
    'halloumi toast': ['cheese toast'],
    'egyptian feteer meshaltet': [],
    'basbousa': ['semolina cake']
  };

  var IMP_STOP = { with: 1, and: 1, the: 1, a: 1, an: 1, of: 1, on: 1, in: 1 };
  var IMP_DENY = ['camera', 'church', 'building', 'museum', 'statue', 'map', 'logo', 'chart', 'book', 'painting',
    'portrait', 'car ', 'train', 'plane', 'aircraft', 'coin', 'stamp', 'poster', 'monument', 'castle', 'bridge',
    'road', 'street', 'flower', 'bird', 'animal', 'dog', 'cat ', 'empty', 'shelf', 'shelves', 'shop', 'store',
    'warehouse', 'factory', 'pallet', 'crate', 'stack', 'delivery', 'truck', 'van ', 'market', 'vending',
    'advertisement', 'packaging', 'wrapper', 'drawing', 'sketch', 'illustration', 'cartoon', 'wallpaper',
    'interior', 'room', 'kodak', 'hawkeye', 'vintage camera', 'quest', 'prison', 'team', 'group', 'students',
    'people', 'crowd', 'protest', 'ceremony', 'festival', 'award', 'meeting', 'conference', 'woman', 'man ',
    'girl', 'boy', 'child', 'soldier', 'military', 'police', 'temple', 'mosque', 'cemetery', 'grave', 'sculpture',
    'banknote', 'diagram', 'screenshot', 'drinking', 'thirsty', 'holding', 'hand', 'finger', 'sip', 'fountain',, 'banner', 'billboard', 'sign ', 'rose', 'plant', 'leaf', 'tree',
    'garden', 'sky', 'sunset', 'beach', 'mountain', 'river', 'forest', 'wall', 'door', 'window', 'chair'];
  var IMP_ANCHOR = ['coffee', 'cake', 'tea', 'juice', 'drink', 'food', 'dish', 'dessert', 'bread', 'pastry',
    'sandwich', 'burger', 'pizza', 'salad', 'soup', 'rice', 'chicken', 'meat', 'fish', 'water', 'milk',
    'chocolate', 'cheese', 'egg', 'croissant', 'pancake', 'waffle', 'ice cream', 'cookie', 'brownie',
    'cheesecake', 'tiramisu', 'mojito', 'latte', 'cappuccino', 'espresso', 'smoothie', 'shake', 'fries',
    'falafel', 'koshari', 'basbousa', 'kunafa', 'donut', 'pie', 'toast', 'omelette', 'hummus', 'shawarma',
    'macchiato', 'frappe', 'brew', 'lemonade', 'mint', 'cola', 'soda'];

  function impQuery(name, cat) {
    var s = String(name || '').toLowerCase().trim();
    for (var i = 0; i < IMP_DICT.length; i++) if (s.indexOf(IMP_DICT[i][0]) > -1) return IMP_DICT[i][1];
    var latin = s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/[a-z]{3,}/.test(latin)) return latin;
    var c = String(cat || '');
    if (/ساخن/.test(c)) return 'coffee cup';
    if (/بارد/.test(c)) return 'iced drink';
    if (/فطور/.test(c)) return 'breakfast';
    if (/حلو|حلوي|حلويات/.test(c)) return 'dessert';
    if (/مشروب|عصير/.test(c)) return 'drink';
    if (/ساندويتش|سندوتش/.test(c)) return 'sandwich';
    return null;
  }

  function impWords(q) {
    return String(q || '').toLowerCase().split(/\s+/).filter(function (w) {
      return w.length > 2 && !IMP_STOP[w];
    });
  }

  /* تقييم صورة: كلمات البحث في العنوان (٢ نقطة) أو الوسوم (نقطة)، + شكل مناسب + دقة معقولة + عنوان قصير */
  function impScore(title, tags, w, h, q) {
    var t = String(title || '').toLowerCase();
    var g = String(tags || '').toLowerCase();
    var both = t + ' ' + g;
    var ws = impWords(q);
    var inTitle = 0, inTags = 0;
    for (var i = 0; i < ws.length; i++) {
      if (t.indexOf(ws[i]) > -1) inTitle++;
      else if (g.indexOf(ws[i]) > -1) inTags++;
    }
    var denied = false;
    for (var d = 0; d < IMP_DENY.length; d++) if (both.indexOf(IMP_DENY[d]) > -1) { denied = true; break; }
    var anchored = false;
    for (var a = 0; a < IMP_ANCHOR.length; a++) if (both.indexOf(IMP_ANCHOR[a]) > -1) { anchored = true; break; }
    var primary = ws.length ? ws[ws.length - 1] : '';
    var hasPrimary = !!primary && both.indexOf(primary) > -1;
    var hits = inTitle * 2 + inTags;
    var ratio = (w && h) ? w / h : 1.3;
    var total = hits + (Math.abs(ratio - 1.33) < 0.45 ? 1 : 0) + ((w || 0) >= 500 ? 1 : 0) +
      (anchored ? 1 : 0) + (String(title || '').length <= 70 ? 1 : 0);
    var ok = !denied && inTitle >= 1 && hasPrimary && (anchored || hits >= 4);
    return { ok: ok, total: total };
  }

  function impImgOk(url) {
    return new Promise(function (res) {
      var im = new Image(), t = setTimeout(function () { res(false); }, 7000);
      im.onload = function () {
        clearTimeout(t);
        res(im.naturalWidth >= 300 && im.naturalHeight >= 200);
      };
      im.onerror = function () { clearTimeout(t); res(false); };
      im.referrerPolicy = 'no-referrer';
      im.src = url;
    });
  }

  /* Openverse — ملك عام / CC0 بس، عشان من غير ما نكتب مصدر تحت الصورة في المنيو */
  async function impOpenverse(q) {
    var out = [];
    try {
      var r = await fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) +
        '&license=cc0,pdm&page_size=20&mature=false');
      if (!r.ok) return out;
      var j = await r.json();
      (j.results || []).forEach(function (x) {
        if (!x || !x.thumbnail || !/^(cc0|pdm)$/.test(String(x.license || '').toLowerCase())) return;
        var tags = (x.tags || []).map(function (t) { return t.name || ''; }).join(' ');
        var s = impScore(x.title, tags, x.width, x.height, q);
        if (!s.ok) return;
        out.push({ thumb: x.thumbnail, title: x.title || '', total: s.total, from: 'openverse' });
      });
    } catch (e) { }
    return out;
  }

  /* ويكيميديا كومنز — ملفات الملك العام / CC0 بس */
  async function impCommons(q) {
    var out = [];
    try {
      var u = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
        encodeURIComponent(q) + '&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime|extmetadata' +
        '&iiurlwidth=900&format=json&origin=*';
      var r = await fetch(u);
      if (!r.ok) return out;
      var j = await r.json();
      var pages = (j.query && j.query.pages) || {};
      Object.keys(pages).forEach(function (k) {
        var p = pages[k];
        var ii = p.imageinfo && p.imageinfo[0];
        if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime || '')) return;
        var md = ii.extmetadata || {};
        var lic = (md.LicenseShortName && md.LicenseShortName.value) || '';
        if (!/public domain|cc0|pd-|pd\b|no restrictions/i.test(lic)) return;
        var desc = [(md.ObjectName && md.ObjectName.value) || '', (md.Categories && md.Categories.value) || '',
          p.title || ''].join(' ');
        var s = impScore(p.title, desc, ii.thumbwidth, ii.thumbheight, q);
        if (!s.ok) return;
        out.push({ thumb: ii.thumburl || ii.url, title: p.title || '', total: s.total, from: 'commons' });
      });
    } catch (e) { }
    return out;
  }

  async function impSearch(q) {
    var list = await impOpenverse(q);
    if (!list.length) list = await impCommons(q);
    list.sort(function (a, b) { return b.total - a.total; });
    var out = [];
    for (var i = 0; i < list.length && out.length < 5; i++) {
      if (await impImgOk(list[i].thumb)) out.push(list[i]);
    }
    return out;
  }

  async function impCandidates(name, cat) {
    var q = impQuery(name, cat);
    if (!q) return { q: null, list: [] };
    var list = await impSearch(q);
    if (!list.length && IMP_FALLBACK[q]) {
      var alts = IMP_FALLBACK[q] || [];
      for (var i = 0; i < alts.length; i++) {
        var l2 = await impSearch(alts[i]);
        if (l2.length) { q = alts[i]; list = l2; break; }
      }
    }
    return { q: q, list: list };
  }

  function impDigits(v) {
    return String(v == null ? '' : v)
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); });
  }
  function impPrice(v) {
    var t = impDigits(v).replace(/[^\d.,]/g, '');
    if (!/\d/.test(t)) return null;
    t = t.replace(/,/g, '');
    var n = parseFloat(t);
    return isFinite(n) && n >= 0 ? n : null;
  }
  function impRows(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var rows = [];
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) return;
      var delim = line.indexOf('\t') > -1 ? '\t' : (line.indexOf(';') > -1 ? ';' : ',');
      var cells = line.split(delim).map(function (c) { return c.trim().replace(/^"|"$/g, ''); })
        .filter(function (c) { return c !== ''; });
      if (!cells.length) return;
      if (!rows.length && /اسم|صنف|name|item|سعر|price/i.test(cells.join(' ')) && impPrice(cells.join(' ')) === null) return;

      var price = null, pi = -1;
      for (var i = 1; i < cells.length; i++) {
        var p = impPrice(cells[i]);
        if (p !== null) { price = p; pi = i; break; }
      }
      var name = cells[0], cat = '';
      if (pi === -1) {
        var m = line.match(/^(.*?)[\s:\-–]+([0-9٠-٩][0-9٠-٩.,]*)\s*$/);
        if (m) { name = m[1].trim(); price = impPrice(m[2]); }
      }
      cells.forEach(function (c, idx) {
        if (idx === 0 || idx === pi) return;
        if (impPrice(c) === null && !cat) cat = c;
      });
      rows.push({ name: String(name || '').trim(), price: price, cat: cat, ok: !!String(name || '').trim() && price !== null });
    });
    return rows;
  }

  async function impBlobFile(url) {
    try {
      var r = await fetch(url, { mode: 'cors' });
      if (!r.ok) return null;
      var b = await r.blob();
      if (!b || b.size < 6000 || !/^image\//.test(b.type || '')) return null;
      var ext = (b.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('svg+xml', 'png');
      return new File([b], 'imp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.' + ext, { type: b.type });
    } catch (e) { return null; }
  }

  /* ---- ملفات: CSV / XLSX / DOCX (كل القراءة محلية في المتصفح) ---- */
  function impZipEntry(buf, entry) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf), eocd = -1;
    for (var i = u8.length - 22; i >= 0 && i > u8.length - 66000; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return null;
    var count = dv.getUint16(eocd + 10, true);
    var off = dv.getUint32(eocd + 16, true);
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      var method = dv.getUint16(off + 10, true);
      var csize = dv.getUint32(off + 20, true);
      var nameLen = dv.getUint16(off + 28, true);
      var extraLen = dv.getUint16(off + 30, true);
      var cmtLen = dv.getUint16(off + 32, true);
      var lho = dv.getUint32(off + 42, true);
      var fname = new TextDecoder('utf-8').decode(u8.subarray(off + 46, off + 46 + nameLen));
      if (fname === entry) {
        var lnameLen = dv.getUint16(lho + 26, true);
        var lextraLen = dv.getUint16(lho + 28, true);
        var start = lho + 30 + lnameLen + lextraLen;
        return { method: method, data: u8.subarray(start, start + csize) };
      }
      off += 46 + nameLen + extraLen + cmtLen;
    }
    return null;
  }

  async function impUnzipText(buf, entry) {
    var e = impZipEntry(buf, entry);
    if (!e) return null;
    if (e.method === 0) return new TextDecoder('utf-8').decode(e.data);
    if (typeof DecompressionStream === 'undefined') return null;
    var stream = new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  }

  function impXmlText(v) {
    return String(v || '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&').trim();
  }

  /* جدول الوورد -> نص بفواصل تاب، بيمشي على نفس البارسنج بتاع CSV */
  function impDocxText(xml) {
    var out = [];
    var rows = String(xml || '').split(/<w:tr[\s>]/).slice(1);
    rows.forEach(function (chunk) {
      var cells = chunk.split(/<w:tc[\s>]/).slice(1).map(function (cell) {
        var txt = [], re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g, m;
        while ((m = re.exec(cell)) !== null) txt.push(m[1]);
        return impXmlText(txt.join(''));
      });
      if (cells.length) out.push(cells.join('\t'));
    });
    return out.join('\n');
  }

  function impLoadXlsx() {
    return new Promise(function (resolve, reject) {
      if (window.XLSX) return resolve(window.XLSX);
      var urls = [
        'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
        'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'
      ];
      var i = 0;
      function next() {
        if (i >= urls.length) return reject(new Error('مكتبة قراءة إكسل مش اتحملت'));
        var sc = document.createElement('script');
        sc.src = urls[i++];
        sc.integrity = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';
        sc.crossOrigin = 'anonymous';
        sc.onload = function () { window.XLSX ? resolve(window.XLSX) : next(); };
        sc.onerror = function () { sc.remove(); next(); };
        document.head.appendChild(sc);
      }
      next();
    });
  }

  function impCard(r) {
    var card = el('div', 'imp-card');
    var box = el('div', 'imp-thumb');
    var nm = el('div', 'imp-cname', r.name);
    var sub = el('div', 'imp-csub', '');
    var acts = el('div', 'imp-cacts');
    var chg = el('button', 'imp-mini', 'غيّر الصورة');
    var del = el('button', 'imp-mini', 'شيلها');
    acts.appendChild(chg);
    acts.appendChild(del);
    card.appendChild(box);
    card.appendChild(nm);
    card.appendChild(sub);
    card.appendChild(acts);

    function paint() {
      box.innerHTML = '';
      var cur = (r.idx > -1 && r.cands) ? r.cands[r.idx] : null;
      if (cur) {
        var im = el('img');
        im.loading = 'lazy';
        im.alt = r.name;
        im.src = cur.thumb;
        box.appendChild(im);
        card.className = 'imp-card';
        sub.textContent = r.cands.length > 1 ? ('صورة ' + (r.idx + 1) + ' من ' + r.cands.length) : 'صورة واحدة متاحة';
      } else {
        box.appendChild(el('span', 'imp-none', 'مفيش صورة مطابقة'));
        card.className = 'imp-card none';
        sub.textContent = r.q ? ('دوّرنا على «' + r.q + '»') : 'مش عارف اسمه بالإنجليزي';
      }
      chg.disabled = !r.cands || r.cands.length < 2;
      del.disabled = !cur;
    }
    chg.onclick = function () {
      if (!r.cands || !r.cands.length) return;
      r.idx = (r.idx + 1 >= r.cands.length) ? -1 : r.idx + 1;
      paint();
      if (r.onpaint) r.onpaint();
    };
    del.onclick = function () { r.idx = -1; paint(); if (r.onpaint) r.onpaint(); };
    paint();
    return { el: card, paint: paint };
  }

  /* مرحلة الصور: بتجيب لكل صنف كام صورة مطابقة، واللي مش لاقي حاجة بيفضل من غير صورة */
  async function impImages(list, stage, btn, onDone) {
    stage.innerHTML = '';
    var head = el('div', 'imp-count', 'بيدوّر على صور مطابقة…');
    var bar = el('div', 'imp-bar');
    var fill = el('i');
    bar.appendChild(fill);
    var grid = el('div', 'imp-grid');
    stage.appendChild(head);
    stage.appendChild(bar);
    stage.appendChild(grid);

    var cards = [];
    list.forEach(function (r) {
      r.cands = r.cands || [];
      if (typeof r.idx !== 'number') r.idx = -1;
      var c = impCard(r);
      r.onpaint = function () { count(); };
      cards.push(c);
      grid.appendChild(c.el);
    });

    function count() {
      var n = list.filter(function (x) { return x.idx > -1; }).length;
      head.textContent = 'الصور جاهزة: ' + n + ' صنف بصورة' +
        (n < list.length ? ' · ' + (list.length - n) + ' من غير صورة (مفيش مطابقة نضيفة)' : '') +
        ' — راجعها وغيّر اللي مش عاجبك';
      if (onDone) onDone(n);
    }

    var queue = list.slice();
    var done = 0;
    async function worker() {
      while (queue.length) {
        var r = queue.shift();
        var res = { q: null, list: [] };
        try { res = await impCandidates(r.name, r.cat); } catch (e) { }
        r.q = res.q;
        r.cands = res.list || [];
        r.idx = r.cands.length ? 0 : -1;
        done++;
        fill.style.width = Math.round((done / list.length) * 100) + '%';
        head.textContent = 'بيدوّر على صور… ' + done + ' من ' + list.length;
        var c = cards[list.indexOf(r)];
        if (c) c.paint();
        if (done === list.length) { fill.style.width = '100%'; count(); }
      }
    }
    var n = Math.min(3, list.length);
    var ws = [];
    for (var i = 0; i < n; i++) ws.push(worker());
    await Promise.all(ws);
    btn.disabled = false;
    btn.textContent = 'دوّر تاني على الصور';
  }

  function importForm() {
    var w = el('div');
    w.appendChild(sheetHead('استيراد أصناف'));

    var hint = el('p', '', 'ارفع ملف إكسل (xlsx) أو وورد (docx) أو CSV زي ما هو، أو الصق الصفوف. كل سطر: الاسم، السعر، والقسم اختياري.');
    hint.style.cssText = 'color:var(--muted);font-size:12.5px;line-height:1.9;margin:0 0 10px';
    w.appendChild(hint);

    var sample = el('div', '', 'كابتشينو, 45, مشروبات ساخنة\nتشيز كيك, 60, حلويات');
    sample.style.cssText = 'background:var(--bg);border:1px dashed var(--sand);border-radius:12px;padding:9px 11px;' +
      'font:600 11.5px/1.9 ui-monospace,SFMono-Regular,monospace;direction:ltr;text-align:left;color:var(--muted);' +
      'white-space:pre;overflow:auto;margin-bottom:12px';
    w.appendChild(sample);

    var fileBox = el('div', 'imp-file');
    fileBox.innerHTML = ICO.up + '<span>اختار ملف xlsx / docx / csv</span>';
    var file = el('input');
    file.type = 'file';
    file.accept = '.csv,.txt,.tsv,.xlsx,.xlsm,.xls,.docx,text/csv,text/plain,' +
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,' +
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    file.style.display = 'none';
    fileBox.onclick = function () { file.click(); };
    w.appendChild(fileBox);
    w.appendChild(file);
    var fileMsg = el('p', 'imp-filemsg', '');
    w.appendChild(fileMsg);

    var ta = el('textarea');
    ta.className = 'imp-ta';
    ta.placeholder = 'أو الصق هنا من إكسل…';
    w.appendChild(ta);

    var preview = el('div', 'imp-prev');
    w.appendChild(preview);

    var imgStage = el('div', 'imp-stage');
    w.appendChild(imgStage);

    var findBtn = el('button', 'btn');
    findBtn.style.cssText = 'width:100%;margin-top:12px;display:none';
    findBtn.textContent = 'هات صور للأصناف';
    w.appendChild(findBtn);

    var go = el('button', 'btn accent');
    go.style.cssText = 'width:100%;margin-top:10px';
    go.textContent = 'استورد الأصناف';
    go.disabled = true;
    w.appendChild(go);

    var note = el('p', '', 'راجع صور الأصناف قبل الاستيراد: تقدر تغيّر الصورة أو تشيلها، والصنف اللي مفيش له صورة مطابقة بيتضاف من غير صورة.');
    note.style.cssText = 'color:var(--muted);font-size:11.5px;margin:10px 0 0;text-align:center;line-height:1.8';
    w.appendChild(note);

    var rows = [];

    function takeList() {
      var room = capIsLimited() ? Math.max(0, itemCap() - S.items.length) : 9999;
      return rows.filter(function (r) { return r.ok; }).slice(0, room);
    }

    function refresh() {
      rows = impRows(ta.value);
      preview.innerHTML = '';
      imgStage.innerHTML = '';
      var ok = rows.filter(function (r) { return r.ok; });
      var bad = rows.length - ok.length;
      var room = capIsLimited() ? Math.max(0, itemCap() - S.items.length) : 9999;
      var take = Math.min(ok.length, room);
      var head = el('div', 'imp-count', ok.length + ' صنف جاهز' +
        (bad ? ' · ' + bad + ' سطر مش مفهوم' : '') +
        (take < ok.length ? ' · هيتضاف ' + take + ' بس (حد خطتك ' + itemCap() + ' صنف)' : ''));
      preview.appendChild(head);
      rows.slice(0, 40).forEach(function (r) {
        var row = el('div', 'imp-row' + (r.ok ? '' : ' bad'));
        row.appendChild(el('b', '', r.name || '—'));
        row.appendChild(el('span', '', r.price !== null ? money(r.price) : 'من غير سعر'));
        if (r.cat) row.appendChild(el('i', '', r.cat));
        preview.appendChild(row);
      });
      if (rows.length > 40) preview.appendChild(el('p', 'imp-more', 'و' + (rows.length - 40) + ' سطر كمان…'));
      go.disabled = !take;
      findBtn.style.display = take ? '' : 'none';
      findBtn.disabled = false;
      findBtn.textContent = 'هات صور للأصناف';
    }

    file.onchange = async function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var nm = String(f.name || '').toLowerCase();
      fileBox.querySelector('span').textContent = f.name;
      fileMsg.className = 'imp-filemsg';
      fileMsg.textContent = 'بيقرا الملف…';
      ta.value = '';
      preview.innerHTML = '';
      imgStage.innerHTML = '';
      try {
        if (/\.(xlsx|xlsm|xls)$/.test(nm)) {
          var XLSX = await impLoadXlsx();
          var wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
          var ws = wb.Sheets[wb.SheetNames[0]];
          var aoa = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: '' });
          ta.value = aoa.map(function (r) { return r.join('\t'); }).join('\n');
        } else if (/\.docx$/.test(nm)) {
          var xml = await impUnzipText(await f.arrayBuffer(), 'word/document.xml');
          if (!xml) throw new Error('المتصفح ده مش بيدعم قراءة ملفات الوورد. افتح الملف وانسخ الجدول والصقه هنا.');
          ta.value = impDocxText(xml);
          if (!ta.value.trim()) throw new Error('مفيش جدول في ملف الوورد ده. حط الأصناف في جدول أو استخدم CSV.');
        } else {
          ta.value = await f.text();
        }
        var n = impRows(ta.value).filter(function (r) { return r.ok; }).length;
        fileMsg.textContent = n ? 'اتقري الملف: ' + n + ' صنف جاهز' : 'مفيش أصناف مفهومة في الملف ده';
      } catch (e) {
        fileMsg.className = 'imp-filemsg bad';
        fileMsg.textContent = (e && e.message) || 'مش قادر أقرا الملف ده. جرّب CSV أو الصق الصفوف.';
        ta.value = '';
      }
      refresh();
    };
    ta.oninput = refresh;

    findBtn.onclick = function () {
      var list = takeList();
      if (!list.length) return;
      findBtn.disabled = true;
      findBtn.textContent = 'بيدوّر على الصور…';
      impImages(list, imgStage, findBtn, function (n) {
        go.textContent = n ? ('تمام، استورد ' + takeList().length + ' صنف (' + n + ' بصورة)') : 'استورد الأصناف من غير صور';
      }).catch(function (e) {
        findBtn.disabled = false;
        findBtn.textContent = 'دوّر تاني على الصور';
        notify('مشكلة في جلب الصور: ' + (e && (e.message || e)));
      });
    };

    go.onclick = function () { runImport(rows, w, go, ta, preview); };

    openSheet(w);
    refresh();
  }

  async function runImport(rows, sheet, goBtn, ta, preview) {
    var room = capIsLimited() ? Math.max(0, itemCap() - S.items.length) : 9999;
    var todo = rows.filter(function (r) { return r.ok; }).slice(0, room);
    if (!todo.length) return;
    var withImages = todo.filter(function (r) { return r.idx > -1 && r.cands && r.cands[r.idx]; }).length;

    goBtn.disabled = true;
    ta.disabled = true;
    preview.innerHTML = '';
    var head = el('div', 'imp-count', 'بيستورد ' + todo.length + ' صنف…');
    var bar = el('div', 'imp-bar');
    var fill = el('i');
    bar.appendChild(fill);
    var line = el('p', 'imp-line', '');
    preview.appendChild(head);
    preview.appendChild(bar);
    preview.appendChild(line);

    function step(done, total, text) {
      fill.style.width = Math.round((done / total) * 100) + '%';
      line.textContent = text;
    }

    var catCache = {};
    (S.cats || []).forEach(function (c) { catCache[String(c.name).trim()] = c.id; });
    async function catId(name) {
      var key = String(name || '').trim();
      if (!key) return (S.cats && S.cats[0]) ? S.cats[0].id : null;
      if (catCache[key]) return catCache[key];
      try {
        var r = await API.insert('categories', { tenant_id: S.tenant.id, name: key, sort: (S.cats || []).length });
        var c = Array.isArray(r) ? r[0] : r;
        if (c && c.id) { S.cats.push(c); catCache[key] = c.id; return c.id; }
      } catch (e) { }
      return null;
    }

    var added = 0, withImg = 0, failed = 0, done = 0;
    for (var i = 0; i < todo.length; i += 5) {
      var chunk = todo.slice(i, i + 5);
      var payload = [];
      for (var j = 0; j < chunk.length; j++) {
        payload.push({
          tenant_id: S.tenant.id,
          category_id: await catId(chunk[j].cat),
          name: chunk[j].name,
          price: chunk[j].price,
          available: true,
          sort: S.items.length + j
        });
      }
      step(done, todo.length, 'بيضيف ' + (done + 1) + '–' + (done + chunk.length) + ' من ' + todo.length + '…');
      var created;
      try {
        created = await API.insert('items', payload);
      } catch (e) {
        var m = (e && e.message) || '';
        if (/plan item limit/i.test(m)) { line.textContent = 'وصلت لحد الأصناف في خطتك (' + itemCap() + ' صنف).'; break; }
        failed += chunk.length; done += chunk.length;
        step(done, todo.length, 'مشكلة في ' + chunk.length + ' صنف، كمّلنا الباقي');
        continue;
      }
      var arr = (Array.isArray(created) ? created : [created]).filter(function (x) { return x && x.id; });
      arr.forEach(function (it) { S.items.push(it); added++; });

      /* الصور اللي المستخدم وافق عليها في المعاينة بس */
      var tasks = [];
      arr.forEach(function (it, idx) {
        var r = chunk[idx];
        if (!r || !(r.idx > -1) || !r.cands || !r.cands[r.idx]) return;
        var cand = r.cands[r.idx];
        tasks.push((async function () {
          step(done, todo.length, 'بيرفع صورة «' + it.name + '»…');
          var f = await impBlobFile(cand.thumb);
          if (!f) return;
          try {
            var url = await API.upload(f, S.tenant.id);
            await API.update('items', { id: 'eq.' + it.id }, { image_url: url });
            it.image_url = url;
            withImg++;
          } catch (e) { }
        })());
      });
      if (tasks.length) await Promise.all(tasks);
      done += chunk.length;
      step(done, todo.length, 'اتضاف ' + added + ' من ' + todo.length);
    }

    step(todo.length, todo.length, 'خلصنا: ' + added + ' صنف' + (withImages ? ' · ' + withImg + ' بصورة' : '') +
      (failed ? ' · ' + failed + ' فشلوا' : ''));
    head.textContent = 'الاستيراد خلص';
    renderItems();
    renderStats();
    var doneBtn = el('button', 'btn accent');
    doneBtn.style.cssText = 'width:100%;margin-top:12px';
    doneBtn.textContent = 'تمام، وريني الأصناف';
    doneBtn.onclick = function () { closeSheet(); };
    sheet.appendChild(doneBtn);
  }

  boot().catch(function (e) {
    notify('مشكلة في تحميل الصفحة: ' + (e && (e.message || e)));
  });
})();
