/* tiny Supabase client - REST + Auth + Storage, no dependencies */
(function () {
  const U = CFG.url.replace(/\/$/, '');
  const K = CFG.key;
  const SKEY = 'tably_sess';

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } },
    set(s) { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); }
  };

  function qs(params) {
    const p = new URLSearchParams();
    Object.keys(params || {}).forEach(function (k) {
      const v = params[k];
      if (v === undefined || v === null) return;
      p.append(k, v);
    });
    const s = p.toString();
    return s ? '?' + s : '';
  }

  const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* طلب واحد. بيعيد المحاولة لو الشبكة قطعت في طلب قراءة (GET) بس —
     عشان ما نكررش طلب كتابة زي الأوردر أو الحفظ مرتين. */
  async function raw(path, opts) {
    opts = opts || {};
    const sess = store.get();
    const headers = Object.assign({ apikey: K }, opts.headers || {});
    if (sess && sess.access_token && !opts.anon) headers.Authorization = 'Bearer ' + sess.access_token;
    if (opts.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.json);
    }
    const method = (opts.method || 'GET').toUpperCase();
    const tries = method === 'GET' ? 3 : 1;
    let lastErr = null;
    for (let attempt = 0; attempt < tries; attempt++) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, opts.timeout || 20000) : null;
      let res, text;
      try {
        res = await fetch(U + path, { method: method, headers: headers, body: opts.body, signal: ctrl ? ctrl.signal : undefined });
        text = await res.text();
      } catch (e) {
        if (timer) clearTimeout(timer);
        lastErr = e;
        if (attempt + 1 < tries) { await sleep(600 * (attempt + 1)); continue; }
        break;
      }
      if (timer) clearTimeout(timer);
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) {
        // 502/503/504 = السيرفر نفسه واقع لحظة → يستاهل محاولة كمان في القراءة بس
        if (method === 'GET' && (res.status === 502 || res.status === 503 || res.status === 504) && attempt + 1 < tries) {
          await sleep(700 * (attempt + 1));
          continue;
        }
        const err = new Error((data && (data.message || data.error_description || data.msg)) || ('HTTP ' + res.status));
        err.status = res.status; err.data = data;
        throw err;
      }
      return data;
    }
    const err = new Error('مش قادر أوصل للسيرفر. اتأكد من النت، ولو الشبكة عليها فلتر أمان (زي شبكات الشركات) جرّب من شبكة الموبايل.');
    err.network = true;
    err.cause = lastErr;
    throw err;
  }

  async function authFetch(path, opts) {
    try { return await raw(path, opts); }
    catch (e) {
      const sess = store.get();
      if (e.status === 401 && sess && sess.refresh_token && !opts._retry) {
        try {
          const t = await refresh(sess.refresh_token);
          return await raw(path, Object.assign({}, opts, { _retry: true }));
        } catch (e2) { store.set(null); throw e2; }
      }
      throw e;
    }
  }

  async function refresh(rt) {
    const data = await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', json: { refresh_token: rt } });
    const sess = { access_token: data.access_token, refresh_token: data.refresh_token || rt, user: data.user };
    store.set(sess);
    return sess;
  }

  const API = {
    session: function () { return store.get(); },
    signOut: function () { store.set(null); location.href = 'login.html'; },
    clear: function () { store.set(null); },

    async login(email, password) {
      const data = await raw('/auth/v1/token?grant_type=password', { method: 'POST', json: { email: email, password: password } });
      const sess = { access_token: data.access_token, refresh_token: data.refresh_token, user: data.user };
      store.set(sess);
      return sess;
    },

    async signup(email, password) {
      const data = await raw('/auth/v1/signup', { method: 'POST', json: { email: email, password: password } });
      if (data && data.access_token) {
        store.set({ access_token: data.access_token, refresh_token: data.refresh_token, user: data.user });
        return { session: true };
      }
      return { session: false };
    },

    async recover(email) {
      return raw('/auth/v1/recover', { method: 'POST', json: { email: email } });
    },

    async profile() {
      const sess = store.get();
      if (!sess) return null;
      const rows = await authFetch('/rest/v1/profiles?select=*&id=eq.' + sess.user.id);
      return (rows && rows[0]) || null;
    },

    async select(table, params) {
      return authFetch('/rest/v1/' + table + qs(params));
    },
    async selectPublic(table, params) {
      return raw('/rest/v1/' + table + qs(params), { anon: true });
    },
    async rpcPublic(fn, args) {
      return raw('/rest/v1/rpc/' + fn, { anon: true, method: 'POST', json: args || {} });
    },
    async insert(table, row) {
      return authFetch('/rest/v1/' + table, { method: 'POST', json: row, headers: { Prefer: 'return=representation' } });
    },
    async update(table, match, patch) {
      const q = qs(match);
      return authFetch('/rest/v1/' + table + q, { method: 'PATCH', json: patch, headers: { Prefer: 'return=representation' } });
    },
    async remove(table, match) {
      const q = qs(match);
      return authFetch('/rest/v1/' + table + q, { method: 'DELETE' });
    },
    async rpc(fn, args) {
      return authFetch('/rest/v1/rpc/' + fn, { method: 'POST', json: args || {} });
    },

    async upload(file, tenantId) {
      const sess = store.get();
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = tenantId + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
      let res = null, lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch(U + '/storage/v1/object/' + CFG.bucket + '/' + path, {
            method: 'POST',
            headers: Object.assign(
              { apikey: K, 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true' },
              sess ? { Authorization: 'Bearer ' + sess.access_token } : {}
            ),
            body: file
          });
          if (res.ok) break;
          if (res.status < 500) break;
        } catch (e) {
          lastErr = e;
          if (attempt === 0) await sleep(600);
          continue;
        }
        if (attempt === 0) await sleep(600);
      }
      if (!res) {
        const err = new Error('فشل رفع الصورة: مش قادر أوصل للسيرفر. جرّب تاني أو استخدم لينك صورة.');
        err.network = true; err.cause = lastErr;
        throw err;
      }
      if (!res.ok) {
        let m = 'فشل رفع الصورة';
        try { const j = await res.json(); m = j.message || m; } catch (e) { }
        throw new Error(m);
      }
      return U + '/storage/v1/object/public/' + CFG.bucket + '/' + path;
    }
  };

  window.API = API;
})();
