/* shared sign-in page: phone number + password, no email confirmation */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  let mode = 'login';

  function msg(text, kind) {
    const box = $('authMsg');
    box.innerHTML = '';
    if (!text) return;
    const d = document.createElement('div');
    d.className = 'msg ' + (kind || 'err');
    d.textContent = text;
    box.appendChild(d);
  }
  function btnLabel(t) {
    const l = $('doLogin').querySelector('.lbl');
    if (l) l.textContent = t; else $('doLogin').textContent = t;
  }
  function busy(b) {
    $('doLogin').disabled = b;
    $('doLogin').classList.toggle('is-busy', b);
  }

  function normPhone(v) {
    let d = String(v || '').replace(/[^0-9]/g, '');
    if (d.slice(0, 2) === '00') d = d.slice(2);
    if (d.slice(0, 1) === '0') d = '20' + d.slice(1);
    if (d.length === 10 && d.slice(0, 1) === '1') d = '20' + d;
    return d;
  }
  function isEmail(v) { return String(v || '').indexOf('@') > -1; }
  function phoneEmail(v) { return normPhone(v) + '@tably.app'; }

  function arabErr(e) {
    const m = (e && e.message) || '';
    if (/phone already registered/i.test(m)) return 'الرقم ده متسجل بالفعل. اضغط «عندي حساب بالفعل» وادخل.';
    if (/phone invalid/i.test(m)) return 'الرقم مش صح. اكتبه بالشكل 01012345678.';
    if (/password too short/i.test(m)) return 'الباسورد قصير، خليه ٦ حروف على الأقل.';
    if (/Invalid login credentials/i.test(m)) return 'الرقم أو الباسورد غلط.';
    if (/Email not confirmed/i.test(m)) return 'الحساب ده محتاج تأكيد إيميل. سجّل برقم الموبايل بدل كده.';
    if (/User already registered/i.test(m)) return 'الرقم ده متسجل بالفعل. اضغط «عندي حساب بالفعل» وادخل.';
    if (/Unable to validate email|invalid format/i.test(m)) return 'الرقم أو البيانات مش صح.';
    if (/rate limit|too many/i.test(m)) return 'محاولات كتير. استنى شوية وجرّب تاني.';
    if (/Could not find the function|PGRST202/i.test(m)) return 'التسجيل بالرقم لسه مش متفعّل على السيرفر. كلم السوبر أدمن يشغّل ملف التسجيل.';
    return m || 'حصلت مشكلة. جرّب تاني.';
  }

  async function route() {
    let p = null;
    try { p = await API.profile(); } catch (e) { API.clear(); return false; }
    if (!p) return false;
    if (p.role === 'super') location.replace('super.html');
    else if (!p.tenant_id) location.replace('onboarding.html');
    else location.replace('admin.html');
    return true;
  }

  function paint() {
    const up = mode === 'signup';
    $('nameField').style.display = up ? '' : 'none';
    $('authTitle').textContent = up ? 'افتح حساب كافيهك' : 'أهلاً بيك تاني';
    $('authSub').textContent = up
      ? 'اسمك ورقم موبايلك وباسورد. الدخول على طول، مفيش إيميل ومفيش تأكيد.'
      : 'ادخل برقم الموبايل والباسورد بتاع حساب كافيهك.';
    $('idLabel').textContent = up ? 'رقم الموبايل' : 'رقم الموبايل أو الإيميل';
    $('email').placeholder = '01012345678';
    btnLabel(up ? 'اعمل الحساب' : 'دخول');
    $('toggleMode').textContent = up ? 'عندي حساب بالفعل' : 'أول مرة؟ اعمل حساب';
    $('forgot').style.display = up ? 'none' : '';
    document.title = up ? 'Tably — حساب جديد' : 'Tably — دخول';
    msg('');
  }

  $('toggleMode').onclick = function () {
    mode = mode === 'login' ? 'signup' : 'login';
    paint();
  };

  $('doLogin').onclick = async function () {
    const raw = $('email').value.trim();
    const pass = $('password').value;
    busy(true); msg('');
    try {
      if (mode === 'signup') {
        const name = $('fullname').value.trim();
        const ph = normPhone(raw);
        if (ph.length < 10) { msg('اكتب رقم موبايل صح، مثال 01012345678'); busy(false); return; }
        if (pass.length < 6) { msg('الباسورد ٦ حروف على الأقل'); busy(false); return; }
        const r = await API.rpc('signup_phone', { p_phone: ph, p_password: pass, p_name: name || null });
        const email = (r && r.email) || (ph + '@tably.app');
        await API.login(email, pass);
      } else {
        if (!raw || !pass) { msg('اكتب رقمك والباسورد.'); busy(false); return; }
        let email = isEmail(raw) ? raw : phoneEmail(raw);
        try {
          const found = await API.rpc('login_email_for', { p_login: raw });
          if (found) email = found;
        } catch (e) { }
        await API.login(email, pass);
      }
      if (!(await route())) {
        msg('اتعمل دخول، بس مفيش ملف حساب ليك في المنصة. كلم السوبر أدمن.', 'ok');
        busy(false);
      }
    } catch (e) {
      msg(arabErr(e));
      busy(false);
    }
  };

  $('forgot').onclick = async function () {
    const raw = $('email').value.trim();
    if (!isEmail(raw)) {
      msg('الحسابات اللي بتسجّل بالموبايل مش فيها استرجاع باسورد. كلم السوبر أدمن يظبطلك باسورد جديد.');
      return;
    }
    busy(true); msg('');
    try {
      await API.recover(raw);
      msg('بعتنالك لينك تغيير الباسورد على ' + raw + '. افتحه من الإيميل واعمل باسورد جديد.', 'ok');
    } catch (e) {
      msg(arabErr(e));
    }
    busy(false);
  };

  if (/[?&]mode=signup\b/.test(location.search)) mode = 'signup';
  paint();

  $('password').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') $('doLogin').click();
  });

  route();
})();
