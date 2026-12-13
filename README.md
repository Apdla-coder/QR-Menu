# Tably

منيو إلكتروني بكيو ار، منصة واحدة لكذا كافيه.

كل كافيه له صفحة منيو خاصة، وأصنافه وصوره وسمته. الكيو ار بيفتح منيو الكافيه ده بس، وكل ترابيزة ليها لينك لوحدها.

الموقع: https://apdla-coder.github.io/QR-Menu/

## الصفحات

| الملف | لمين | بيفتح إزاي |
| --- | --- | --- |
| `menu.html` | العميل | `menu.html?c=<slug>` أو `menu.html?c=<slug>&t=<رقم الترابيزة>` |
| `admin.html` | صاحب الكافيه | تسجيل دخول بإيميل وباسورد |
| `super.html` | السوبر أدمن | تسجيل دخول بإيميل وباسورد |

مفيش build ومفيش dependencies خارجية: HTML + CSS + JS، والبيانات من Supabase مباشرة بالـ REST API.

## التركيب

### ١. سوباباز

1. افتح المشروع `xdiwdfbzcjnzgiafgweb`.
2. SQL Editor ← New query ← الصق كل محتوى `db/setup.sql` ← Run.
3. Authentication ← Sign In / Providers ← Email ← اقفل **Confirm email** ← Save.

الملف بيعمل: الجداول (tenants, profiles, categories, items, tables)، الـ RLS، دوال السوبر أدمن، bucket الصور، وكافيه تجريبي اسمه `demo` بـ ١٤ صنف كعينة.

### ٢. GitHub Pages

Settings ← Pages ← Source: **Deploy from a branch** ← Branch: **main** / **(root)** ← Save.

### ٣. أول حساب

افتح `admin.html` ← "أول مرة؟ اعمل حساب" ← إيميل وباسورد.

أول حساب في المنصة بيبقى **سوبر أدمن** ومربوط بالكافيه التجريبي `demo`.

### ٤. الاستخدام

- `super.html`: إضافة كافيهات، إيقاف/تشغيل، حذف، طباعة الكيو ار، وعمل حساب لصاحب الكافيه.
- `admin.html`: الأصناف، الأقسام، السمة (٨ سمات + لون مخصص)، الطلب (متاح / تصفح بس)، اللوجو، بيانات التواصل.
- `menu.html?c=demo`: منيو العميل للكافيه التجريبي.

## ملاحظات

- الصور بتتخزن في Supabase Storage جوّه bucket اسمه `menu`، وبتترفع من لوحة صاحب الكافيه.
- وضع "تصفح بس": مفيش سلة ولا أزرار طلب، بس منيو وصور وأسعار وزرار اتصال.
- الطلب بيطلع رسالة واتساب فيها الأصناف والإجمالي ورقم الترابيزة.
- مفتاح سوباباز في `assets/config.js` مفتاح عام (publishable)، والحماية الفعلية في سياسات الـ RLS.
- اللوجو في `brand/` — يترفع من لوحة التحكم.

## English

Tably — multi-tenant QR menu platform: one static site, many cafés. Public menu per café by slug, an owner dashboard, and a super-admin dashboard with QR generation. Static HTML/CSS/JS, Supabase for data, auth, and image storage. See `db/setup.sql` for schema, RLS policies, and functions. Demo café slug: `demo`.
