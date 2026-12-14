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
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>'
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

  const PLAN = (window.CFG && CFG.plan) || { trialDays: 14, maxItems: 30, maxBranches: 1, graceDays: 7 };
  function arDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime()) || d.getFullYear() > 2500) return '';
    return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function itemCap() { return (S.sub && S.sub.max_items) || PLAN.maxItems; }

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

  async function loadOrders() {
    try {
      const rows = await API.select('orders', {
        select: 'id,number,table_code,status,total,note,created_at,order_items(name,qty,price)',
        tenant_id: 'eq.' + S.tenant.id,
        order: 'created_at.desc',
        limit: '80'
      });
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
        r.appendChild(el('span', '', it.name + ' × ' + it.qty));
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
      rows = await API.select('orders', {
        select: 'id,status,total,created_at,order_items(name,qty,price)',
        tenant_id: 'eq.' + S.tenant.id,
        created_at: 'gte.' + since.toISOString(),
        order: 'created_at.desc',
        limit: '1000'
      }) || [];
    } catch (e) { }

    const live = rows.filter(function (o) { return o.status !== 'canceled'; });
    const rev = live.reduce(function (a, o) { return a + Number(o.total); }, 0);
    const avg = live.length ? rev / live.length : 0;
    const m0 = function (v) { return Math.round(Number(v)) + ' ج.م'; };

    box.innerHTML = '';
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
        const k = it.name;
        byItem[k] = byItem[k] || { qty: 0, rev: 0 };
        byItem[k].qty += it.qty;
        byItem[k].rev += Number(it.price) * it.qty;
      });
    });
    const top = Object.keys(byItem).map(function (k) { return { name: k, qty: byItem[k].qty, rev: byItem[k].rev }; })
      .sort(function (a, b) { return b.qty - a.qty; }).slice(0, 6);

    box.appendChild(el('h2', '', 'الأكثر مبيعًا')).style.cssText = 'font-size:16px;margin:18px 0 10px';
    if (!top.length) {
      const p = el('p', '', 'مفيش مبيعات في الفترة دي.');
      p.style.cssText = 'color:var(--muted);font-size:13px';
      box.appendChild(p);
    }
    const max = top.length ? top[0].qty : 1;
    top.forEach(function (t) {
      const row = el('div', 'rrow');
      const line = el('div', 'rline');
      line.appendChild(el('span', '', t.name));
      line.appendChild(el('b', '', t.qty + ' × · ' + money(t.rev)));
      row.appendChild(line);
      const bar = el('div', 'rbar');
      const fill = el('i'); fill.style.width = Math.max(6, Math.round(t.qty / max * 100)) + '%';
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

  /* keep the table count in sync with the tables table (used by the QR printer) */
  async function syncTables(n) {
    n = Math.max(1, Math.min(60, n));
    const have = (S.tables || []).slice().sort(function (a, b) { return tNum(a) - tNum(b); });
    for (let i = have.length - 1; i >= n; i--) {
      await API.remove('tables', { id: 'eq.' + have[i].id });
    }
    for (let i = have.length; i < n; i++) {
      await API.insert('tables', { tenant_id: S.tenant.id, code: 'T' + (i + 1), label: 'ترابيزة ' + (i + 1) });
    }
    S.tables = await API.select('tables', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'code.asc' });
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
    bar.appendChild(el('span', 'subuse', (s.items_used || 0) + '/' + itemCap() + ' صنف'));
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
    if (v === 'orders') renderOrders();
    if (v === 'reports') renderReports();
    if (v === 'settings') renderSettings();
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
      g.appendChild(el('p', '', '١) من تاب «الأقسام» ضيف الأقسام اللي عندك (مشروبات ساخنة، باردة، حلويات). ٢) ارجع هنا واضغط + تضيف أول صنف بسعره. ٣) بعد ما تخلص، اطبع الكيو ار من لوحة المنصة وحطه على الترابيزات.'));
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
        info.appendChild(el('span', '', money(it.price)));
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
    if (isNew && S.items.length >= itemCap()) {
      notify('وصلت لحد خطتك: ' + itemCap() + ' صنف. عشان تزوّد أصناف أكتر، فعّل خطة أكبر مع صاحب المنصة.');
      return;
    }
    const d = Object.assign({ name: '', price: '', description: '', category_id: '', badge: '', featured: false, available: true, image_url: null }, item || {});
    const w = el('div');
    w.appendChild(sheetHead(isNew ? 'صنف جديد' : 'تعديل صنف'));

    const up = el('div', 'upload');
    const paint = function () {
      up.innerHTML = '';
      if (d.image_url) { const im = el('img'); im.src = d.image_url; up.appendChild(im); }
      else up.innerHTML = ICO.cup;
      const cam = el('div', 'cam');
      cam.innerHTML = ICO.cam + '<span>الصورة</span>';
      up.appendChild(cam);
    };
    paint();
    const rmImg = el('button', 'btn sm', 'مسح الصورة');
    rmImg.style.cssText = 'width:100%;margin-top:8px;background:transparent;color:var(--red);font-weight:800';
    rmImg.onclick = function () {
      d.image_url = null;
      rmImg.style.display = 'none';
      paint();
    };
    if (!d.image_url) rmImg.style.display = 'none';
    const file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none';
    up.onclick = function () { file.click(); };
    file.onchange = async function () {
      if (!file.files[0]) return;
      const cam = up.querySelector('.cam');
      if (cam) cam.textContent = 'بيرفع...';
      try {
        d.image_url = await API.upload(file.files[0], S.tenant.id);
        rmImg.style.display = '';
        paint();
      } catch (e) { alert(e.message); paint(); }
    };
    w.appendChild(up); w.appendChild(rmImg); w.appendChild(file);

    const f1 = el('div', 'field'); f1.appendChild(el('label', '', 'اسم الصنف'));
    const nIn = el('input'); nIn.value = d.name; nIn.placeholder = 'لاتيه ساخن';
    nIn.oninput = function () { d.name = nIn.value; };
    f1.appendChild(nIn); w.appendChild(f1);

    const two = el('div', 'two');
    const f2 = el('div', 'field'); f2.appendChild(el('label', '', 'السعر (ج.م)'));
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
        image_url: d.image_url || null
      };
      save.disabled = true;
      try {
        if (isNew) {
          patch.tenant_id = S.tenant.id;
          const same = S.items.filter(function (x) { return (x.category_id || null) === (patch.category_id || null); });
          patch.sort = same.length;
          const r = await API.insert('items', patch);
          const row = Array.isArray(r) ? r[0] : r;
          if (!row || !row.id) throw new Error('مش قادر أحفظ الصنف. اتأكد إن حسابك مربوط بالكافيه، وجرّب تحديث الصفحة.');
          S.items.push(row);
        } else {
          await API.update('items', { id: 'eq.' + item.id }, patch);
          Object.assign(item, patch);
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
    const paint = function () {
      up.innerHTML = '';
      if (d.image_url) { const im = el('img'); im.src = d.image_url; up.appendChild(im); }
      else up.innerHTML = ICO.cup;
      const cam = el('div', 'cam');
      cam.innerHTML = ICO.cam + '<span>صورة العرض</span>';
      up.appendChild(cam);
    };
    paint();
    const rmImg = el('button', 'btn sm', 'مسح الصورة');
    rmImg.style.cssText = 'width:100%;margin-top:8px;background:transparent;color:var(--red);font-weight:800';
    rmImg.onclick = function () {
      d.image_url = null;
      rmImg.style.display = 'none';
      paint();
    };
    if (!d.image_url) rmImg.style.display = 'none';
    const file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none';
    up.onclick = function () { file.click(); };
    file.onchange = async function () {
      if (!file.files[0]) return;
      const cam = up.querySelector('.cam');
      if (cam) cam.textContent = 'بيرفع...';
      try { d.image_url = await API.upload(file.files[0], S.tenant.id); paint(); }
      catch (e) { alert(e.message); paint(); }
    };
    w.appendChild(up); w.appendChild(rmImg); w.appendChild(file);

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
       ['الأصناف', (s.items_used || 0) + ' من ' + itemCap()],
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

    view.appendChild(el('h2', '', 'شكل المنيو')).style.cssText = 'font-size:17px;margin:4px 0 10px';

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
    const paintLogo = function () {
      lbox.innerHTML = '';
      if (S.draft.logo_url) { const im = el('img'); im.src = S.draft.logo_url; lbox.appendChild(im); }
      else lbox.innerHTML = '<span style="color:var(--muted);font-size:13px">مفيش لوجو</span>';
      const cam = el('div', 'cam'); cam.innerHTML = ICO.cam + '<span>تغيير</span>';
      lbox.appendChild(cam);
    };
    paintLogo();
    const lf = el('input'); lf.type = 'file'; lf.accept = 'image/*'; lf.style.display = 'none';
    lbox.onclick = function () { lf.click(); };
    lf.onchange = async function () {
      if (!lf.files[0]) return;
      try { S.draft.logo_url = await API.upload(lf.files[0], S.tenant.id); paintLogo(); }
      catch (e) { alert(e.message); }
    };
    lg.appendChild(lbox); lg.appendChild(lf);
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
    tf.appendChild(el('label', '', 'عدد الترابيزات'));
    const tIn = el('input');
    tIn.type = 'number'; tIn.inputMode = 'numeric'; tIn.min = '1'; tIn.max = '60';
    tIn.value = S.draft.tables;
    tIn.oninput = function () { S.draft.tables = tIn.value; };
    tf.appendChild(tIn);
    const th = el('p', '', 'الكيو ار بيتولد لكل ترابيزة بالرقم ده، وكل ترابيزة ليها لينك لوحدها.');
    th.style.cssText = 'color:var(--muted);font-size:12.5px;margin:6px 2px 0';
    tf.appendChild(th);
    view.appendChild(tf);

    view.appendChild(el('h2', '', 'لينك المنيو')).style.cssText = 'font-size:17px;margin:18px 0 10px';
    const mf = el('div', 'field');
    const murl = new URL('menu.html?c=' + S.tenant.slug, location.href).toString();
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
    const mh = el('p', '', 'ده لينك المنيو من غير رقم ترابيزة. الكيو ار لكل ترابيزة بيتطبع من لوحة المنصة.');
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
        await API.update('tenants', { id: 'eq.' + S.tenant.id }, patch);
        Object.assign(S.tenant, patch);
        THEME.apply(S.tenant.theme, S.tenant.brand_color);
        await syncTables(Number(S.draft.tables) || 6);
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
  const IMP_DICT = [
    ['قهوة تركي', 'turkish coffee'], ['ايس سبانيش', 'iced spanish latte'], ['آيس سبانيش', 'iced spanish latte'],
    ['قهوة باردة', 'iced coffee'], ['ايس كوفي', 'iced coffee'], ['آيس كوفي', 'iced coffee'],
    ['ايس لاتيه', 'iced latte'], ['آيس لاتيه', 'iced latte'], ['كولد برو', 'cold brew'],
    ['هوت شوكليت', 'hot chocolate'], ['شوكولاتة ساخنة', 'hot chocolate'], ['ميلك شيك', 'milkshake'],
    ['ايس كريم', 'ice cream'], ['آيس كريم', 'ice cream'], ['تشيز كيك', 'cheesecake'],
    ['ام علي', 'om ali'], ['بسبوسة', 'basbousa'], ['كابتشينو', 'cappuccino'],
    ['اسبريسو', 'espresso'], ['إسبريسو', 'espresso'], ['امريكانو', 'americano'], ['أمريكانو', 'americano'],
    ['نسكافيه', 'instant coffee'], ['موكا', 'mocha'], ['لاتيه', 'latte'], ['قهوة', 'coffee'],
    ['كركديه', 'hibiscus tea'], ['شاي', 'tea'], ['سحلب', 'sahlab'], ['موهيتو', 'mojito'],
    ['ليمون', 'lemonade'], ['نعناع', 'mint lemonade'], ['برتقال', 'orange juice'],
    ['مانجو', 'mango juice'], ['فراولة', 'strawberry juice'], ['عصير', 'juice'],
    ['بطيخ', 'watermelon'], ['مياه', 'water bottle'], ['ماء', 'water bottle'],
    ['كولا', 'cola'], ['بيبسي', 'pepsi'], ['سفن', '7up'], ['مشروب غازي', 'soft drink'],
    ['سموذي', 'smoothie'], ['براوني', 'brownie'], ['دونات', 'donut'], ['كرواسون', 'croissant'],
    ['تيراميسو', 'tiramisu'], ['بان كيك', 'pancakes'], ['وافل', 'waffle'], ['بسكويت', 'cookie'],
    ['كنافة', 'kunafa'], ['مهلبية', 'muhallebi'], ['كيك', 'cake'], ['جيلاتي', 'gelato'],
    ['اومليت', 'omelette'], ['أومليت', 'omelette'], ['بيض', 'eggs'], ['توست', 'toast'],
    ['ساندويتش', 'sandwich'], ['كلوب', 'club sandwich'], ['برجر', 'burger'], ['بيتزا', 'pizza'],
    ['شاورما', 'shawarma'], ['فطير', 'pie'], ['سلطة', 'salad'], ['بطاطس', 'french fries'],
    ['فول', 'fava beans'], ['طعمية', 'falafel'], ['كشري', 'koshari'], ['جبنة', 'cheese'],
    ['زيتون', 'olives'], ['عسل', 'honey'], ['تمر', 'dates'], ['فواكه', 'fruit'],
    ['مكسرات', 'nuts'], ['شوربة', 'soup'], ['مكرونة', 'pasta'], ['دجاج', 'chicken'],
    ['لحمة', 'beef'], ['سمك', 'fish'], ['رز', 'rice']
  ].sort(function (a, b) { return b[0].length - a[0].length; });

  const IMP_CAT_HINT = [
    ['ساخن', 'coffee cup'], ['بارد', 'iced drink'], ['فطور', 'breakfast'],
    ['حلو', 'dessert'], ['مشروب', 'drink'], ['ساندويتش', 'sandwich']
  ];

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
  function impQuery(name, cat) {
    var s = String(name || '').toLowerCase();
    for (var i = 0; i < IMP_DICT.length; i++) if (s.indexOf(IMP_DICT[i][0]) > -1) return IMP_DICT[i][1];
    var latin = s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/[a-z]{3,}/.test(latin)) return latin;
    var c = String(cat || '');
    for (var j = 0; j < IMP_CAT_HINT.length; j++) if (c.indexOf(IMP_CAT_HINT[j][0]) > -1) return IMP_CAT_HINT[j][1];
    return 'food';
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

  async function impFindImage(q) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2; });
    function score(x) {
      var t = String(x.title || '').toLowerCase(), s = 0;
      words.forEach(function (w) { if (t.indexOf(w) > -1) s += 2; });
      var ratio = (x.width && x.height) ? x.width / x.height : 1;
      if (Math.abs(ratio - 1.33) < 0.35) s += 1;
      if ((x.width || 0) >= 600) s += 1;
      return s;
    }
    /* Openverse — public-domain / CC0 only, so no attribution is owed on a commercial menu */
    try {
      var r = await fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) +
        '&license=cc0,pdm&page_size=10&mature=false');
      if (r.ok) {
        var j = await r.json();
        var list = (j.results || []).filter(function (x) {
          return x && x.thumbnail && /^(cc0|pdm)$/.test(String(x.license || '').toLowerCase());
        }).sort(function (a, b) { return score(b) - score(a); });
        for (var i = 0; i < Math.min(list.length, 3); i++) {
          var f = await impBlobFile(list[i].thumbnail);
          if (f) return f;
        }
      }
    } catch (e) { }
    /* Wikimedia Commons fallback — public domain / CC0 files only */
    try {
      var u = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
        encodeURIComponent(q) + '&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime|extmetadata' +
        '&iiurlwidth=900&format=json&origin=*';
      var r2 = await fetch(u);
      if (r2.ok) {
        var j2 = await r2.json();
        var pages = (j2.query && j2.query.pages) || {};
        var arr = Object.keys(pages).map(function (k) { return pages[k]; })
          .sort(function (a, b) { return (a.index || 9) - (b.index || 9); });
        for (var k = 0; k < arr.length; k++) {
          var ii = arr[k].imageinfo && arr[k].imageinfo[0];
          if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime || '')) continue;
          var lic = (ii.extmetadata && ii.extmetadata.LicenseShortName && ii.extmetadata.LicenseShortName.value) || '';
          if (!/public domain|cc0|pd-|pd\b|no restrictions/i.test(lic)) continue;
          var f2 = await impBlobFile(ii.thumburl || ii.url);
          if (f2) return f2;
        }
      }
    } catch (e) { }
    return null;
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

    var toggle = el('label', 'imp-toggle');
    var cb = el('input'); cb.type = 'checkbox'; cb.checked = true;
    toggle.appendChild(cb);
    toggle.appendChild(el('span', '', 'جيب صورة تلقائيًا لكل صنف (صور مجانية الترخيص)'));
    w.appendChild(toggle);

    var go = el('button', 'btn accent');
    go.style.cssText = 'width:100%;margin-top:12px';
    go.textContent = 'ابدأ الاستيراد';
    go.disabled = true;
    w.appendChild(go);

    var note = el('p', '', 'تقدر تغيّر أي صورة بعد كده من تعديل الصنف.');
    note.style.cssText = 'color:var(--muted);font-size:11.5px;margin:10px 0 0;text-align:center';
    w.appendChild(note);

    var rows = [];

    function refresh() {
      rows = impRows(ta.value);
      preview.innerHTML = '';
      var ok = rows.filter(function (r) { return r.ok; });
      var bad = rows.length - ok.length;
      var room = Math.max(0, itemCap() - S.items.length);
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

    go.onclick = function () { runImport(rows, cb.checked, w, go, ta, preview); };

    openSheet(w);
    refresh();
  }

  async function runImport(rows, withImages, sheet, goBtn, ta, preview) {
    var room = Math.max(0, itemCap() - S.items.length);
    var todo = rows.filter(function (r) { return r.ok; }).slice(0, room);
    if (!todo.length) return;

    goBtn.disabled = true;
    ta.disabled = true;
    preview.innerHTML = '';
    var head = el('div', 'imp-count', 'بيستورد ' + todo.length + ' صنف…');
    var bar = el('div', 'imp-bar');
    var fill = el('i');
    bar.appendChild(fill);
    var line = el('p', 'imp-line', '');
    preview.appendChild(head); preview.appendChild(bar); preview.appendChild(line);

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

      if (withImages) {
        var tasks = arr.map(function (it, idx) {
          return (async function () {
            step(done + idx, todo.length, 'بيدوّر على صورة لـ «' + it.name + '»…');
            var f = await impFindImage(impQuery(it.name, ''));
            if (!f) return;
            try {
              var url = await API.upload(f, S.tenant.id);
              await API.update('items', { id: 'eq.' + it.id }, { image_url: url });
              it.image_url = url; withImg++;
            } catch (e) { }
          })();
        });
        await Promise.all(tasks);
      }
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
