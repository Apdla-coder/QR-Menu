/* Taply — لوحة السوبر أدمن: نظرة عامة · المطاعم · الأوردرات · الأكواد · الإعدادات */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = {
    profile: null, tenants: [], tablesBy: {}, tablesRows: {},
    orders: [], ordersOk: true, offers: [], offersOk: true,
    q: '', qrTenant: null, tab: 'overview',
    oFilter: { tenant: '', status: '' }, cFilter: ''
  };

  const STATUS = { new: 'جديد', preparing: 'بيتحضّر', ready: 'جاهز', done: 'اتسلّم', canceled: 'ملغي' };
  const STATUS_K = { new: 'trial', preparing: 'warn', ready: 'ok', done: 'ok', canceled: 'bad' };

  const ICO = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>',
    qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3"/></svg>',
    power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16M4 12h16M4 19h10"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 12.6 12 21.2 3.4 12.6V4.4h8.2z"/><circle cx="8" cy="9" r="1.6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3V3a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 9h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z"/></svg>',
    store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18l-1.5-5H4.5z"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h2l2.2 10.2A2 2 0 0 0 9.2 17h8.4a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>'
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
    if (/not allowed/i.test(m)) return 'حسابك مش مسجّل سوبر أدمن في قاعدة البيانات، فمش مسموح لك تعمل الحاجة دي.';
    if (/email already exists/i.test(m)) return 'الإيميل ده متسجل بالفعل. سيبه من غير باسورد واضغط حفظ تاني وهو هيتربط بالكافيه.';
    if (/no account with this login|no account with this email/i.test(m)) return 'مفيش حساب بالرقم ده. خليه يعمل حساب من صفحة الدخول الأول، وبعدها اربطه من هنا.';
    if (/account already exists/i.test(m)) return 'فيه حساب بالرقم ده بالفعل. سيبه من غير باسورد واضغط تاني.';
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
  function relTime(iso) {
    if (!iso) return '';
    const t = new Date(iso).getTime();
    if (!t) return '';
    const mins = Math.round((Date.now() - t) / 60000);
    if (mins < 1) return 'دلوقتي';
    if (mins < 60) return 'من ' + mins + ' دقيقة';
    const h = Math.round(mins / 60);
    if (h < 24) return 'من ' + h + ' ساعة';
    const d = Math.round(h / 24);
    if (d < 30) return 'من ' + d + ' يوم';
    return arDate(iso);
  }
  function money(n) {
    const v = Number(n) || 0;
    return (Math.round(v * 100) / 100).toLocaleString('en-US') + ' ج.م';
  }
  function subInfo(t) {
    if (t.is_demo) return { k: 'demo', text: 'ديمو' };
    if (t.status !== 'active') return { k: 'bad', text: 'موقوف' };
    if (t.sub_status === 'active') return { k: 'ok', text: 'مشترك' };
    if (t.sub_status === 'trial') {
      const left = t.trial_ends_at ? Math.max(0, Math.ceil((new Date(t.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
      if (left > 0) return { k: 'trial', text: 'تجربة · ' + left + ' يوم' };
      return t.menu_live === false ? { k: 'bad', text: 'انتهت · المنيو واقف' } : { k: 'warn', text: 'انتهت · المنيو شغّال' };
    }
    return t.menu_live === false ? { k: 'bad', text: 'متوقف · المنيو واقف' } : { k: 'warn', text: 'متوقف · المنيو شغّال' };
  }
  function subPill(t) { const i = subInfo(t); return el('span', 'pill ' + i.k, i.text); }
  let toastTimer = null;
  function toast(msg) {
    let t = document.getElementById('saToast');
    if (!t) {
      t = el('div', 'sa-toast');
      t.id = 'saToast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  function authMsg(text, kind) {
    $('authMsg').innerHTML = '';
    if (text) $('authMsg').appendChild(el('div', 'msg ' + (kind || 'err'), text));
  }
  function tenantById(id) {
    for (let i = 0; i < S.tenants.length; i++) if (S.tenants[i].id === id) return S.tenants[i];
    return null;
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

  /* ---------- tabs ---------- */
  const TABS = [
    { id: 'overview', label: 'نظرة عامة', ico: ICO.chart, glyph: '◔' },
    { id: 'cafes', label: 'المطاعم', ico: ICO.store, glyph: '⌂' },
    { id: 'orders', label: 'الأوردرات', ico: ICO.cart, glyph: '↧' },
    { id: 'codes', label: 'الأكواد', ico: ICO.tag, glyph: '٪' },
    { id: 'settings', label: 'الإعدادات', ico: ICO.gear, glyph: '⚙' }
  ];
  function renderTabs() {
    const bar = $('tabs');
    bar.innerHTML = '';
    TABS.forEach(function (t) {
      const b = el('button', S.tab === t.id ? 'on' : '');
      const ic = el('i', '', t.glyph || '');
      b.appendChild(ic);
      b.appendChild(document.createTextNode(t.label));
      b.onclick = function () { S.tab = t.id; renderTabs(); renderTab(); };
      bar.appendChild(b);
    });
  }
  function renderTab() {
    const v = $('view');
    v.innerHTML = '';
    if (S.tab === 'overview') return renderOverview(v);
    if (S.tab === 'cafes') return renderCafes(v);
    if (S.tab === 'orders') return renderOrders(v);
    if (S.tab === 'codes') return renderCodes(v);
    return renderSettings(v);
  }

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
          'الأزرار مش هتشتغل لحد ما الحساب يتحوّل لسوبر أدمن.';
        const host = $('mainView');
        host.insertBefore(box, host.firstChild);
      }
    } catch (e) { }
    $('logout').onclick = function () { API.signOut(); };
    $('refresh').onclick = function () { refresh(true); };
    $('qrBack').onclick = function () {
      $('qrView').classList.add('hide'); $('mainView').classList.remove('hide');
      $('qrTools').style.display = '';
    };
    $('printBtn').onclick = function () { window.print(); };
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
    renderTabs();
    await load();
  }

  async function load() {
    const v = $('view');
    v.innerHTML = '<p class="sa-load">بيحمّل…</p>';

    /* الكافيهات */
    let rows = null;
    try { rows = await API.rpc('admin_tenant_list'); } catch (e) { rows = null; }
    try {
      const allTables = await API.select('tables', { select: 'id,tenant_id,code,label', order: 'code.asc' }) || [];
      S.tablesRows = {};
      allTables.forEach(function (x) { (S.tablesRows[x.tenant_id] = S.tablesRows[x.tenant_id] || []).push(x); });
    } catch (e) { S.tablesRows = {}; }
    S.tablesBy = {};
    Object.keys(S.tablesRows).forEach(function (k) { S.tablesBy[k] = S.tablesRows[k].length; });

    if (Array.isArray(rows)) {
      S.tenants = rows;
    } else {
      const [t, items] = await Promise.all([
        API.select('tenants', { select: '*', order: 'created_at.asc' }),
        API.select('items', { select: 'id,tenant_id' })
      ]);
      const counts = {};
      (items || []).forEach(function (i) { counts[i.tenant_id] = (counts[i.tenant_id] || 0) + 1; });
      S.tenants = (t || []).map(function (x) {
        x.items = counts[x.id] || 0;
        x.tables = (S.tablesRows[x.id] || []).length;
        return x;
      });
    }
    S.tenants.forEach(function (t) { if (t.tables == null) t.tables = (S.tablesRows[t.id] || []).length; });

    /* الأوردرات (آخر ٣٠٠) */
    try {
      S.orders = await API.select('orders', {
        select: 'id,number,tenant_id,table_code,status,total,created_at',
        order: 'created_at.desc', limit: 300
      }) || [];
      S.ordersOk = true;
    } catch (e) { S.orders = []; S.ordersOk = false; }

    /* أكواد الخصم */
    try {
      S.offers = await API.select('offers', {
        select: 'id,tenant_id,title,code,discount_percent,is_active,min_total,created_at',
        order: 'created_at.desc', limit: 300
      }) || [];
      S.offersOk = true;
    } catch (e) { S.offers = []; S.offersOk = false; }

    /* آخر نشاط لكل كافيه */
    S.lastOrder = {};
    S.orders.forEach(function (o) {
      if (!S.lastOrder[o.tenant_id]) S.lastOrder[o.tenant_id] = o.created_at;
    });
    renderStats();
    renderTab();
  }
  async function refresh(showMsg) {
    await load();
    if (showMsg) {
      const v = $('view');
      const m = el('div', 'msg ok', 'اتحدّث');
      m.style.margin = '0 0 10px';
      v.insertBefore(m, v.firstChild);
      setTimeout(function () { if (m.parentNode) m.remove(); }, 1600);
    }
  }

  function renderStats() {
    const st = $('stats');
    st.innerHTML = '';
    const real = S.tenants.filter(function (x) { return !x.is_demo; });
    const active = real.filter(function (x) { return x.status === 'active' && x.menu_live !== false; });
    const paused = real.length - active.length;
    const today = S.orders.filter(function (o) { return Date.now() - new Date(o.created_at).getTime() < 86400000; }).length;
    const d30 = S.orders.filter(function (o) { return Date.now() - new Date(o.created_at).getTime() < 30 * 86400000; }).length;
    [
      ['' + real.length, 'كافيه'],
      ['' + active.length + '/' + paused, 'شغّال/واقف'],
      ['' + today, 'أوردر النهارده'],
      ['' + d30, 'أوردر ٣٠ يوم']
    ].forEach(function (p) {
      const c = el('div', 'stat');
      c.appendChild(el('b', '', p[0]));
      c.appendChild(el('span', '', p[1]));
      st.appendChild(c);
    });
  }

  /* ---------- overview ---------- */
  function renderOverview(v) {
    const real = S.tenants.filter(function (x) { return !x.is_demo; });
    const trial = real.filter(function (x) { return x.sub_status === 'trial' && x.status === 'active'; });
    const paid = real.filter(function (x) { return x.sub_status === 'active' && x.status === 'active'; });

    const quick = el('div', 'sa-quick');
    const mk = function (label, ico, fn, primary) {
      const b = el('button', 'sa-qb' + (primary ? ' primary' : ''));
      b.innerHTML = ico + '<span>' + label + '</span>';
      b.onclick = fn;
      quick.appendChild(b);
    };
    mk('كافيه جديد', ICO.plus, function () { newCafeSheet(); }, true);
    mk('الأوردرات', ICO.cart, function () { S.tab = 'orders'; renderTabs(); renderTab(); });
    mk('طباعة كل الأكواد', ICO.qr, function () { printAll(); });
    v.appendChild(quick);

    const cards = el('div', 'sa-mini-grid');
    [['تجربة', trial.length, 'trial'], ['مشترك', paid.length, 'ok'], ['واقف', real.length - paid.length - trial.length, 'bad']].forEach(function (x) {
      const c = el('div', 'sa-mini');
      c.appendChild(el('b', '', '' + x[1]));
      c.appendChild(el('span', '', x[0]));
      cards.appendChild(c);
    });
    v.appendChild(cards);

    /* توب الكافيهات بالأوردرات */
    v.appendChild(el('h2', 'sa-h2', 'الأكتر طلبات (٣٠ يوم)'));
    if (!S.ordersOk) {
      v.appendChild(el('p', 'sa-note', 'مش قادر أقرأ الأوردرات دلوقتي. باقي الصفحة شغالة.'));
    }
    const cut = Date.now() - 30 * 86400000;
    const byTenant = {};
    S.orders.forEach(function (o) {
      if (new Date(o.created_at).getTime() < cut) return;
      const k = o.tenant_id;
      byTenant[k] = byTenant[k] || { n: 0, total: 0 };
      byTenant[k].n++;
      byTenant[k].total += Number(o.total) || 0;
    });
    const ranked = Object.keys(byTenant).map(function (k) {
      const t = tenantById(k) || { name: 'كافيه محذوف', slug: '' };
      return { t: t, n: byTenant[k].n, total: byTenant[k].total };
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);

    if (!ranked.length) {
      v.appendChild(el('p', 'sa-note', 'مفيش أوردرات في آخر ٣٠ يوم.'));
    } else {
      const max = ranked[0].n || 1;
      const list = el('div', 'sa-rank');
      ranked.forEach(function (r, i) {
        const row = el('div', 'sa-rank-row');
        const top = el('div', 'sa-rank-top');
        top.appendChild(el('b', '', (i + 1) + '. ' + r.t.name));
        top.appendChild(el('span', '', r.n + ' أوردر · ' + money(r.total)));
        row.appendChild(top);
        const bar = el('div', 'sa-bar');
        const fill = el('i');
        fill.style.width = Math.max(6, Math.round(r.n / max * 100)) + '%';
        bar.appendChild(fill);
        row.appendChild(bar);
        row.onclick = function () { cafeSheet(r.t); };
        list.appendChild(row);
      });
      v.appendChild(list);
    }

    /* آخر الأوردرات */
    v.appendChild(el('h2', 'sa-h2', 'آخر الأوردرات'));
    const feed = S.orders.slice(0, 5);
    if (!feed.length) v.appendChild(el('p', 'sa-note', 'مفيش أوردرات لسه.'));
    feed.forEach(function (o) { v.appendChild(orderRow(o)); });

    /* محتاج متابعة */
    const need = real.filter(function (x) { return x.status === 'active' && x.sub_status === 'trial'; });
    if (need.length) {
      v.appendChild(el('h2', 'sa-h2', 'تجارب شغالة'));
      need.slice(0, 5).forEach(function (t) {
        const row = el('div', 'trow');
        row.appendChild(el('div', 'dot'));
        const info = el('div', 'info');
        info.appendChild(el('b', '', t.name));
        const m = el('div', 'tline');
        m.appendChild(subPill(t));
        info.appendChild(m);
        row.appendChild(info);
        row.onclick = function () { cafeSheet(t); };
        v.appendChild(row);
      });
    }
  }

  /* ---------- cafés ---------- */
  function renderCafes(v) {
    const bar = el('div', 'sa-search');
    const inp = el('input');
    inp.type = 'search'; inp.placeholder = 'ابحث باسم الكافيه أو اللينك'; inp.value = S.q;
    inp.oninput = function () { S.q = inp.value; renderCafeList(); };
    bar.appendChild(inp);
    const add = el('button', 'sa-add');
    add.innerHTML = ICO.plus;
    add.onclick = function () { newCafeSheet(); };
    bar.appendChild(add);
    v.appendChild(bar);

    const list = el('div');
    list.id = 'cafeList';
    v.appendChild(list);
    renderCafeList();
  }
  function renderCafeList() {
    const list = $('cafeList');
    if (!list) return;
    list.innerHTML = '';
    const q = S.q.trim().toLowerCase();
    const rows = S.tenants.filter(function (t) {
      if (!q) return true;
      return ((t.name || '') + ' ' + (t.slug || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) {
      list.appendChild(el('p', 'sa-note', S.tenants.length ? 'مفيش نتايج للبحث.' : 'مفيش كافيهات. اضغط + تضيف أول كافيه.'));
      return;
    }
    rows.forEach(function (t) {
      const row = el('div', 'trow sa-cafe');
      row.appendChild(el('div', 'dot' + (t.status === 'active' && t.menu_live !== false ? '' : ' off')));
      const info = el('div', 'info');
      info.appendChild(el('b', '', t.name));
      const meta = el('div', 'tline');
      meta.appendChild(el('span', '', (t.orders || 0) + ' أوردر · ' + (t.items || 0) + ' صنف' +
        (t.max_items == null ? ' · بلا حد' : ' / ' + t.max_items)));
      meta.appendChild(subPill(t));
      info.appendChild(meta);
      const sub = el('div', 'tline');
      const last = S.lastOrder && S.lastOrder[t.id];
      sub.appendChild(el('span', '', '/menu.html?c=' + (t.slug || '') + (last ? ' · آخر أوردر ' + relTime(last) : ' · مفيش أوردرات')));
      info.appendChild(sub);
      row.appendChild(info);

      const acts = el('div', 'acts');
      const qb = el('button', 'mini'); qb.innerHTML = ICO.qr; qb.title = 'كيو ار';
      qb.onclick = function (e) { e.stopPropagation(); showQR(t); };
      const eb = el('button', 'mini'); eb.innerHTML = ICO.pencil; eb.title = 'تعديل';
      eb.onclick = function (e) { e.stopPropagation(); cafeSheet(t); };
      const pb = el('button', 'mini'); pb.innerHTML = ICO.power;
      pb.title = t.status === 'active' ? 'إيقاف' : 'تشغيل';
      pb.onclick = function (e) { e.stopPropagation(); toggleStatus(t); };
      acts.appendChild(qb); acts.appendChild(eb); acts.appendChild(pb);
      row.appendChild(acts);
      row.onclick = function () { cafeSheet(t); };
      list.appendChild(row);
    });
  }
  async function toggleStatus(t) {
    const next = t.status === 'active' ? 'suspended' : 'active';
    if (!confirm((next === 'suspended' ? 'توقف منيو ' : 'تشغّل منيو ') + t.name + '؟')) return;
    try {
      await API.rpc('admin_set_status', { p_tenant: t.id, p_status: next });
      t.status = next;
      renderStats(); renderTab();
    } catch (e) { alert(humanErr(e)); }
  }

  /* ---------- orders ---------- */
  function orderRow(o) {
    const t = tenantById(o.tenant_id);
    const row = el('div', 'sa-order');
    const top = el('div', 'sa-order-top');
    const left = el('div');
    left.appendChild(el('b', '', '#' + (o.number || '—')));
    left.appendChild(el('span', '', (t ? t.name : 'كافيه') + (o.table_code ? ' · ' + o.table_code : '')));
    top.appendChild(left);
    const pill = el('span', 'pill ' + (STATUS_K[o.status] || 'warn'), STATUS[o.status] || o.status);
    top.appendChild(pill);
    row.appendChild(top);
    const bot = el('div', 'sa-order-bot');
    bot.appendChild(el('b', '', money(o.total)));
    bot.appendChild(el('span', '', relTime(o.created_at)));
    row.appendChild(bot);
    if (t) row.onclick = function () { cafeSheet(t); };
    return row;
  }
  function renderOrders(v) {
    if (!S.ordersOk) {
      v.appendChild(el('p', 'sa-note', 'مش قادر أقرأ جدول الأوردرات. اتأكد إن صلاحيات السوبر أدمن شغالة، وبعدين اضغط تحديث.'));
    }
    const f1 = el('div', 'sa-filters');
    const sel = el('select');
    const o0 = el('option', '', 'كل الكافيهات'); o0.value = '';
    sel.appendChild(o0);
    S.tenants.forEach(function (t) {
      const o = el('option', '', t.name); o.value = t.id;
      if (S.oFilter.tenant === t.id) o.selected = true;
      sel.appendChild(o);
    });
    sel.onchange = function () { S.oFilter.tenant = sel.value; renderTab(); };
    f1.appendChild(sel);
    v.appendChild(f1);

    const chips = el('div', 'chips sa-chips');
    [['', 'الكل'], ['new', 'جديد'], ['preparing', 'بيتحضّر'], ['ready', 'جاهز'], ['done', 'اتسلّم'], ['canceled', 'ملغي']].forEach(function (x) {
      const c = el('button', 'chip' + (S.oFilter.status === x[0] ? ' on' : ''), x[1]);
      c.onclick = function () { S.oFilter.status = x[0]; renderTab(); };
      chips.appendChild(c);
    });
    v.appendChild(chips);

    const rows = S.orders.filter(function (o) {
      if (S.oFilter.tenant && o.tenant_id !== S.oFilter.tenant) return false;
      if (S.oFilter.status && o.status !== S.oFilter.status) return false;
      return true;
    });
    v.appendChild(el('p', 'sa-note', rows.length + ' أوردر' + (S.orders.length >= 300 ? ' (آخر ٣٠٠ أوردر)' : '')));
    if (!rows.length) v.appendChild(el('p', 'sa-note', 'مفيش أوردرات بالفلتر ده.'));
    rows.slice(0, 120).forEach(function (o) { v.appendChild(orderRow(o)); });
  }

  /* ---------- codes ---------- */
  function renderCodes(v) {
    if (!S.offersOk) {
      v.appendChild(el('p', 'sa-note', 'مش قادر أقرأ جدول العروض/الأكواد دلوقتي.'));
    }
    const withCode = S.offers.filter(function (o) { return o.code; });
    const bar = el('div', 'sa-search');
    const inp = el('input');
    inp.type = 'search'; inp.placeholder = 'ابحث بكود أو اسم العرض'; inp.value = S.cFilter;
    inp.oninput = function () { S.cFilter = inp.value; renderCodeList(); };
    bar.appendChild(inp);
    v.appendChild(bar);
    v.appendChild(el('p', 'sa-note', withCode.length + ' كود خصم على المنصة'));
    const list = el('div');
    list.id = 'codeList';
    v.appendChild(list);
    renderCodeList();
  }
  function renderCodeList() {
    const list = $('codeList');
    if (!list) return;
    list.innerHTML = '';
    const q = (S.cFilter || '').trim().toLowerCase();
    const rows = S.offers.filter(function (o) { return o.code; }).filter(function (o) {
      if (!q) return true;
      const t = tenantById(o.tenant_id) || {};
      return ((o.code || '') + ' ' + (o.title || '') + ' ' + (t.name || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) { list.appendChild(el('p', 'sa-note', 'مفيش أكواد خصم لسه. صاحب الكافيه بيضيفها من لوحته في تاب «العروض».')); return; }
    rows.forEach(function (o) {
      const t = tenantById(o.tenant_id) || { name: 'كافيه' };
      const row = el('div', 'sa-code');
      const left = el('div', 'sa-code-l');
      left.appendChild(el('b', '', o.code));
      left.appendChild(el('span', '', t.name + ' · ' + (o.title || '')));
      row.appendChild(left);
      const right = el('div', 'sa-code-r');
      if (o.discount_percent) right.appendChild(el('span', 'pill ok', Math.round(o.discount_percent) + '%'));
      right.appendChild(el('span', 'pill ' + (o.is_active ? 'ok' : 'bad'), o.is_active ? 'شغّال' : 'موقوف'));
      row.appendChild(right);
      list.appendChild(row);
    });
  }

  /* ---------- settings ---------- */
  function renderSettings(v) {
    v.appendChild(el('h2', 'sa-h2', 'حساب السوبر'));
    const card = el('div', 'sa-card');
    const line = function (k, val) {
      const r = el('div', 'sa-kv');
      r.appendChild(el('span', '', k));
      r.appendChild(el('b', '', val || '—'));
      card.appendChild(r);
    };
    line('الإيميل', S.profile && S.profile.email);
    line('الدور', S.profile && S.profile.role);
    line('Build', (window.CFG && CFG.build) || '');
    v.appendChild(card);

    v.appendChild(el('h2', 'sa-h2', 'اللينك الأساسي'));
    const c2 = el('div', 'sa-card');
    const base = (window.CFG && CFG.menuBase) ? CFG.menuBase() : '';
    const kb = el('div', 'sa-kv');
    kb.appendChild(el('span', '', 'كل الأكواد بتتولد على'));
    const bv = el('b', '', base.replace('/menu.html', ''));
    bv.dir = 'ltr';
    kb.appendChild(bv);
    c2.appendChild(kb);
    const note = el('p', 'sa-note', 'غيّر الدومين من سطر واحد في assets/config.js (CFG.base). الأكواد القديمة على github.io بتفضل شغالة.');
    note.style.margin = '8px 0 0';
    c2.appendChild(note);
    v.appendChild(c2);

    v.appendChild(el('h2', 'sa-h2', 'الخطة الافتراضية'));
    const c3 = el('div', 'sa-card');
    const pl = (window.CFG && CFG.plan) || {};
    const put = function (k, val) {
      const r = el('div', 'sa-kv');
      r.appendChild(el('span', '', k));
      r.appendChild(el('b', '', val));
      c3.appendChild(r);
    };
    put('اسم الخطة', pl.name || '—');
    put('أيام التجربة', pl.trialDays != null ? pl.trialDays + ' يوم' : '—');
    put('أقصى أصناف', pl.maxItems != null ? pl.maxItems : '—');
    put('أيام السماح', pl.graceDays != null ? pl.graceDays : '—');
    v.appendChild(c3);

    v.appendChild(el('h2', 'sa-h2', 'أدوات'));
    const tools = el('div', 'sa-tools');
    const t1 = el('button', 'sa-qb');
    t1.innerHTML = ICO.qr + '<span>طباعة كيو ار كل الكافيهات</span>';
    t1.onclick = function () { printAll(); };
    tools.appendChild(t1);
    const t2 = el('button', 'sa-qb');
    t2.innerHTML = ICO.menu + '<span>افتح المنيو العام</span>';
    t2.onclick = function () { window.open((window.CFG && CFG.menuBase) ? CFG.menuBase() : 'menu.html', '_blank'); };
    tools.appendChild(t2);
    const t3 = el('button', 'sa-qb');
    t3.innerHTML = ICO.power + '<span>تسجيل الخروج</span>';
    t3.onclick = function () { API.signOut(); };
    tools.appendChild(t3);
    v.appendChild(tools);
  }

  /* ---------- café detail ---------- */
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

  function planSection(t) {
    const sec = el('div', 'sa-sec');
    sec.appendChild(el('h2', '', 'الاشتراك')).style.cssText = 'font-size:16px;margin:0 0 6px';
    const info = subInfo(t);
    const line = el('p', '', info.text);
    line.style.cssText = 'font-size:12.5px;margin:0 0 4px;font-weight:700';
    sec.appendChild(line);
    const dates = el('p', 'sa-note',
      (t.sub_status === 'trial' ? ('نهاية التجربة: ' + (arDate(t.trial_ends_at) || '—') + ' · ') : '') +
      'مدفوع لحد: ' + (arDate(t.paid_until) || '—') +
      ' · المنيو للزوار: ' + (t.menu_live === false ? 'واقف' : 'شغّال'));
    sec.appendChild(dates);
    const farAhead = t.paid_until && (new Date(t.paid_until).getTime() - Date.now()) > 365 * 86400000;
    if (farAhead) {
      const w = el('p', 'sa-note');
      w.style.cssText = 'color:#8A3B00;font-weight:700';
      w.textContent = 'التاريخ بعيد أكتر من سنة — كل ضغطة على الأزرار بتزوّد عليه. تقدر تحدده بالظبط من «اضبط نهاية الاشتراك» تحت.';
      sec.appendChild(w);
    }
    const grid = el('div', 'sa-grid2');
    const act = function (label, fn, doneMsg) {
      const b = el('button', 'btn sm', label);
      b.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800';
      b.onclick = async function () {
        b.disabled = true;
        b.textContent = '...';
        try {
          await fn();
          await load();
          const fresh = tenantById(t.id) || t;
          if (doneMsg) toast(doneMsg(fresh));
          cafeSheet(fresh);
        } catch (e) {
          b.disabled = false;
          b.textContent = label;
          const m = (e && e.message) || '';
          if (/not allowed/i.test(m)) alert('قاعدة البيانات شايفة حسابك مش سوبر أدمن، فمش مسموح بتغيير الاشتراك. اتأكد إن role في profiles = super.');
          else if (/permission denied|does not exist|404/i.test(m)) alert('الدالة مش موجودة أو مش متاحة: ' + m);
          else alert(humanErr(e));
        }
      };
      return b;
    };
    const fmt = function (iso) { return arDate(iso) || '—'; };
    grid.appendChild(act('فعّل شهر', function () { return API.rpc('admin_set_plan', { p_tenant: t.id, p_months: 1 }); },
      function (x) { return 'اتفعّل شهر · مدفوع لحد ' + fmt(x.paid_until); }));
    grid.appendChild(act('فعّل ٣ شهور', function () { return API.rpc('admin_set_plan', { p_tenant: t.id, p_months: 3 }); },
      function (x) { return 'اتفعّل ٣ شهور · مدفوع لحد ' + fmt(x.paid_until); }));
    grid.appendChild(act('فعّل سنة', function () { return API.rpc('admin_set_plan', { p_tenant: t.id, p_months: 12 }); },
      function (x) { return 'اتفعّل سنة · مدفوع لحد ' + fmt(x.paid_until); }));
    grid.appendChild(act('تجربة +٧ أيام', function () { return API.rpc('admin_extend_trial', { p_tenant: t.id, p_days: 7 }); },
      function (x) { return 'التجربة بقت لحد ' + fmt(x.trial_ends_at); }));
    grid.appendChild(act('تجربة +٣٠ يوم', function () { return API.rpc('admin_extend_trial', { p_tenant: t.id, p_days: 30 }); },
      function (x) { return 'التجربة بقت لحد ' + fmt(x.trial_ends_at); }));
    grid.appendChild(act('وقّف الاشتراك', function () { return API.rpc('admin_set_sub_status', { p_tenant: t.id, p_status: 'canceled' }); },
      function () { return 'الاشتراك اتوقف'; }));
    sec.appendChild(grid);

    /* تحديد نهاية الاشتراك بالظبط */
    const untilBox = el('div', 'sa-cap');
    untilBox.appendChild(el('b', '', 'اضبط نهاية الاشتراك'));
    const untilRow = el('div', 'sa-cap-row');
    const dIn = el('input');
    dIn.type = 'date';
    dIn.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);border-radius:12px;padding:10px 12px;text-align:center';
    if (t.paid_until) {
      const d0 = new Date(t.paid_until);
      if (!isNaN(d0.getTime())) dIn.value = d0.toISOString().slice(0, 10);
    }
    const plus = function (days) {
      const base = dIn.value ? new Date(dIn.value + 'T12:00:00') : new Date();
      base.setDate(base.getDate() + days);
      dIn.value = base.toISOString().slice(0, 10);
    };
    const q1 = el('button', 'sa-chipbtn', '+ شهر');
    q1.onclick = function () { plus(30); };
    const q2 = el('button', 'sa-chipbtn', '+ سنة');
    q2.onclick = function () { plus(365); };
    untilRow.appendChild(dIn); untilRow.appendChild(q1); untilRow.appendChild(q2);
    untilBox.appendChild(untilRow);
    const untilSave = el('button', 'btn sm', 'احفظ نهاية الاشتراك');
    untilSave.style.cssText = 'width:100%;margin-top:8px;background:var(--accent);color:#2B1A2E;font-weight:800';
    untilSave.onclick = async function () {
      if (!dIn.value) { alert('اختار التاريخ الأول'); return; }
      untilSave.disabled = true;
      try {
        await API.rpc('admin_set_paid_until', { p_tenant: t.id, p_until: dIn.value + 'T23:59:59' });
        await load();
        const fresh = tenantById(t.id) || t;
        toast('الاشتراك شغّال لحد ' + fmt(fresh.paid_until));
        cafeSheet(fresh);
      } catch (e) {
        const m = (e && e.message) || '';
        if (/does not exist|404|PGRST202/i.test(m)) alert('محتاج تشغّل دالة admin_set_paid_until الأول (سطرين SQL).');
        else alert(humanErr(e));
      }
      untilSave.disabled = false;
    };
    untilBox.appendChild(untilSave);
    sec.appendChild(untilBox);

    /* حد الأصناف: رقم أو «بلا حد» */
    const capBox = el('div', 'sa-cap');
    capBox.appendChild(el('b', '', 'حد الأصناف'));
    const capNow = el('p', 'sa-note', 'دلوقتي: ' + (t.max_items == null ? 'بلا حد' : (t.max_items + ' صنف')));
    capBox.appendChild(capNow);
    const capRow = el('div', 'sa-cap-row');
    const capIn = el('input');
    capIn.type = 'number'; capIn.min = '1'; capIn.max = '9999';
    capIn.value = t.max_items == null ? 30 : t.max_items;
    capIn.style.cssText = 'flex:1;background:#fff;border:1.5px solid var(--sand);border-radius:12px;padding:10px 12px;text-align:center';
    const unlimWrap = el('label', 'sa-cap-unlim');
    const unlim = el('input');
    unlim.type = 'checkbox';
    unlim.checked = t.max_items == null;
    capIn.disabled = unlim.checked;
    unlim.onchange = function () { capIn.disabled = unlim.checked; };
    unlimWrap.appendChild(unlim);
    unlimWrap.appendChild(el('span', '', 'بلا حد'));
    capRow.appendChild(capIn); capRow.appendChild(unlimWrap);
    capBox.appendChild(capRow);
    const capSave = el('button', 'btn sm', 'احفظ حد الأصناف');
    capSave.style.cssText = 'width:100%;margin-top:8px;background:var(--accent);color:#2B1A2E;font-weight:800';
    capSave.onclick = async function () {
      capSave.disabled = true;
      const val = unlim.checked ? null : Math.max(1, Number(capIn.value) || 0);
      try {
        await API.rpc('admin_set_item_cap', { p_tenant: t.id, p_items: val });
        t.max_items = val;
        capNow.textContent = 'دلوقتي: ' + (val == null ? 'بلا حد' : (val + ' صنف'));
        const idx = S.tenants.findIndex(function (x) { return x.id === t.id; });
        if (idx > -1) S.tenants[idx].max_items = val;
      } catch (e) {
        alert(/function|does not exist|404/i.test((e && e.message) || '')
          ? 'محتاج تشغّل ملف SQL بتاع حد الأصناف الأول (admin_set_item_cap).'
          : humanErr(e));
      }
      capSave.disabled = false;
    };
    capBox.appendChild(capSave);
    sec.appendChild(capBox);
    return sec;
  }

  function cafeSheet(t) {
    const d = Object.assign({}, t);
    const w = el('div');
    w.appendChild(sheetHead(t.name));

    const head = el('div', 'sa-sheet-head');
    head.appendChild(subPill(t));
    const openM = el('button', 'btn sm', 'افتح المنيو');
    openM.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800;flex:0 0 auto';
    openM.onclick = function () { window.open('menu.html?c=' + t.slug, '_blank'); };
    head.appendChild(openM);
    w.appendChild(head);

    const stats = el('div', 'sa-sheet-stats');
    [['أوردرات', t.orders || 0], ['أصناف', t.items || 0], ['ترابيزات', t.tables || 0]].forEach(function (x) {
      const c = el('div', 'sa-mini');
      c.appendChild(el('b', '', '' + x[1]));
      c.appendChild(el('span', '', x[0]));
      stats.appendChild(c);
    });
    w.appendChild(stats);

    /* بيانات الكافيه */
    w.appendChild(el('h2', 'sa-h3', 'البيانات'));
    const f1 = el('div', 'field'); f1.appendChild(el('label', '', 'اسم الكافيه'));
    const nIn = el('input'); nIn.value = d.name || '';
    nIn.oninput = function () { d.name = nIn.value; };
    f1.appendChild(nIn); w.appendChild(f1);

    const f2 = el('div', 'field');
    f2.appendChild(el('label', '', 'لينك المنيو'));
    const sIn = el('input');
    sIn.value = d.slug || ''; sIn.dir = 'ltr'; sIn.autocomplete = 'off'; sIn.spellcheck = false;
    f2.appendChild(sIn);
    const prev = el('p', 'sa-note');
    prev.style.direction = 'ltr'; prev.style.textAlign = 'right'; prev.style.wordBreak = 'break-all';
    f2.appendChild(prev);
    const warn = el('p', '');
    warn.style.cssText = 'font-size:12px;margin:2px 2px 0;font-weight:700';
    f2.appendChild(warn);
    const slugState = { ok: true };
    const base = (window.CFG && CFG.menuBase) ? CFG.menuBase() : new URL('menu.html', location.href).toString();
    const checkSlug = function (raw) {
      const taken = S.tenants.some(function (x) { return x.slug === d.slug && x.id !== t.id; });
      const bad = /[^a-z0-9-]/.test(raw || '');
      let msg = 'الاسم متاح', color = '#1f7a4d', ok = true;
      if (taken) { msg = 'محجوز لكافيه تاني'; color = 'var(--red)'; ok = false; }
      else if (bad) { msg = 'حروف إنجليزي صغيرة وأرقام وشرطة بس'; color = '#a86b00'; }
      else if (!d.slug) { msg = 'اكتب اسم للينك'; color = 'var(--red)'; ok = false; }
      else if (d.slug.length < 2) { msg = 'قصير أوي'; color = 'var(--red)'; ok = false; }
      prev.textContent = base + '?c=' + (d.slug || '...');
      warn.textContent = msg; warn.style.color = color; slugState.ok = ok;
    };
    sIn.oninput = function () {
      const raw = sIn.value;
      const clean = raw.toLowerCase().replace(/[^a-z0-9-]/g, '');
      d.slug = clean;
      if (clean !== raw) sIn.value = clean;
      checkSlug(raw);
    };
    checkSlug(d.slug || '');
    w.appendChild(f2);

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

    const f5 = el('div', 'field'); f5.appendChild(el('label', '', 'اللوجو'));
    const lbox = el('div', 'upload');
    const pickLogo = IMGPICK.mount({
      host: lbox, tenantId: t.id,
      get: function () { return d.logo_url; },
      set: function (v) { d.logo_url = v; },
      emptyIcon: '', camIcon: ICO.pencil, label: 'تغيير',
      onError: function (m) { alert(m); }
    });
    f5.appendChild(lbox); f5.appendChild(pickLogo.wrap);
    w.appendChild(f5);

    const f7 = el('div', 'field'); f7.appendChild(el('label', '', 'عدد الترابيزات'));
    const tb = el('input'); tb.type = 'number'; tb.min = '1'; tb.max = '60';
    tb.value = (S.tablesBy[t.id] || d.tables || 1);
    tb.oninput = function () { d.tables = tb.value; };
    f7.appendChild(tb);
    f7.appendChild(el('p', 'sa-note', 'الكيو ار بيتولد لكل ترابيزة بالرقم ده.'));
    w.appendChild(f7);

    w.appendChild(planSection(t));

    /* المالك */
    const ownerSec = el('div', 'sa-sec');
    ownerSec.appendChild(el('h2', '', 'حساب صاحب الكافيه')).style.cssText = 'font-size:16px;margin:0 0 4px';
    const cur = el('p', 'sa-note', t.owner_email || t.owner_phone || 'مفيش مالك مربوط بالكافيه ده.');
    ownerSec.appendChild(cur);
    const oh = el('p', 'sa-note', 'لو الحساب جديد: اكتب رقم الموبايل وباسورد مؤقت. لو عنده حساب: اكتب رقمه وسيب الباسورد فاضي (أو اكتب باسورد جديد لتغييره).');
    ownerSec.appendChild(oh);
    const oe = el('div', 'field'); oe.appendChild(el('label', '', 'رقم موبايل صاحب الكافيه'));
    const oi = el('input'); oi.type = 'tel'; oi.dir = 'ltr'; oi.placeholder = '01012345678'; oi.inputMode = 'tel';
    oe.appendChild(oi); ownerSec.appendChild(oe);
    const op = el('div', 'field'); op.appendChild(el('label', '', 'باسورد (جديد أو تغيير)'));
    const pi = el('input'); pi.type = 'text'; pi.dir = 'ltr'; pi.placeholder = '6 حروف على الأقل';
    op.appendChild(pi); ownerSec.appendChild(op);
    const ob = el('button', 'btn sm', 'احفظ حساب المالك');
    ob.style.cssText = 'width:100%;background:var(--sand);color:var(--primary);font-weight:800';
    ob.onclick = async function () {
      const login = oi.value.trim();
      if (!login) { alert('اكتب رقم موبايل صاحب الكافيه'); return; }
      ob.disabled = true;
      try {
        if (pi.value) await API.rpc('admin_create_owner', { p_tenant: t.id, p_login: login, p_password: pi.value });
        else await API.rpc('admin_link_owner', { p_tenant: t.id, p_login: login });
        pi.value = '';
        alert('اتحفظ.');
        await load();
      } catch (e) { alert(humanErr(e)); }
      ob.disabled = false;
    };
    ownerSec.appendChild(ob);
    w.appendChild(ownerSec);

    /* أدوات */
    const toolsRow = el('div', 'sa-grid2');
    const qb = el('button', 'btn sm', 'كيو ار الترابيزات');
    qb.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800';
    qb.onclick = function () { closeSheet(); showQR(t); };
    toolsRow.appendChild(qb);
    const ordBtn = el('button', 'btn sm', 'أوردرات الكافيه');
    ordBtn.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800';
    ordBtn.onclick = function () {
      closeSheet();
      S.oFilter.tenant = t.id; S.oFilter.status = '';
      S.tab = 'orders'; renderTabs(); renderTab();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    toolsRow.appendChild(ordBtn);
    const ab = el('button', 'btn sm', 'لوحة الكافيه (أصنافه وأقسامه)');
    ab.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800';
    ab.onclick = function () { window.open('admin.html?t=' + t.id, '_blank'); };
    toolsRow.appendChild(ab);
    w.appendChild(toolsRow);

    const save = el('button', 'btn accent');
    save.style.cssText = 'width:100%;margin-top:14px';
    save.textContent = 'حفظ التعديلات';
    w.appendChild(save);
    save.onclick = async function () {
      if (!d.name || !d.name.trim()) { alert('اكتب اسم الكافيه'); return; }
      if (!slugState.ok) { alert(warn.textContent || 'اللينك مش مظبوط'); return; }
      save.disabled = true;
      const ordering = d.order_mode !== 'off';
      try {
        await API.update('tenants', { id: 'eq.' + t.id }, {
          name: d.name.trim(), slug: d.slug, phone: d.phone || null,
          whatsapp: d.whatsapp || null, address: d.address || null, theme: d.theme || 'caramel',
          logo_url: d.logo_url || null,
          order_mode: d.order_mode === 'off' ? (t.order_mode || 'inapp') : d.order_mode,
          ordering_enabled: ordering
        });
        if (Number(d.tables) && Number(d.tables) !== Number(S.tablesBy[t.id] || 0)) {
          try { await syncTablesFor(t.id, Number(d.tables)); }
          catch (e) { alert('الكافيه اتحفظ، بس الترابيزات مش اتظبطت: ' + ((e && e.message) || '')); }
        }
        closeSheet(); await load();
      } catch (e) { alert(humanErr(e)); save.disabled = false; }
    };

    const del = el('button', 'btn sm', 'حذف الكافيه');
    del.style.cssText = 'width:100%;margin:10px 0 24px;background:#FCEAE7;color:var(--red);font-weight:800';
    del.onclick = async function () {
      if (!confirm('حذف ' + t.name + ' بكل أصنافه وأوردراته؟ مفيش رجوع.')) return;
      try { await API.rpc('admin_delete_tenant', { p_tenant: t.id }); closeSheet(); await load(); }
      catch (e) { alert(humanErr(e)); }
    };
    w.appendChild(del);

    openSheet(w);
  }

  function newCafeSheet() {
    const d = { name: '', slug: '', phone: '', whatsapp: '', address: '', theme: 'caramel', logo_url: null, order_mode: 'inapp', tables: 6 };
    const w = el('div');
    w.appendChild(sheetHead('كافيه جديد'));

    const f1 = el('div', 'field'); f1.appendChild(el('label', '', 'اسم الكافيه'));
    const nIn = el('input'); nIn.placeholder = 'كافيه سمايل';
    nIn.oninput = function () { d.name = nIn.value; };
    f1.appendChild(nIn); w.appendChild(f1);

    const f2 = el('div', 'field');
    f2.appendChild(el('label', '', 'اسم اللينك بتاع المنيو'));
    const sIn = el('input'); sIn.dir = 'ltr'; sIn.placeholder = 'smile'; sIn.autocomplete = 'off';
    f2.appendChild(sIn);
    const base = (window.CFG && CFG.menuBase) ? CFG.menuBase() : new URL('menu.html', location.href).toString();
    const prev = el('p', 'sa-note');
    prev.style.direction = 'ltr'; prev.style.textAlign = 'right'; prev.style.wordBreak = 'break-all';
    const warn = el('p', '');
    warn.style.cssText = 'font-size:12px;margin:2px 2px 0;font-weight:700';
    f2.appendChild(prev); f2.appendChild(warn);
    const st = { ok: false };
    const check = function (raw) {
      const taken = S.tenants.some(function (x) { return x.slug === d.slug; });
      const bad = /[^a-z0-9-]/.test(raw || '');
      let msg = 'الاسم متاح', color = '#1f7a4d', ok = true;
      if (!d.slug) { msg = 'اكتب اسم للينك'; color = 'var(--red)'; ok = false; }
      else if (taken) { msg = 'محجوز لكافيه تاني'; color = 'var(--red)'; ok = false; }
      else if (bad) { msg = 'حروف إنجليزي صغيرة وأرقام وشرطة بس'; color = '#a86b00'; }
      else if (d.slug.length < 2) { msg = 'قصير أوي'; color = 'var(--red)'; ok = false; }
      prev.textContent = base + '?c=' + (d.slug || '...');
      warn.textContent = msg; warn.style.color = color; st.ok = ok;
    };
    sIn.oninput = function () {
      const raw = sIn.value;
      const clean = raw.toLowerCase().replace(/[^a-z0-9-]/g, '');
      d.slug = clean;
      if (clean !== raw) sIn.value = clean;
      check(raw);
    };
    check('');
    w.appendChild(f2);

    const two = el('div', 'two');
    [['phone', 'تليفون', '01000000000'], ['whatsapp', 'واتساب (بكود الدولة)', '201000000000']].forEach(function (f) {
      const box = el('div', 'field');
      box.appendChild(el('label', '', f[1]));
      const i = el('input'); i.placeholder = f[2]; i.dir = 'ltr';
      i.oninput = function () { d[f[0]] = i.value; };
      box.appendChild(i); two.appendChild(box);
    });
    w.appendChild(two);

    const f4 = el('div', 'field'); f4.appendChild(el('label', '', 'العنوان'));
    const aIn = el('input'); aIn.placeholder = 'القاهرة الجديدة';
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

    const f6 = el('div', 'field'); f6.appendChild(el('label', '', 'وضع الطلب'));
    const ms = el('select');
    [['inapp', 'الطلب من المنيو'], ['whatsapp', 'واتساب'], ['off', 'تصفح بس']].forEach(function (m) {
      const o = el('option', '', m[1]); o.value = m[0];
      if (m[0] === d.order_mode) o.selected = true;
      ms.appendChild(o);
    });
    ms.onchange = function () { d.order_mode = ms.value; };
    f6.appendChild(ms); w.appendChild(f6);

    const f7 = el('div', 'field'); f7.appendChild(el('label', '', 'عدد الترابيزات'));
    const tb = el('input'); tb.type = 'number'; tb.min = '1'; tb.max = '60'; tb.value = d.tables;
    tb.oninput = function () { d.tables = tb.value; };
    f7.appendChild(tb); w.appendChild(f7);

    const ownerSec = el('div', 'sa-sec');
    ownerSec.appendChild(el('h2', '', 'حساب صاحب الكافيه')).style.cssText = 'font-size:16px;margin:0 0 8px';
    const oe = el('div', 'field'); oe.appendChild(el('label', '', 'رقم موبايل صاحب الكافيه'));
    const oi = el('input'); oi.type = 'tel'; oi.dir = 'ltr'; oi.placeholder = '01012345678';
    oe.appendChild(oi); ownerSec.appendChild(oe);
    const op = el('div', 'field'); op.appendChild(el('label', '', 'باسورد مؤقت'));
    const pi = el('input'); pi.type = 'text'; pi.dir = 'ltr'; pi.placeholder = '6 حروف على الأقل';
    op.appendChild(pi); ownerSec.appendChild(op);
    w.appendChild(ownerSec);

    const save = el('button', 'btn accent');
    save.style.cssText = 'width:100%;margin:12px 0 24px';
    save.textContent = 'إضافة الكافيه';
    save.onclick = async function () {
      if (!d.name.trim()) { alert('اكتب اسم الكافيه'); return; }
      if (!st.ok) { alert(warn.textContent || 'اللينك مش مظبوط'); return; }
      save.disabled = true;
      try {
        const created = await API.rpc('admin_create_tenant', {
          p_name: d.name.trim(), p_slug: d.slug, p_phone: d.phone || null,
          p_whatsapp: d.whatsapp || null, p_theme: d.theme || 'caramel'
        });
        const row = Array.isArray(created) ? created[0] : created;
        const tid = row && row.id;
        if (tid) {
          await API.update('tenants', { id: 'eq.' + tid }, {
            address: d.address || null,
            order_mode: d.order_mode === 'off' ? 'inapp' : d.order_mode,
            ordering_enabled: d.order_mode !== 'off'
          });
          if (Number(d.tables)) { try { await syncTablesFor(tid, Number(d.tables)); } catch (e) { } }
          if (oi.value.trim()) {
            try {
              if (pi.value) await API.rpc('admin_create_owner', { p_tenant: tid, p_login: oi.value.trim(), p_password: pi.value });
              else await API.rpc('admin_link_owner', { p_tenant: tid, p_login: oi.value.trim() });
            } catch (e) { alert('الكافيه اتحفظ، بس حساب المالك مش اتربط: ' + e.message); }
          }
        }
        closeSheet(); await load();
      } catch (e) { alert(humanErr(e)); save.disabled = false; }
    };
    w.appendChild(save);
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
  function renderQR() {
    const t = S.qrTenant;
    if (!t) return;
    const rows = tenantTables(t.id);
    const grid = $('qrGrid');
    grid.innerHTML = '';
    $('printHead').textContent = t.name + ' · منيو الكيو ار';
    if (!rows.length) {
      const p = el('p', 'sa-note', 'مفيش ترابيزات للكافيه ده لسه. حدّد العدد فوق.');
      grid.appendChild(p);
      return;
    }
    rows.forEach(function (x, i) { grid.appendChild(qrCard(t, x, i)); });
  }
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
        const p = el('p', 'sa-note', 'مفيش ترابيزات');
        grid.appendChild(p);
      }
      rows.forEach(function (x, i) { grid.appendChild(qrCard(t, x, i)); });
    });
    setTimeout(function () { window.print(); }, 300);
  }

  boot();
})();
