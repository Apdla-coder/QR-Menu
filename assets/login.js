/* shared sign-in page: routes each account to its own dashboard */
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
  function busy(b) { $('doLogin').disabled = b; }

  function arabErr(e) {
    const m = (e && e.message) || '';
    if (/Invalid login credentials/i.test(m)) return 'الإيميل أو الباسورد غلط.';
    if (/Email not confirmed/i.test(m)) return 'الإيميل لسه مش متأكد. افتح لينك التأكيد اللي في إيميلك الأول.';
    if (/User already registered/i.test(m)) return 'الإيميل ده متسجل بالفعل. اضغط «عندي حساب بالفعل» وادخل.';
    if (/Password should be at least/i.test(m)) return 'الباسورد قصير. خليه ٦ حروف على الأقل.';
    if (/Unable to validate email|invalid format/i.test(m)) return 'الإيميل مش صحيح.';
    if (/rate limit|too many/i.test(m)) return 'محاولات كتير. استنى شوية وجرّب تاني.';
    return m || 'حصلت مشكلة. جرّب تاني.';
  }

  async function route() {
    let p = null;
    try { p = await API.profile(); } catch (e) { API.clear(); return false; }
    if (!p) return false;
    location.replace(p.role === 'super' ? 'super.html' : 'admin.html');
    return true;
  }

  $('toggleMode').onclick = function () {
    mode = mode === 'login' ? 'signup' : 'login';
    const up = mode === 'signup';
    $('authTitle').textContent = up ? 'حساب جديد' : 'دخول';
    $('authSub').textContent = up ? 'الحساب الجديد بيتعمل عادي، وبعدها السوبر أدمن بيربطه بكافيه.' : 'إيميلك وباسوردك.';
    $('doLogin').textContent = up ? 'اعمل الحساب' : 'دخول';
    $('toggleMode').textContent = up ? 'عندي حساب بالفعل' : 'أول مرة؟ اعمل حساب';
    msg('');
  };

  $('doLogin').onclick = async function () {
    const email = $('email').value.trim(), pass = $('password').value;
    if (!email || !pass) { msg('اكتب الإيميل والباسورد.'); return; }
    busy(true); msg('');
    try {
      if (mode === 'signup') {
        const r = await API.signup(email, pass);
        if (!r.session) {
          msg('الحساب اتعمل. افتح لينك التأكيد اللي في إيميلك، وبعدها ادخل من هنا.', 'ok');
          busy(false);
          return;
        }
      } else {
        await API.login(email, pass);
      }
      if (!(await route())) {
        msg('اتعمل دخول، بس مفيش ملف حساب ليك في المنصة. كلم السوبر أدمن.');
        busy(false);
      }
    } catch (e) {
      msg(arabErr(e));
      busy(false);
    }
  };

  $('forgot').onclick = async function () {
    const email = $('email').value.trim();
    if (!email) { msg('اكتب إيميلك الأول في الخانة فوق، وبعدها اضغط «نسيت الباسورد».'); return; }
    busy(true); msg('');
    try {
      await API.recover(email);
      msg('بعتنالك لينك تغيير الباسورد على ' + email + '. افتحه من الإيميل واعمل باسورد جديد.', 'ok');
    } catch (e) {
      msg(arabErr(e));
    }
    busy(false);
  };

  $('password').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') $('doLogin').click();
  });

  route();
})();
