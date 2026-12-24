/* customer menu */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const params = new URLSearchParams(location.search);
  const slug = (params.get('c') || '').trim();
  const tableCode = (params.get('t') || '').trim();

  const S = { tenant: null, cats: [], items: [], offers: [], active: 'all', q: '', cart: {}, lock: 0, lang: 'ar' };
  try { if (localStorage.getItem('tably_lang') === 'en') S.lang = 'en'; } catch (e) { }
  let lastCount = -1;
  let retried = false;

  const ICO = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M7 3v3M11 3v3"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2 3h3l2.6 11.2A2 2 0 0 0 9.6 16H19"/><path d="M6 6h15l-1.8 7.5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.6-5.9c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.7.9-.3.2-.5 0a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2.1-.2 0-.4 0-.5l-.7-1.7c-.2-.5-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.6.6 1.9.5 2.3.5a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>'
  };

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  const money = function (v) { return (Math.round(Number(v) * 100) / 100) + (S.lang === 'en' ? ' EGP' : ' ج.م'); };
  /* لغتين: النصوص الأساسية في المنيو. أي حاجة ليها ترجمة في الداتابيز بتاخد الترجمة، والباقي بيرجع عربي */
  const T = function (ar, en) { return S.lang === 'en' ? en : ar; };
  function nm(obj) {
    if (!obj) return '';
    if (S.lang === 'en' && obj.name_en) return obj.name_en;
    return obj.name || '';
  }
  function ds(obj) {
    if (!obj) return '';
    if (S.lang === 'en' && obj.description_en) return obj.description_en;
    return obj.description || '';
  }
  function isKg(i) { return !!(i && i.unit === 'kg'); }
  function kgText(q) { return (Math.round(Number(q) * 1000) / 1000) + ' كجم'; }
  function lineQty(i, q) { return isKg(i) ? kgText(q) : String(Math.round(Number(q) || 0)); }
  function priceText(i) { return money(i.price) + (isKg(i) ? ' / كجم' : ''); }
  /* اسم الترابيزة اللي بيتعرض للعميل: اسم الترابيزة من الداتابيز لو موجود، وإلا الكود */
  function tableName(code) {
    const c = code || tableCode;
    if (!c) return '';
    const l = (c === tableCode && S.tableLabel) ? String(S.tableLabel).trim() : '';
    if (!l) return 'ترابيزة ' + c;
    return /ترابيزة|طاولة/.test(l) ? l : 'ترابيزة ' + l;
  }

  function cartKey() { return 'tably_cart_' + (S.tenant ? S.tenant.id : 'x'); }
  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(cartKey()) || 'null');
      if (raw && raw.q && typeof raw.q === 'object') { S.cart = raw.q; S.cartO = raw.o || {}; }
      else { S.cart = (raw && typeof raw === 'object') ? raw : {}; S.cartO = {}; }
    } catch (e) { S.cart = {}; S.cartO = {}; }
  }
  function saveCart() {
    try { localStorage.setItem(cartKey(), JSON.stringify({ q: S.cart, o: S.cartO || {} })); } catch (e) { }
  }
  function optExtra(id) {
    const o = (S.cartO || {})[id];
    return o && o.extra ? Number(o.extra) : 0;
  }
  function optText(id) {
    const o = (S.cartO || {})[id];
    return o && o.names && o.names.length ? o.names.join(' · ') : '';
  }
  function cartCount() {
    let n = 0;
    for (const k in S.cart) {
      const it = S.byId && S.byId[k];
      n += (it && it.unit === 'kg') ? 1 : (Number(S.cart[k]) || 0);
    }
    return n;
  }
  function cartTotal() {
    let t = 0;
    S.items.forEach(function (i) { if (S.cart[i.id]) t += (Number(i.price) + optExtra(i.id)) * S.cart[i.id]; });
    return t;
  }

  /* ---------- sheets ---------- */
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
    const w = el('div', '');
    w.style.position = 'relative';
    const h = el('h2', '', title);
    const c = el('button', 'close');
    c.innerHTML = ICO.close;
    c.onclick = closeSheet;
    w.appendChild(h); w.appendChild(c);
    return w;
  }

  /* ---------- item sheet ---------- */
  function openItem(item) {
    const wrap = el('div', '');
    wrap.appendChild(sheetHead(nm(item)));
    if (item.image_url) {
      const h = el('div', 'hero-img');
      const im = el('img'); im.src = item.image_url; im.alt = item.name;
      h.appendChild(im); wrap.appendChild(h);
    } else {
      const h = el('div', 'hero-img');
      const e = el('div', 'mph-empty');
      e.appendChild(el('b', '', (item.name || '?').trim().charAt(0)));
      const ic = el('span'); ic.innerHTML = ICO.cup; e.appendChild(ic.firstChild);
      h.appendChild(e); wrap.appendChild(h);
    }
    const pr = el('div', 'row');
    pr.appendChild(el('b', 'price', priceText(item)));
    pr.appendChild(el('span', '', item.category_name || ''));
    wrap.appendChild(pr);
    if (ds(item)) {
      const d = el('p', '', ds(item));
      d.style.cssText = 'color:var(--muted);font-size:13px;line-height:1.8;margin:0 0 10px';
      wrap.appendChild(d);
    }
    /* حساسية وسعرات */
    const tags = [];
    if (Array.isArray(item.allergens)) item.allergens.forEach(function (a) { if (a) tags.push(String(a)); });
    if (item.calories) tags.push(item.calories + ' كالوري');
    if (tags.length) {
      const row = el('div', 'itags');
      tags.forEach(function (t) { row.appendChild(el('span', 'itag', t)); });
      wrap.appendChild(row);
    }

    /* معرض صور الصنف */
    if (Array.isArray(item.gallery) && item.gallery.length) {
      const g = el('div', 'igallery');
      item.gallery.forEach(function (u) {
        const b = el('button', 'igshot');
        const im = el('img'); im.src = u; im.alt = item.name; im.loading = 'lazy';
        b.appendChild(im);
        b.onclick = function (ev) { ev.stopPropagation(); openPhoto(u, item.name); };
        g.appendChild(b);
      });
      wrap.appendChild(g);
    }

    wrap.appendChild(el('div', 'sep'));

    if (S.tenant.ordering_enabled !== false) {
      const kg = isKg(item);
      let qty = kg ? 0.5 : 1;
      const add = el('button', 'btn accent');
      add.style.cssText = 'width:100%;margin-top:14px';

      /* الخيارات المتاحة للصنف ده */
      const list = (S.opts && S.opts[item.id]) || [];
      const chosen = {};
      const groups = {};
      list.forEach(function (o) {
        const g = o.group_name || 'خيارات';
        (groups[g] = groups[g] || []).push(o);
      });
      const extraNow = function () {
        let x = 0;
        Object.keys(chosen).forEach(function (g) {
          (chosen[g] || []).forEach(function (n) {
            const hit = list.filter(function (o) { return (o.group_name || 'خيارات') === g && o.name === n; })[0];
            if (hit) x += Number(hit.price_delta) || 0;
          });
        });
        return x;
      };
      const paintAdd = function () {
        const unit = Number(item.price) + extraNow();
        add.textContent = 'أضف للسلة · ' + money(unit * qty) + (kg ? ' (' + kgText(qty) + ')' : '');
      };

      if (list.length) {
        Object.keys(groups).forEach(function (g) {
          const opts = groups[g];
          const multi = !!opts[0].multi;
          const box = el('div', 'optgrp');
          const h = el('div', 'opth');
          h.appendChild(el('b', '', g));
          h.appendChild(el('span', '', multi ? 'اختياري' : 'اختار واحد'));
          box.appendChild(h);
          const wrap2 = el('div', 'optrow');
          chosen[g] = [];
          opts.forEach(function (o) {
            const b = el('button', 'optchip' + (o.is_default ? ' on' : ''), o.name + (Number(o.price_delta) ? ' +' + money(o.price_delta) : ''));
            if (o.is_default && !multi) chosen[g] = [o.name];
            b.onclick = function () {
              if (multi) {
                const idx = chosen[g].indexOf(o.name);
                if (idx > -1) { chosen[g].splice(idx, 1); b.classList.remove('on'); }
                else { chosen[g].push(o.name); b.classList.add('on'); }
              } else {
                chosen[g] = [o.name];
                Array.prototype.forEach.call(wrap2.children, function (x) { x.classList.remove('on'); });
                b.classList.add('on');
              }
              paintAdd();
            };
            wrap2.appendChild(b);
          });
          box.appendChild(wrap2);
          wrap.appendChild(box);
        });
      }

      if (kg) {
        let lastChip = qty;
        const qrow = el('div', 'row');
        qrow.appendChild(el('b', '', 'الوزن'));
        const box = el('div');
        box.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end';
        const chips = [];
        [[0.25, 'ربع كيلو'], [0.5, 'نص كيلو'], [1, 'كيلو']].forEach(function (p) {
          const b = el('button', 'btn sm', p[1]);
          b.style.cssText = 'min-width:78px';
          b.onclick = function () {
            qty = p[0];
            lastChip = p[0];
            chips.forEach(function (x) { x.classList.remove('accent'); });
            b.classList.add('accent');
            if (gi) gi.value = '';
            if (gh) gh.textContent = '';
            add.disabled = false;
            paintAdd();
          };
          if (p[0] === qty) b.classList.add('accent');
          chips.push(b);
          box.appendChild(b);
        });
        qrow.appendChild(box);
        wrap.appendChild(qrow);

        const gf = el('div', 'field');
        gf.style.marginTop = '10px';
        gf.appendChild(el('label', '', 'أو اكتب الوزن بالجرام'));
        const gi = el('input');
        gi.type = 'number'; gi.inputMode = 'numeric'; gi.min = '50'; gi.max = '20000'; gi.step = '50';
        gi.placeholder = '500';
        const gh = el('span', '');
        gh.style.cssText = 'display:block;color:var(--red);font-size:11.5px;margin-top:6px;min-height:15px';
        gi.oninput = function () {
          const raw = String(gi.value || '').trim();
          if (!raw) {
            qty = lastChip;
            gh.textContent = '';
            add.disabled = false;
            paintAdd();
            return;
          }
          const g = Number(raw);
          if (!isFinite(g) || g < 50 || g > 20000) {
            gh.textContent = 'الوزن من 50 لـ 20000 جرام';
            add.disabled = true;
            add.textContent = 'حدد الوزن الأول';
            return;
          }
          gh.textContent = '';
          add.disabled = false;
          qty = Math.round(g) / 1000;
          chips.forEach(function (x) { x.classList.remove('accent'); });
          paintAdd();
        };
        gf.appendChild(gi);
        gf.appendChild(gh);
        wrap.appendChild(gf);
      } else {
        const qrow = el('div', 'row');
        qrow.appendChild(el('b', '', 'الكمية'));
        const ctl = el('div', '');
        ctl.style.cssText = 'display:flex;align-items:center;gap:14px';
        const minus = el('button', 'mini', '−'); minus.style.cssText = 'font-size:19px;font-weight:700';
        const num = el('b', '', '1'); num.style.cssText = 'min-width:20px;text-align:center;font-size:15px';
        const plus = el('button', 'mini'); plus.innerHTML = ICO.plus;
        minus.onclick = function () { qty = Math.max(1, qty - 1); num.textContent = qty; paintAdd(); };
        plus.onclick = function () { qty = Math.min(99, qty + 1); num.textContent = qty; paintAdd(); };
        ctl.appendChild(minus); ctl.appendChild(num); ctl.appendChild(plus);
        qrow.appendChild(ctl);
        wrap.appendChild(qrow);
      }

      paintAdd();
      add.onclick = function () {
        S.cart[item.id] = Math.round(((Number(S.cart[item.id]) || 0) + qty) * 1000) / 1000;
        S.cartO = S.cartO || {};
        const names = [];
        Object.keys(chosen).forEach(function (g) { names.push.apply(names, chosen[g]); });
        const extra = extraNow();
        if (names.length || extra) S.cartO[item.id] = { names: names, extra: extra };
        else delete S.cartO[item.id];
        saveCart(); renderBar(); closeSheet();
      };
      wrap.appendChild(add);
    } else {
      const note = el('p', '', 'المنيو للعرض بس. للطلب كلمنا.');
      note.style.cssText = 'color:var(--muted);font-size:13px';
      wrap.appendChild(note);
    }
    openSheet(wrap);
  }

  function openPhoto(url, title) {
    const wrap = el('div', '');
    wrap.appendChild(sheetHead(title || ''));
    const im = el('img');
    im.src = url; im.alt = title || '';
    im.style.cssText = 'width:100%;border-radius:16px;display:block';
    wrap.appendChild(im);
    openSheet(wrap);
  }

  /* ---------- كود الخصم ---------- */
  async function findOffer(code) {
    const c = String(code || '').trim();
    if (!c) return null;
    try {
      const rows = await API.selectPublic('offers', {
        select: '*', tenant_id: 'eq.' + S.tenant.id, code: 'ilike.' + c, limit: 1
      });
      const o = (rows || [])[0];
      if (!o || o.is_active === false) return null;
      const now = Date.now();
      if (o.starts_at && new Date(o.starts_at).getTime() > now) return null;
      if (o.ends_at && new Date(o.ends_at).getTime() < now) return null;
      if (!Number(o.discount_percent)) return null;
      return o;
    } catch (e) { return null; }
  }
  function discountFor(o) {
    if (!o) return 0;
    const ids = Array.isArray(o.applies_to) ? o.applies_to : [];
    let base = 0;
    S.items.forEach(function (i) {
      if (!S.cart[i.id]) return;
      if (ids.length && ids.indexOf(i.id) === -1) return;
      base += (Number(i.price) + optExtra(i.id)) * S.cart[i.id];
    });
    if (Number(o.min_total) && cartTotal() < Number(o.min_total)) return -1;
    const d = Math.round(base * Number(o.discount_percent) / 100 * 100) / 100;
    return Math.min(d, cartTotal());
  }

  /* ---------- cart sheet ---------- */
  function openCart() {
    const wrap = el('div', '');
    wrap.appendChild(sheetHead(T('السلة', 'Cart')));
    const lines = S.items.filter(function (i) { return S.cart[i.id]; });
    if (!lines.length) {
      const p = el('p', '', 'السلة فاضية. اختار حاجة من المنيو الأول.');
      p.style.cssText = 'color:var(--muted);font-size:13.5px;padding:12px 0 18px;text-align:center';
      wrap.appendChild(p);
      if (lastOrder() && S.tenant.ordering_enabled !== false) {
        const again = el('button', 'btn accent');
        again.style.cssText = 'width:100%';
        again.textContent = 'اطلب تاني زي المرة اللي فاتت';
        again.onclick = reorder;
        wrap.appendChild(again);
        const back2 = el('button', 'btn');
        back2.style.cssText = 'width:100%;margin-top:8px;background:var(--sand);color:var(--primary);font-weight:800';
        back2.textContent = 'تمام، رجّعني للمنيو';
        back2.onclick = closeSheet;
        wrap.appendChild(back2);
      } else {
        const back = el('button', 'btn accent');
        back.style.cssText = 'width:100%';
        back.textContent = 'تمام، رجّعني للمنيو';
        back.onclick = closeSheet;
        wrap.appendChild(back);
      }
    }
    lines.forEach(function (i) {
      const r = el('div', 'row');
      const left = el('div', '');
      const t = el('b', '', nm(i)); t.style.fontSize = '14px';
      left.appendChild(t);
      const ot = optText(i.id);
      if (ot) {
        const op = el('span', '', ot);
        op.style.cssText = 'color:var(--primary);font-size:11.5px;display:block;margin-top:2px;opacity:.85';
        left.appendChild(op);
      }
      const q = el('span', '', ' × ' + lineQty(i, S.cart[i.id]) + ' · ' + money((Number(i.price) + optExtra(i.id)) * S.cart[i.id]));
      q.style.cssText = 'color:var(--muted);font-size:12px;display:block;margin-top:2px';
      left.appendChild(q);
      r.appendChild(left);
      const ctl = el('div', '');
      ctl.style.cssText = 'display:flex;align-items:center;gap:10px';
      const minus = el('button', 'mini', '−'); minus.style.cssText = 'font-size:17px;font-weight:700';
      const plus = el('button', 'mini'); plus.innerHTML = ICO.plus;
      const step = isKg(i) ? 0.25 : 1;
      minus.onclick = function () {
        S.cart[i.id] = Math.round((Number(S.cart[i.id]) - step) * 1000) / 1000;
        if (!(S.cart[i.id] > 0.049)) delete S.cart[i.id];
        saveCart(); renderBar(); openCart();
      };
      plus.onclick = function () {
        S.cart[i.id] = Math.round((Number(S.cart[i.id]) + step) * 1000) / 1000;
        saveCart(); renderBar(); openCart();
      };
      ctl.appendChild(minus); ctl.appendChild(plus);
      r.appendChild(ctl);
      wrap.appendChild(r);
      wrap.appendChild(el('div', 'sep'));
    });
    if (lines.length) {
      const off = S.offer;
      const disc = discountFor(off);
      const tot = el('div', 'row');
      tot.appendChild(el('b', '', disc > 0 ? 'الإجمالي بعد الخصم' : 'الإجمالي'));
      const b = el('b', 'price', money(Math.max(0, cartTotal() - (disc > 0 ? disc : 0))));
      b.style.fontSize = '18px';
      tot.appendChild(b);
      wrap.appendChild(tot);
      if (disc > 0) {
        const dl = el('div', 'orow');
        dl.appendChild(el('span', '', 'خصم ' + off.title));
        dl.appendChild(el('b', '', '− ' + money(disc)));
        wrap.appendChild(dl);
      }

      /* كود الخصم — بيظهر بس لو الكافيه عمل كود فعلاً */
      const hasCodes = (S.offers || []).some(function (o) { return o && o.code; });
      const of = el('div', 'ofield');
      if (!hasCodes && !S.offer) of.style.display = 'none';
      const oi = el('input');
      oi.placeholder = 'كود خصم؟ اكتبه هنا';
      oi.value = off ? (off.code || '') : '';
      const ob = el('button', 'btn sm', off ? 'شيل' : 'طبّق');
      ob.style.cssText = 'background:var(--sand);color:var(--primary);font-weight:800;white-space:nowrap';
      const omsg = el('p', 'omsg', '');
      ob.onclick = async function () {
        if (S.offer) { S.offer = null; openCart(); return; }
        const code = oi.value.trim();
        if (!code) { oi.focus(); return; }
        ob.disabled = true; ob.textContent = '...';
        const found = await findOffer(code);
        ob.disabled = false; ob.textContent = 'طبّق';
        if (!found) { omsg.textContent = 'الكود مش صح أو العرض خلص.'; return; }
        const d = discountFor(found);
        if (d < 0) { omsg.textContent = 'العرض محتاج طلب بـ' + money(found.min_total) + ' على الأقل.'; return; }
        if (d <= 0) { omsg.textContent = 'العرض ده مش على الأصناف اللي في سلتك.'; return; }
        S.offer = found;
        openCart();
      };
      of.appendChild(oi); of.appendChild(ob);
      wrap.appendChild(of);
      wrap.appendChild(omsg);

      upsellBlock(wrap, lines);

      const f = el('div', 'field');
      f.appendChild(el('label', '', 'ملاحظة على الطلب (اختياري)'));
      const ta = el('textarea'); ta.id = 'cartNote'; ta.placeholder = 'مثلاً: سكر زيادة، من غير ثلج...';
      f.appendChild(ta);
      wrap.appendChild(f);

      const mode = S.tenant.ordering_enabled === false ? 'off' : (S.tenant.order_mode === 'inapp' ? 'inapp' : 'whatsapp');
      const getNote = function () { return (($('cartNote') && $('cartNote').value) || '').trim(); };
      const wa = (S.tenant.whatsapp || '').replace(/[^\d]/g, '');

      if (mode === 'inapp') {
        const send = el('button', 'btn accent');
        send.style.cssText = 'width:100%;margin-top:6px';
        send.textContent = 'تأكيد الطلب · ' + money(cartTotal());
        const errBox = el('p', '');
        errBox.style.cssText = 'color:var(--red);font-size:12px;margin:8px 0 0;text-align:center;line-height:1.7';
        send.onclick = async function () {
          send.disabled = true;
          send.textContent = 'بيبعت...';
          errBox.textContent = '';
          try {
            const payload = Object.keys(S.cart).map(function (id) {
              const o = (S.cartO || {})[id];
              return { id: id, qty: S.cart[id], opts: o && o.names ? o.names : [] };
            });
            const r = await API.rpcPublic('place_order', {
              p_slug: slug, p_table: tableCode || null, p_items: payload, p_note: getNote() || null,
              p_offer: (S.offer && S.offer.code) ? S.offer.code : null
            });
            saveLastOrder(lines);
            S.offer = null;
            if (r && r.number) { setTrack(r.number, r.track_token); showTrackPill(); }
            S.cart = {}; saveCart(); renderBar();
            orderDone(r);
          } catch (e) {
            send.disabled = false;
            send.textContent = 'تأكيد الطلب · ' + money(cartTotal());
            errBox.textContent = 'الطلب مش اتبعت. جرّب تاني، أو كلم الكافيه.';
            console.error(e);
            if (wa && !wrap.querySelector('.wa-fallback')) {
              const fb = el('button', 'btn wa-fallback');
              fb.style.cssText = 'width:100%;margin-top:8px;background:var(--sand);color:var(--primary);gap:8px';
              fb.innerHTML = ICO.wa + '<span>ابعت الطلب على واتساب</span>';
              fb.onclick = function () { waSend(lines); };
              wrap.appendChild(fb);
            }
          }
        };
        wrap.appendChild(send);
        wrap.appendChild(errBox);
      } else if (wa) {
        const send = el('button', 'btn accent');
        send.style.cssText = 'width:100%;margin-top:6px;gap:8px';
        send.innerHTML = ICO.wa + '<span>أرسل الطلب على واتساب</span>';
        send.onclick = function () { waSend(lines); };
        wrap.appendChild(send);
      } else if (S.tenant.phone) {
        const call = el('button', 'btn accent');
        call.style.width = '100%';
        call.textContent = 'اتصل بينا لتأكيد الطلب';
        call.onclick = function () { location.href = 'tel:' + S.tenant.phone; };
        wrap.appendChild(call);
      }
    }
    openSheet(wrap);
  }

  function waSend(lines) {
    const wa = (S.tenant.whatsapp || '').replace(/[^\d]/g, '');
    let msg = 'طلب من ' + S.tenant.name + '\n';
    if (tableCode) msg += tableName() + '\n';
    msg += '\n';
    lines.forEach(function (i) {
      msg += '• ' + i.name + (optText(i.id) ? ' (' + optText(i.id) + ')' : '') + ' × ' + lineQty(i, S.cart[i.id]) + ' = ' + money((Number(i.price) + optExtra(i.id)) * S.cart[i.id]) + '\n';
    });
    msg += '\nالإجمالي: ' + money(cartTotal());
    const note = (($('cartNote') && $('cartNote').value) || '').trim();
    if (note) msg += '\nملاحظة: ' + note;
    window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(msg), '_blank');
  }

  /* ---------- مشاركة + اطلب تاني ---------- */
  function menuUrl() {
    if (window.CFG && CFG.menuUrl) return CFG.menuUrl(slug);
    const u = new URL('menu.html', location.href);
    u.search = '?c=' + encodeURIComponent(slug);
    return u.toString();
  }
  function shareMenu() {
    const url = menuUrl();
    const text = 'منيو ' + S.tenant.name + ' على تابلّي';
    if (navigator.share) {
      navigator.share({ title: S.tenant.name, text: text, url: url }).catch(function () { });
      return;
    }
    const wa = (S.tenant.whatsapp || '').replace(/[^\d]/g, '');
    const target = wa ? 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url)
                      : 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url);
    window.open(target, '_blank');
  }
  function lastOrderKey() { return 'tably_last_' + (S.tenant ? S.tenant.id : 'x'); }
  function saveLastOrder(lines) {
    try {
      const data = lines.map(function (i) { return { id: i.id, qty: S.cart[i.id] }; });
      localStorage.setItem(lastOrderKey(), JSON.stringify(data));
    } catch (e) { }
  }
  function lastOrder() {
    try {
      const v = JSON.parse(localStorage.getItem(lastOrderKey()) || 'null');
      return Array.isArray(v) && v.length ? v : null;
    } catch (e) { return null; }
  }
  function reorder() {
    const last = lastOrder();
    if (!last) return;
    const ids = {};
    S.items.forEach(function (i) { ids[i.id] = i; });
    let n = 0;
    last.forEach(function (x) { if (ids[x.id] && x.qty > 0) { S.cart[x.id] = x.qty; n++; } });
    if (!n) { closeSheet(); return; }
    saveCart(); renderBar(); openCart();
  }

  /* ---------- متابعة الطلب ---------- */
  const STEPS = [['new', 'وصل للكافيه'], ['preparing', 'بيتحضّر'], ['ready', 'جاهز'], ['done', 'اتسلّم']];
  function trackKey() { return 'tably_track_' + (S.tenant ? S.tenant.id : 'x'); }
  function getTrack() {
    try {
      const v = JSON.parse(localStorage.getItem(trackKey()) || 'null');
      if (!v || !v.number) return null;
      if (Date.now() - new Date(v.at || 0).getTime() > 8 * 3600 * 1000) return null;
      return v;
    } catch (e) { return null; }
  }
  function setTrack(number, token) {
    try {
      localStorage.setItem(trackKey(), JSON.stringify({ number: number, token: token || null, at: new Date().toISOString() }));
    } catch (e) { }
  }
  function clearTrack() {
    try { localStorage.removeItem(trackKey()); } catch (e) { }
    const b = $('trackPill');
    if (b) b.remove();
  }
  function showTrackPill() {
    const t = getTrack();
    const bar = document.querySelector('.bar');
    if (!t || !bar) return;
    let pill = $('trackPill');
    if (!pill) {
      pill = el('button', 'trackpill');
      pill.id = 'trackPill';
      pill.onclick = openTracking;
      bar.parentNode.insertBefore(pill, bar);
    }
    pill.innerHTML = '';
    pill.appendChild(el('span', '', 'تابع طلبك #' + t.number));
    pill.appendChild(el('i', '', '‹'));
  }
  async function openTracking() {
    const t = getTrack();
    if (!t) return;
    const wrap = el('div');
    wrap.appendChild(sheetHead('طلب #' + t.number));
    const stepsBox = el('div', 'tsteps');
    wrap.appendChild(stepsBox);
    const msg = el('p', '');
    msg.style.cssText = 'color:var(--muted);font-size:12.5px;text-align:center;margin:6px 0 0;line-height:1.8';
    wrap.appendChild(msg);
    const rateBox = el('div', '');
    wrap.appendChild(rateBox);

    const paint = function (st) {
      stepsBox.innerHTML = '';
      let idx = STEPS.map(function (x) { return x[0]; }).indexOf(st);
      if (st === 'canceled') idx = -1;
      STEPS.forEach(function (x, i) {
        const row = el('div', 'tstep' + (idx >= i ? ' on' : '') + (i === idx ? ' now' : ''));
        const dot = el('i', 'tdot');
        row.appendChild(dot);
        row.appendChild(el('b', '', x[1]));
        stepsBox.appendChild(row);
      });
      msg.textContent = st === 'canceled' ? 'الطلب اتلغى. كلم الكافيه لو محتاج تعرف أكتر.' :
        st === 'done' ? 'بالهنا والشفا. نورتنا.' :
        st === 'ready' ? 'طلبك جاهز — الكافيه هجيبهولك.' : 'الكافيه شاف طلبك وهيبعتلك التحديث هنا.';
    };

    const paintRating = function () {
      rateBox.innerHTML = '';
      let rated = null;
      try { rated = localStorage.getItem('tably_rated_' + t.number); } catch (e) { }
      if (rated) { rateBox.appendChild(el('p', 'tthanks', 'شكراً على تقييمك 🌟')); return; }
      const box = el('div', 'trate');
      box.appendChild(el('h4', '', 'قيّم طلبك'));
      const stars = el('div', 'tstars');
      let pick = 0;
      for (let i = 1; i <= 5; i++) {
        const b = el('button', 'tstar', '★');
        b.onclick = function () {
          pick = i;
          Array.prototype.forEach.call(stars.children, function (x, k) { x.classList.toggle('on', k < i); });
        };
        stars.appendChild(b);
      }
      box.appendChild(stars);
      const note = el('input');
      note.placeholder = 'حابب تقول حاجة؟ (اختياري)';
      box.appendChild(note);
      const send = el('button', 'btn accent');
      send.style.cssText = 'width:100%;margin-top:8px';
      send.textContent = 'ابعت التقييم';
      send.onclick = async function () {
        if (!pick) { send.textContent = 'اختار النجوم الأول'; return; }
        send.disabled = true;
        try {
          const args = { p_slug: slug, p_number: t.number, p_stars: pick, p_note: note.value || null };
          if (t.token) args.p_token = t.token;
          await API.rpcPublic('rate_order', args);
          try { localStorage.setItem('tably_rated_' + t.number, '1'); } catch (e) { }
          paintRating();
        } catch (e) {
          send.disabled = false;
          send.textContent = 'مش قادر أبعت التقييم دلوقتي';
        }
      };
      box.appendChild(send);
      rateBox.appendChild(box);
    };

    const load = async function () {
      try {
        const args = { p_slug: slug, p_number: t.number };
        if (t.token) args.p_token = t.token;
        const r = await API.rpcPublic('order_status', args);
        if (!r || !r.status) throw new Error('no');
        paint(r.status);
        if (r.status === 'done') { paintRating(); if (S.trackTimer) { clearInterval(S.trackTimer); S.trackTimer = null; } }
        else if (!S.trackTimer) S.trackTimer = setInterval(load, 15000);
      } catch (e) {
        paint('new');
        msg.textContent = 'مش قادر أجيب حالة الطلب دلوقتي. جرّب تفتح الشاشة تاني بعد شوية.';
      }
    };
    openSheet(wrap);
    await load();
  }

  /* ---------- اقتراحات مع الطلب ---------- */
  function upsellItems(limit) {
    const inCart = {};
    Object.keys(S.cart).forEach(function (k) { inCart[k] = 1; });
    const cats = {};
    S.items.forEach(function (i) { if (S.cart[i.id]) cats[i.category_id] = 1; });
    const pool = S.items.filter(function (i) {
      return i.available !== false && !inCart[i.id] && Number(i.price) > 0;
    });
    const near = pool.filter(function (i) { return cats[i.category_id]; });
    const rest = pool.filter(function (i) { return !cats[i.category_id]; })
      .sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
    return near.concat(rest).slice(0, limit || 3);
  }
  function upsellBlock(wrap, lines) {
    const picks = upsellItems(3);
    if (!picks.length) return;
    const sec = el('div', 'upsec');
    sec.appendChild(el('h3', '', 'أضف مع طلبك'));
    const list = el('div', 'uplist');
    picks.forEach(function (i) {
      const c = el('div', 'upcard');
      if (i.image_url) {
        const im = el('img'); im.src = i.image_url; im.alt = i.name; im.loading = 'lazy';
        c.appendChild(im);
      } else {
        const ph = el('div', 'uph');
        c.appendChild(ph);
      }
      c.appendChild(el('b', '', i.name));
      const row = el('div', 'upr');
      row.appendChild(el('span', '', money(i.price)));
      const b = el('button', '', '+');
      b.setAttribute('aria-label', 'أضف ' + i.name);
      b.onclick = function () {
        S.cart[i.id] = (Number(S.cart[i.id]) || 0) + (isKg(i) ? 0.5 : 1);
        saveCart(); renderBar(); openCart();
      };
      row.appendChild(b);
      c.appendChild(row);
      list.appendChild(c);
    });
    sec.appendChild(list);
    wrap.appendChild(sec);
  }

  /* ---------- order confirmation ---------- */
  function orderDone(r) {
    const wrap = el('div', '');
    wrap.appendChild(sheetHead('تم'));
    const box = el('div', '');
    box.style.cssText = 'text-align:center;padding:6px 0 4px';
    const tick = el('div', 'done-tick');
    tick.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
    box.appendChild(tick);
    box.appendChild(el('h2', 'done-t', 'طلبك وصل للكافيه'));
    const num = r && r.number ? '#' + r.number : '';
    box.appendChild(el('p', 'done-l', 'رقم الطلب ' + num + ' · ' + money(r && r.total ? r.total : cartTotal())));
    const tb = (r && r.table) || tableCode;
    if (tb) box.appendChild(el('p', 'done-n', tableName(tb)));
    wrap.appendChild(box);
    const ok = el('button', 'btn accent');
    ok.style.cssText = 'width:100%;margin-top:10px';
    ok.textContent = 'تمام';
    ok.onclick = function () { closeSheet(); };
    wrap.appendChild(ok);
    openSheet(wrap);
  }

  /* ---------- cards ---------- */
  function phBlock(item) {
    const e = el('div', 'mph-empty');
    e.appendChild(el('b', '', (item && item.name ? item.name : '?').trim().charAt(0)));
    const ic = el('span'); ic.innerHTML = ICO.cup; e.appendChild(ic.firstChild);
    return e;
  }

  function card(item, big, index) {
    const c = el('div', 'mcard' + (item.available === false ? ' off' : ''));
    c.style.animationDelay = Math.min(index || 0, 8) * 40 + 'ms';

    const ph = el('div', 'mph');
    if (item.image_url) {
      const im = el('img');
      im.alt = item.name; im.loading = 'lazy';
      im.onerror = function () {
        im.onerror = null;
        if (im.parentNode) im.parentNode.removeChild(im);
        ph.appendChild(phBlock(item));
        c.classList.add('noimg');
      };
      im.src = item.image_url;
      ph.appendChild(im);
    } else {
      ph.appendChild(phBlock(item));
      c.classList.add('noimg');
    }
    ph.appendChild(el('span', 'mprice', priceText(item)));
    if (item.badge) {
      ph.appendChild(el('span', 'mbadge' + (item.badge === 'عرض' ? ' red' : ''), item.badge));
    }
    if (item.available === false) ph.appendChild(el('div', 'soldout', 'خلص'));
    c.appendChild(ph);

    const body = el('div', 'mbody');
    const txt = el('div', 'mtxt');
    txt.appendChild(el('h3', '', item.name));
    if (ds(item)) txt.appendChild(el('p', 'mdesc', ds(item)));
    body.appendChild(txt);

    if (item.available !== false) {
      const add = el('button', 'madd' + (S.tenant.ordering_enabled === false ? ' ghost' : ''));
      add.innerHTML = S.tenant.ordering_enabled === false ? ICO.chev : ICO.plus;
      add.setAttribute('aria-label', S.tenant.ordering_enabled === false ? 'التفاصيل' : 'أضف للسلة');
      add.onclick = function (ev) {
        ev.stopPropagation();
        if (S.tenant.ordering_enabled === false) { openItem(item); return; }
        if (isKg(item)) { openItem(item); return; }
        S.cart[item.id] = (S.cart[item.id] || 0) + 1;
        saveCart(); renderBar();
      };
      body.appendChild(add);
    }
    c.appendChild(body);
    c.onclick = function () { openItem(item); };
    return c;
  }

  /* ---------- offers ---------- */
  function offersVisible() {
    const now = Date.now();
    return (Array.isArray(S.offers) ? S.offers : []).filter(function (o) {
      if (o.is_active === false) return false;
      if (o.starts_at && new Date(o.starts_at).getTime() > now) return false;
      if (o.ends_at && new Date(o.ends_at).getTime() < now) return false;
      return true;
    }).sort(function (a, b) { return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0); });
  }

  function renderOffers() {
    const list = offersVisible();
    const sec = $('offersSec');
    if (!sec) return;
    sec.classList.toggle('hide', !list.length);
    const row = $('offers');
    row.innerHTML = '';
    row.classList.toggle('single', list.length === 1);
    const cnt = $('offersCount');
    if (cnt) cnt.textContent = list.length > 1 ? list.length + ' عروض' : '';
    list.forEach(function (o, idx) {
      const c = el('div', 'ocard');
      c.style.animationDelay = Math.min(idx, 6) * 45 + 'ms';
      const ph = el('div', 'oph');
      if (o.image_url) {
        const im = el('img'); im.alt = o.title; im.loading = 'lazy';
        im.onerror = function () {
          im.onerror = null;
          if (im.parentNode) im.parentNode.removeChild(im);
          ph.appendChild(phBlock({ name: o.title }));
          c.classList.add('noimg');
        };
        im.src = o.image_url;
        ph.appendChild(im);
      } else {
        ph.appendChild(phBlock({ name: o.title }));
        c.classList.add('noimg');
      }
      const before = Number(o.price_before) || 0;
      const after = Number(o.price_after) || 0;
      const pct = before > after ? Math.round((before - after) / before * 100) : 0;
      if (pct > 0) ph.appendChild(el('span', 'odisc', '-' + pct + '%'));
      c.appendChild(ph);
      const body = el('div', 'obody');
      body.appendChild(el('b', 'otitle', o.title));
      if (o.description) body.appendChild(el('p', 'odesc', o.description));
      const pr = el('div', 'oprices');
      if (before > after) pr.appendChild(el('span', 'obefore', money(before)));
      pr.appendChild(el('span', 'oafter', money(after)));
      if (before > after) pr.appendChild(el('span', 'osave', 'توفير ' + money(before - after)));
      body.appendChild(pr);
      c.appendChild(body);
      row.appendChild(c);
    });
  }

  /* ---------- بانر الهيدر ---------- */
  function bannerPhoto() {
    if (S.tenant.cover_photo) return S.tenant.cover_photo;
    const first = (S.items || []).filter(function (i) { return i.image_url; })[0];
    return first ? first.image_url : '';
  }
  function buildBanner() {
    const photo = bannerPhoto();
    const hdr = document.querySelector('.mhdr');
    if (!hdr) return;
    if (photo) {
      hdr.classList.add('banner');
      hdr.style.setProperty('--banner', 'url("' + photo + '")');
    }
    const isOpen = S.tenant.is_open !== false;

    /* الحالة مفتوح/مقفول */
    if (!document.getElementById('openPill')) {
      const pill = el('div', 'openpill' + (isOpen ? '' : ' closed'));
      pill.id = 'openPill';
      pill.appendChild(el('i'));
      pill.appendChild(el('span', '', isOpen ? 'مفتوح' : 'مقفول'));
      hdr.appendChild(pill);
    }

    /* أزرار عايمة: بحث + الرئيسية (اللغة والمشاركة موجودين) */
    const tools = document.querySelector('.mtop');
    if (tools && !document.getElementById('searchTop')) {
      const sb = el('button', 'mtoolbtn');
      sb.id = 'searchTop';
      sb.setAttribute('aria-label', 'بحث');
      sb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      sb.onclick = function () {
        const st = $('sticky');
        if (st) window.scrollTo({ top: st.offsetTop - 6, behavior: 'smooth' });
        setTimeout(function () { const q = $('q'); if (q) q.focus(); }, 350);
      };
      const hb = el('button', 'mtoolbtn');
      hb.id = 'homeTop';
      hb.setAttribute('aria-label', 'أول المنيو');
      hb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>';
      hb.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
      tools.insertBefore(sb, tools.firstChild);
      tools.insertBefore(hb, tools.firstChild);
    }

    /* اسم الكافيه + المنيو + اللوجو تحت البانر */
    if (!document.getElementById('bannerMeta')) {
      const meta = el('div', 'bmeta');
      meta.id = 'bannerMeta';
      const txt = el('div', 'bmetaTxt');
      txt.appendChild(el('span', 'bmetaLbl', 'المنيو'));
      txt.appendChild(el('b', 'bmetaName', S.tenant.name || ''));
      meta.appendChild(txt);
      const lg = el('div', 'bmetaLogo');
      if (S.tenant.logo_url) {
        const im = el('img'); im.src = S.tenant.logo_url; im.alt = S.tenant.name || '';
        lg.appendChild(im);
      } else {
        lg.appendChild(el('span', '', (S.tenant.name || '?').trim().charAt(0)));
      }
      meta.appendChild(lg);
      hdr.appendChild(meta);
    }
  }

  /* ---------- غلاف المنيو ---------- */
  function buildCover() {
    const forced = params.get('cover') === '1';
    if (!S.tenant.cover_enabled && !forced) return;
    if (document.getElementById('cover')) return;
    const photo = bannerPhoto();
    const cv = el('div', 'cover');
    cv.id = 'cover';
    if (photo) cv.style.setProperty('--photo', 'url("' + photo + '")');
    const inner = el('div', 'coverIn');

    const lg = el('div', 'coverLogo');
    if (S.tenant.logo_url) {
      const im = el('img'); im.src = S.tenant.logo_url; im.alt = S.tenant.name || '';
      lg.appendChild(im);
    } else {
      lg.appendChild(el('span', '', (S.tenant.name || '?').trim().charAt(0)));
    }
    inner.appendChild(lg);
    inner.appendChild(el('h1', 'coverName', S.tenant.name || ''));
    if (S.tenant.tagline) inner.appendChild(el('p', 'coverTag', S.tenant.tagline));
    inner.appendChild(el('div', 'coverHr'));

    const btns = el('div', 'coverBtns');
    const go = el('button', 'cbtn cbtnMain');
    go.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h16M4 12h16M4 19h10"/></svg><span>المنيو</span>';
    go.onclick = function () {
      cv.classList.add('off');
      setTimeout(function () { cv.remove(); }, 380);
      document.body.style.overflow = '';
    };
    btns.appendChild(go);

    const wa = (S.tenant.whatsapp || '').replace(/[^\d]/g, '');
    const mode = S.tenant.ordering_enabled === false ? 'off' : (S.tenant.order_mode || 'whatsapp');
    if (wa && mode !== 'off') {
      const b = el('button', 'cbtn cbtnGlass');
      b.innerHTML = ICO.wa + '<span>اطلب واتساب</span>';
      b.onclick = function () { window.open('https://wa.me/' + wa, '_blank'); };
      btns.appendChild(b);
    }
    const tel = (S.tenant.phone || '').replace(/\s/g, '');
    if (tel) {
      const b = el('button', 'cbtn cbtnGlass');
      b.innerHTML = ICO.phone + '<span>كلّمنا</span>';
      b.onclick = function () { location.href = 'tel:' + tel; };
      btns.appendChild(b);
    }
    inner.appendChild(btns);

    /* QR على الغلاف: كود الترابيزة لو الصفحة اتفتحت بـ?t=، وإلا كود المنيو العام */
    const wantQr = S.tenant.cover_qr === true || params.get('qr') === '1';
    if (wantQr && window.QRLIB) {
      try {
        const target = (window.CFG && CFG.menuUrl) ? CFG.menuUrl(slug, tableCode)
          : new URL('menu.html' + location.search, location.href).toString();
        const box = el('div', 'coverQr');
        const img = el('img');
        img.alt = tableCode ? 'كود الترابيزة' : 'كود المنيو';
        img.src = QRLIB.dataUrl(target, 5, 2);
        box.appendChild(img);
        box.appendChild(el('span', '', tableCode ? 'امسح كود الترابيزة' : 'امسح كود المنيو'));
        inner.appendChild(box);
      } catch (e) { }
    }

    const soc = [];
    if (S.tenant.social_instagram) soc.push(['انستجرام', S.tenant.social_instagram, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/></svg>']);
    if (S.tenant.social_facebook) soc.push(['فيسبوك', S.tenant.social_facebook, '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7h2.4l.4-2.9h-2.8V9.3c0-.8.2-1.4 1.5-1.4h1.4V5.3c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8v2.9h2.5V21z"/></svg>']);
    if (S.tenant.social_tiktok) soc.push(['تيك توك', S.tenant.social_tiktok, '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 3c.3 1.9 1.4 3.3 3.3 3.6v2.6c-1.2.1-2.4-.2-3.4-.9v5.9c0 3-2.2 5.3-5.2 5.3A5 5 0 0 1 6.2 14c0-3 2.4-5.2 5.4-5v2.7c-1.5-.2-2.7.8-2.7 2.3 0 1.4 1.1 2.4 2.4 2.4 1.4 0 2.4-1 2.4-2.6V3z"/></svg>']);
    if (wa) soc.push(['واتساب', 'https://wa.me/' + wa, ICO.wa]);
    if (soc.length) {
      const row = el('div', 'coverSoc');
      soc.forEach(function (x) {
        const a = el('a');
        a.href = x[1];
        a.target = '_blank';
        a.rel = 'noopener';
        a.setAttribute('aria-label', x[0]);
        a.innerHTML = x[2];
        row.appendChild(a);
      });
      inner.appendChild(row);
    }
    const foot = [S.tenant.address, S.tenant.phone].filter(Boolean).join(' · ');
    if (foot) inner.appendChild(el('div', 'coverFoot', foot));

    cv.appendChild(inner);
    document.body.appendChild(cv);
    document.body.style.overflow = 'hidden';
  }

  /* ---------- render ---------- */
  function matches(i) {
    const q = S.q.trim().toLowerCase();
    if (!q) return true;
    return ((i.name || '') + ' ' + (i.description || '')).toLowerCase().indexOf(q) > -1;
  }

  function renderChips() {
    const box = $('chips');
    box.innerHTML = '';
    const mk = function (id, label) {
      const b = el('button', 'chip' + (S.active === id ? ' on' : ''), label);
      b.dataset.cat = id;
      b.onclick = function () { goCat(id); };
      box.appendChild(b);
    };
    mk('all', T('الكل', 'All'));
    S.cats.forEach(function (c) { mk(c.id, nm(c)); });
  }

  function sectionList() {
    const out = [];
    S.cats.forEach(function (c) {
      const items = S.items.filter(function (i) { return i.category_id === c.id && matches(i); });
      if (items.length) out.push({ cat: c, items: items });
    });
    const loose = S.items.filter(function (i) { return !i.category_id && matches(i); });
    if (loose.length) out.push({ cat: null, items: loose });
    return out;
  }

  function renderList() {
    const list = sectionList();
    const g = $('grid');
    g.innerHTML = '';
    let total = 0;
    list.forEach(function (sec) {
      total += sec.items.length;
      const s = el('section', 'mcat');
      s.id = 'cat-' + (sec.cat ? sec.cat.id : 'x');
      s.dataset.cat = sec.cat ? sec.cat.id : 'x';
      const head = el('div', 'mcatHead');
      head.appendChild(el('h2', '', sec.cat ? nm(sec.cat) : T('أصناف تانية', 'More')));
      head.appendChild(el('span', 'mcatN', sec.items.length + ' صنف'));
      s.appendChild(head);
      const gg = el('div', 'grid');
      sec.items.forEach(function (i, idx) { gg.appendChild(card(i, false, idx)); });
      s.appendChild(gg);
      g.appendChild(s);
    });
    $('empty').classList.toggle('hide', total > 0);
    if (!total) $('empty').textContent = S.q.trim() ? 'مفيش صنف بالاسم ده.' : 'مفيش أصناف هنا.';
    $('count').textContent = total + ' صنف';
    $('listTitle').textContent = 'كل الأصناف';
    spy();
  }

  /* ---------- sticky bar + scroll to section ---------- */
  function stickyH() {
    const s = $('sticky');
    return s ? Math.round(s.getBoundingClientRect().height) : 0;
  }

  function setActiveChip() {
    const box = $('chips');
    if (!box) return;
    const chips = box.querySelectorAll('.chip');
    for (let i = 0; i < chips.length; i++) {
      const on = chips[i].dataset.cat === S.active;
      chips[i].classList.toggle('on', on);
      if (on && chips[i].scrollIntoView) {
        try { chips[i].scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { }
      }
    }
  }

  function goCat(id) {
    S.active = id;
    setActiveChip();
    S.lock = Date.now() + 900;
    const target = id === 'all' ? $('listTitle') : document.getElementById('cat-' + id);
    if (!target) return;
    const y = target.getBoundingClientRect().top + window.scrollY - stickyH() - 12;
    try { window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
    catch (e) { window.scrollTo(0, Math.max(0, y)); }
  }

  function spy() {
    const st = $('sticky');
    if (st) st.classList.toggle('stuck', st.getBoundingClientRect().top <= 1);
    if (S.lock && Date.now() < S.lock) return;
    if (S.q.trim()) { if (S.active !== 'all') { S.active = 'all'; setActiveChip(); } return; }
    const secs = document.querySelectorAll('.mcat');
    if (!secs.length) return;
    const off = stickyH() + 16;
    let cur = 'all';
    for (let i = 0; i < secs.length; i++) {
      if (secs[i].getBoundingClientRect().top - off <= 0) cur = secs[i].dataset.cat;
      else break;
    }
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 6;
    if (atEnd) cur = secs[secs.length - 1].dataset.cat;
    if (cur !== S.active) { S.active = cur; setActiveChip(); }
  }

  let spyTick = 0;
  window.addEventListener('scroll', function () {
    if (spyTick) return;
    spyTick = requestAnimationFrame(function () { spyTick = 0; spy(); });
  }, { passive: true });

  function renderFeatured() {
    const f = S.items.filter(function (i) { return i.featured && i.available !== false; });
    $('featuredSec').classList.toggle('hide', !f.length || !!S.q.trim());
    const row = $('featured');
    row.innerHTML = '';
    f.forEach(function (i, idx) { row.appendChild(card(i, true, idx)); });
  }

  /* top announcement bar: the biggest live offer, tap -> offers section */
  function renderAnn() {
    const bar = $('ann');
    if (!bar) return;
    const list = (S.offers || []).filter(function (o) { return o && o.is_active !== false; });
    if (!list.length) { bar.classList.add('hide'); return; }
    list.sort(function (a, b) {
      const sa = a.price_before ? Math.max(0, Number(a.price_before) - Number(a.price_after)) : 0;
      const sb = b.price_before ? Math.max(0, Number(b.price_before) - Number(b.price_after)) : 0;
      if (sb !== sa) return sb - sa;
      return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
    });
    const o = list[0];
    const txt = $('annTxt');
    if (txt) txt.textContent = 'عرض: ' + o.title + ' بـ' + money(o.price_after);
    bar.classList.remove('hide');
    if (!bar.dataset.wired) {
      bar.dataset.wired = '1';
      const go = function () {
        const sec = $('offersSec');
        if (sec && !sec.classList.contains('hide')) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      bar.addEventListener('click', go);
      bar.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    }
  }

  function renderBar() {
    const bar = $('bar');
    bar.innerHTML = '';
    const tel = ((S.tenant && S.tenant.phone) || '').replace(/\s/g, '');
    const on = !!(S.tenant && S.tenant.ordering_enabled !== false);

    if (!on) {
      const call = el('button', 'btn primary');
      call.innerHTML = ICO.phone + '<span>اتصل بينا</span>';
      call.style.gap = '8px';
      if (tel) call.onclick = function () { location.href = 'tel:' + tel; };
      bar.appendChild(call);
      lastCount = -1;
      return;
    }

    const call = el('button', 'mcall');
    call.innerHTML = ICO.phone;
    call.setAttribute('aria-label', 'اتصل بينا');
    if (tel) call.onclick = function () { location.href = 'tel:' + tel; };
    bar.appendChild(call);

    const n = cartCount();
    const c = el('button', 'mcart' + (n ? '' : ' empty'));
    const cnt = el('span', 'cnt');
    if (n) cnt.textContent = String(n); else cnt.innerHTML = ICO.cart;
    const tot = el('div', 'tot');
    tot.appendChild(el('b', '', n ? money(cartTotal()) : T('السلة فاضية', 'Cart is empty')));
    tot.appendChild(el('span', '', n ? (n === 1 ? 'صنف واحد' : n + ' صنف') : 'اختار من المنيو'));
    const go = el('span', 'go', n ? T('اعرض السلة', 'View cart') : T('السلة', 'Cart'));
    c.appendChild(cnt); c.appendChild(tot); c.appendChild(go);
    c.onclick = openCart;
    bar.appendChild(c);

    if (lastCount >= 0 && n > lastCount) {
      cnt.classList.add('pop');
      setTimeout(function () { cnt.classList.remove('pop'); }, 260);
    }
    lastCount = n;
  }

  /* ---------- boot ---------- */
  async function boot() {
    if (!slug) {
      $('main').innerHTML = '<p class="mempty">اللينك ناقص. امسح الكيو ار من جديد.</p>';
      $('bar').classList.add('hide');
      return;
    }
    try {
      const t = await API.selectPublic('tenants', { select: '*', slug: 'eq.' + slug, limit: 1 });
      if (!t || !t.length) {
        $('main').innerHTML = '<p class="mempty">المنيو مش موجود.</p>';
        $('bar').classList.add('hide');
        return;
      }
      S.tenant = t[0];
      let state = null;
      try { state = await API.rpcPublic('menu_state', { p_slug: slug }); } catch (e) { state = null; }
      if (state && state.exists && state.live === false) {
        document.title = S.tenant.name;
        if ($('tname')) $('tname').textContent = S.tenant.name;
        $('sub').textContent = S.tenant.name;
        const m = $('main');
        m.innerHTML = '';
        const box = el('div', 'merr');
        const h = el('p', 'mempty', 'المنيو متوقف مؤقتًا');
        h.style.cssText = 'font-size:18px;font-weight:800;color:var(--ink);margin:0';
        box.appendChild(h);
        const p2 = el('p', '', 'كلم الكافيه لو محتاج تعرف حاجة.');
        p2.style.cssText = 'color:var(--muted);font-size:13px;margin:8px 0 0';
        box.appendChild(p2);
        m.appendChild(box);
        $('bar').classList.add('hide');
        if ($('sticky')) $('sticky').classList.add('hide');
        $('chips').innerHTML = '';
        return;
      }
      document.title = S.tenant.name;
      if ($('tname')) $('tname').textContent = S.tenant.name;
      if (S.tenant.status !== 'active') {
        $('main').innerHTML = '<p class="mempty">المنيو متوقف مؤقتًا.</p>';
        $('bar').classList.add('hide');
        $('sub').textContent = S.tenant.name;
        return;
      }
      THEME.apply(S.tenant.theme, S.tenant.brand_color);
      document.getElementById('tcolor').setAttribute('content', THEME.palette(S.tenant.theme, S.tenant.brand_color).primary);

      if (S.tenant.logo_url) {
        const lg = document.createElement('img');
        lg.src = S.tenant.logo_url; lg.alt = S.tenant.name;
        $('logo').textContent = '';
        $('logo').appendChild(lg);
      } else {
        $('logo').innerHTML = '';
        $('logo').appendChild(el('span', 'lmono', (S.tenant.name || '?').trim().charAt(0)));
      }
      $('sub').textContent = S.tenant.address || 'قهوة ومشروبات وحلويات';

      const cats = await API.selectPublic('categories', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort.asc' });
      const items = await API.selectPublic('items', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort.asc' });
      if (tableCode) {
        try {
          const tbs = await API.selectPublic('tables', { select: 'code,label', tenant_id: 'eq.' + S.tenant.id });
          const hit = (tbs || []).filter(function (x) { return x.code === tableCode; })[0];
          if (hit && hit.label) S.tableLabel = hit.label;
        } catch (e) { }
      }
      S.cats = cats || [];
      const catName = {};
      S.cats.forEach(function (c) { catName[c.id] = c.name; });
      const catOrder = {};
      S.cats.forEach(function (c, idx) { catOrder[c.id] = idx; });
      S.items = (items || []).map(function (i) {
        i.category_name = catName[i.category_id] || '';
        return i;
      }).sort(function (a, b) {
        const ca = a.category_id in catOrder ? catOrder[a.category_id] : 999;
        const cb = b.category_id in catOrder ? catOrder[b.category_id] : 999;
        if (ca !== cb) return ca - cb;
        return (Number(a.sort) || 0) - (Number(b.sort) || 0);
      });
      S.byId = {};
      S.items.forEach(function (x) { S.byId[x.id] = x; });

      /* خيارات الأصناف (أحجام/إضافات) — لو الجدول لسه مش موجود المنيو بيفضل شغال عادي */
      S.opts = {};
      try {
        const rows = await API.selectPublic('item_options', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort.asc' });
        (rows || []).forEach(function (o) {
          (S.opts[o.item_id] = S.opts[o.item_id] || []).push(o);
        });
      } catch (e) { S.opts = {}; }
      try {
        const offs = await API.selectPublic('offers', { select: '*', tenant_id: 'eq.' + S.tenant.id, order: 'sort_order.asc' });
        S.offers = Array.isArray(offs) ? offs : [];
      } catch (e) { S.offers = []; }
      buildBanner();
      buildCover();
      loadCart();
      renderOffers();
      renderAnn();
      renderChips();
      renderFeatured();
      renderList();
      renderBar();
      const qIn = $('q');
      if (qIn && S.lang === 'en') qIn.placeholder = 'Search the menu...';
      const lt = $('listTitle');
      if (lt && S.lang === 'en') lt.textContent = 'All items';
      $('q').addEventListener('input', function (e) {
        S.q = e.target.value; S.active = 'all'; renderChips(); renderFeatured(); renderList();
      });
      /* لغة المنيو */
      const langs = Array.isArray(S.tenant.menu_langs) ? S.tenant.menu_langs : ['ar'];
      const langBtn = $('langBtn');
      if (langBtn && langs.indexOf('en') > -1) {
        langBtn.classList.remove('hide');
        langBtn.textContent = S.lang === 'en' ? 'ع' : 'EN';
        document.documentElement.lang = S.lang === 'en' ? 'en' : 'ar';
        langBtn.onclick = function () {
          S.lang = S.lang === 'en' ? 'ar' : 'en';
          try { localStorage.setItem('tably_lang', S.lang); } catch (e) { }
          location.reload();
        };
      }

      showTrackPill();
      const shareBtn = $('shareTop');
      if (shareBtn) shareBtn.onclick = shareMenu;
      if (tableCode) $('sub').textContent = (String(S.tenant.address || '').trim() ? String(S.tenant.address).trim() + ' · ' : '') + tableName();
    } catch (e) {
      console.error(e);
      if (!retried) { retried = true; setTimeout(function () { boot(); }, 900); return; }
      showError();
    }
  }

  function showError() {
    const m = $('main');
    m.innerHTML = '';
    const box = el('div', 'merr');
    box.appendChild(el('p', 'mempty', 'مش قادر أحمّل المنيو دلوقتي. اتأكد إن النت شغال وجرّب تاني.'));
    const b = el('button', 'mretry', 'جرّب تاني');
    b.onclick = function () { b.disabled = true; b.textContent = 'بحمّل...'; location.reload(); };
    box.appendChild(b);
    m.appendChild(box);
    $('bar').classList.add('hide');
    $('chips').innerHTML = '';
  }

  boot();
})();
