/* kitchen display: open orders, big cards, sound on new order */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = { profile: null, tenant: null, orders: [], seen: {}, filter: 'open', timer: null, sound: true };

  const STATUS = { new: 'جديد', preparing: 'بيتحضّر', ready: 'جاهز', done: 'اتسلّم', canceled: 'ملغي' };

  try { S.sound = localStorage.getItem('tably_kitchen_sound') !== '0'; } catch (e) { }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function money(v) { return (Math.round(Number(v) * 100) / 100) + ' ج.م'; }
  function qtyText(it) {
    const q = Number(it && it.qty) || 0;
    return (it && it.unit === 'kg') ? (Math.round(q * 1000) / 1000) + ' كجم' : String(Math.round(q));
  }
  function ago(iso) {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return 'من ' + m + ' دقيقة';
    const h = Math.round(m / 60);
    return 'من ' + h + ' ساعة';
  }
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  /* ---------- sound ---------- */
  let actx = null;
  function beep(times) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const n = times || 2;
      for (let i = 0; i < n; i++) {
        const t0 = actx.currentTime + i * 0.34;
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(i % 2 ? 760 : 980, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        o.connect(g); g.connect(actx.destination);
        o.start(t0); o.stop(t0 + 0.3);
      }
    } catch (e) { }
  }
  function unlockAudio() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { }
  }
  document.addEventListener('click', unlockAudio, { once: true });

  /* ---------- auth ---------- */
  function toLoginId(v) {
    v = String(v || '').trim();
    if (v.indexOf('@') > -1) return v;
    let d = v.replace(/[^0-9]/g, '');
    if (d.slice(0, 2) === '00') d = d.slice(2);
    if (d.slice(0, 1) === '0') d = '20' + d.slice(1);
    if (d.length === 10 && d.slice(0, 1) === '1') d = '20' + d;
    return d + '@tably.app';
  }
  function authMsg(t) {
    const box = $('authMsg');
    box.innerHTML = '';
    if (t) box.appendChild(el('div', 'k-msg', t));
  }

  $('doLogin').onclick = async function () {
    const id = $('email').value.trim(), pw = $('password').value;
    if (!id || !pw) { authMsg('اكتب الرقم والباسورد.'); return; }
    $('doLogin').disabled = true; authMsg('');
    try {
      await API.login(toLoginId(id), pw);
      location.reload();
    } catch (e) {
      authMsg((e && e.message) || 'مش قادر أدخل.');
      $('doLogin').disabled = false;
    }
  };
  $('password').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('doLogin').click(); });

  /* ---------- boot ---------- */
  async function boot() {
    if (!API.session()) { $('auth').classList.remove('hide'); return; }
    try { S.profile = await API.profile(); } catch (e) { S.profile = null; }
    if (!S.profile) { $('auth').classList.remove('hide'); return; }

    const tid = new URLSearchParams(location.search).get('t');
    const tenantId = S.profile.role === 'super' ? tid : S.profile.tenant_id;
    if (!tenantId) {
      $('auth').classList.remove('hide');
      authMsg('الحساب ده مش مربوط بكافيه. ادخل بحساب صاحب الكافيه.');
      return;
    }
    try {
      const rows = await API.select('tenants', { select: 'id,name,slug,address', id: 'eq.' + tenantId, limit: 1 });
      if (!rows || !rows.length) throw new Error('مفيش كافيه');
      S.tenant = rows[0];
    } catch (e) {
      $('auth').classList.remove('hide');
      authMsg('مش لاقي بيانات الكافيه.');
      return;
    }

    $('auth').classList.add('hide');
    $('app').classList.remove('hide');
    document.title = 'المطبخ · ' + S.tenant.name;
    $('tname').textContent = S.tenant.name;
    $('tmeta').textContent = 'شاشة المطبخ · بتحدّث لوحدها كل ١٠ ثواني';

    $('soundBtn').classList.toggle('off', !S.sound);
    $('soundBtn').setAttribute('aria-pressed', String(S.sound));
    $('soundBtn').onclick = function () {
      S.sound = !S.sound;
      try { localStorage.setItem('tably_kitchen_sound', S.sound ? '1' : '0'); } catch (e) { }
      $('soundBtn').classList.toggle('off', !S.sound);
      $('soundBtn').setAttribute('aria-pressed', String(S.sound));
      if (S.sound) { unlockAudio(); beep(1); }
      toast(S.sound ? 'صوت الطلبات شغال' : 'صوت الطلبات مقفول');
    };
    $('fullBtn').onclick = function () {
      try {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen();
        else document.exitFullscreen();
      } catch (e) { toast('الشاشة الكاملة مش متاحة هنا'); }
    };
    $('outBtn').onclick = function () { API.signOut(); };

    Array.prototype.forEach.call($('filter').children, function (b) {
      b.onclick = function () {
        S.filter = b.getAttribute('data-f');
        Array.prototype.forEach.call($('filter').children, function (x) { x.classList.toggle('on', x === b); });
        render();
      };
    });

    try {
      const tbs = await API.select('tables', { select: 'code,label', tenant_id: 'eq.' + S.tenant.id });
      S.labels = {};
      (tbs || []).forEach(function (x) { S.labels[x.code] = x.label; });
    } catch (e) { S.labels = {}; }

    await load();
    S.timer = setInterval(load, 10000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  }

  async function load() {
    if (!S.tenant) return;
    let rows = [];
    try {
      rows = await API.select('orders', {
        select: 'id,number,table_code,status,total,note,created_at,order_items(name,qty,price,unit)',
        tenant_id: 'eq.' + S.tenant.id,
        order: 'created_at.desc',
        limit: '120'
      }) || [];
    } catch (e) {
      try {
        rows = await API.select('orders', {
          select: 'id,number,table_code,status,total,note,created_at,order_items(name,qty,price)',
          tenant_id: 'eq.' + S.tenant.id,
          order: 'created_at.desc',
          limit: '120'
        }) || [];
      } catch (e2) {
        $('live').classList.add('bad');
        return;
      }
    }
    $('live').classList.remove('bad');

    const fresh = rows.filter(function (o) { return o.status === 'new' && !S.seen[o.id]; });
    if (Object.keys(S.seen).length && fresh.length) beep(Math.min(3, fresh.length));
    rows.forEach(function (o) { S.seen[o.id] = 1; });

    S.orders = rows;
    render();
  }

  function visible() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return S.orders.filter(function (o) {
      if (S.filter === 'open') return o.status === 'new' || o.status === 'preparing' || o.status === 'ready';
      if (S.filter === 'done') return o.status === 'done' && new Date(o.created_at) >= today;
      return o.status === S.filter;
    });
  }

  function render() {
    const grid = $('grid');
    grid.innerHTML = '';
    const list = visible();

    const open = S.orders.filter(function (o) { return o.status === 'new' || o.status === 'preparing' || o.status === 'ready'; });
    const nNew = open.filter(function (o) { return o.status === 'new'; }).length;
    const nPrep = open.filter(function (o) { return o.status === 'preparing'; }).length;
    const nReady = open.filter(function (o) { return o.status === 'ready'; }).length;
    $('counts').innerHTML = '';
    [[nNew, 'جديد', 'new'], [nPrep, 'بيتحضّر', 'prep'], [nReady, 'جاهز', 'ready']].forEach(function (c) {
      const b = el('div', 'k-count ' + c[2]);
      b.appendChild(el('b', '', String(c[0])));
      b.appendChild(el('span', '', c[1]));
      $('counts').appendChild(b);
    });

    $('empty').classList.toggle('hide', list.length > 0);
    if (!list.length) return;

    list.forEach(function (o) {
      const card = el('article', 'k-order ' + o.status);
      const head = el('div', 'k-oh');
      const lbl = o.table_code ? ((S.labels && S.labels[o.table_code]) || ('ترابيزة ' + o.table_code)) : 'تيك أواي';
      head.appendChild(el('b', 'k-table', /ترابيزة|طاولة/.test(lbl) ? lbl : 'ترابيزة ' + lbl));
      head.appendChild(el('span', 'k-num', '#' + o.number));
      head.appendChild(el('span', 'k-ago', ago(o.created_at)));
      card.appendChild(head);

      const ul = el('ul', 'k-items');
      (o.order_items || []).forEach(function (it) {
        const li = el('li');
        li.appendChild(el('b', 'k-qty', '×' + qtyText(it)));
        li.appendChild(el('span', '', it.name));
        ul.appendChild(li);
      });
      card.appendChild(ul);

      if (o.note) card.appendChild(el('p', 'k-note', 'ملاحظة: ' + o.note));

      const foot = el('div', 'k-foot');
      foot.appendChild(el('span', 'k-total', money(o.total)));
      const acts = el('div', 'k-acts');
      const set = function (st, label, cls) {
        const b = el('button', 'k-btn ' + (cls || ''), label);
        b.onclick = async function () {
          b.disabled = true;
          try {
            await API.update('orders', { id: 'eq.' + o.id }, { status: st, updated_at: new Date().toISOString() });
            o.status = st;
            render();
          } catch (e) {
            b.disabled = false;
            toast('مش قادر أغيير الحالة: ' + ((e && e.message) || ''));
          }
        };
        return b;
      };
      if (o.status === 'new') acts.appendChild(set('preparing', 'ابدأ التحضير', 'k-primary'));
      if (o.status === 'new' || o.status === 'preparing') acts.appendChild(set('ready', 'جاهز', 'k-ok'));
      if (o.status === 'ready') acts.appendChild(set('done', 'اتسلّم', 'k-primary'));
      foot.appendChild(acts);
      card.appendChild(foot);
      grid.appendChild(card);
    });
  }

  boot().catch(function (e) { toast('مشكلة في التحميل: ' + ((e && e.message) || '')); });
})();
