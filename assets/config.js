window.CFG = {
  url: 'https://xdiwdfbzcjnzgiafgweb.supabase.co',
  key: 'sb_publishable_5c7_hbriD37FSnECFk3xeA_d3BWM3Q3',
  bucket: 'menu',
  build: 'saas-2026-12-24-n'
};

/* اللينك الأساسي للمنيو: مكان واحد بس. أي لينك أو QR بيتولّد في أي صفحة بياخده من هنا.
   غيّر السطر ده بس لو الدومين اتغيّر — كل الأكواد القديمة المطبوعة تفضل شغالة على الدومين التاني. */
window.CFG.base = 'https://taply-f29.pages.dev';

window.CFG.menuBase = function () {
  return String(window.CFG.base || '').replace(/\/+$/, '') + '/menu.html';
};

window.CFG.menuUrl = function (slug, code) {
  var u = window.CFG.menuBase();
  var q = [];
  if (slug) q.push('c=' + encodeURIComponent(slug));
  if (code) q.push('t=' + encodeURIComponent(code));
  return q.length ? u + '?' + q.join('&') : u;
};

/* خطة الاشتراك: الأرقام كلها هنا في مكان واحد.
   نفس القيم الافتراضية محفوطة في الداتابيز (db/01_subscription.sql)، والسيرفر هو اللي بيفرضها فعليًا. */
window.CFG.plan = {
  name: 'الخطة الأساسية',
  trialDays: 14,
  maxItems: 30,
  maxBranches: 1,
  graceDays: 7
};

/* visible error bar: any uncaught error on any page shows a red strip instead of failing silently */
(function () {
  var last = '';
  function show(msg) {
    msg = String(msg || 'مشكلة غير معروفة');
    if (msg === last) return;
    last = msg;
    var b = document.getElementById('__errbar');
    if (!b) {
      b = document.createElement('div');
      b.id = '__errbar';
      b.style.cssText = 'position:fixed;left:10px;right:10px;bottom:10px;z-index:99999;background:#b3261e;color:#fff;' +
        'font:600 13px/1.6 system-ui,-apple-system,sans-serif;padding:10px 14px;border-radius:12px;' +
        'box-shadow:0 8px 28px rgba(0,0,0,.28);direction:rtl;text-align:right;max-height:40vh;overflow:auto';
      b.onclick = function () { b.remove(); last = ''; };
      (document.body || document.documentElement).appendChild(b);
    }
    b.textContent = 'حصل خطأ: ' + msg + ' (اضغط هنا تقفل الرسالة)';
  }
  window.__err = show;
  window.addEventListener('error', function (e) {
    if (e && e.message) show(e.message);
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    show((r && (r.message || r)) || 'مشكلة غير معروفة');
  });
})();
