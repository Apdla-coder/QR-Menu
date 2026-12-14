create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null,
  description text,
  price_before numeric(10,2),
  price_after numeric(10,2) not null default 0,
  image_url text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists offers_tenant_idx on public.offers (tenant_id, sort_order);
alter table public.offers enable row level security;

drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers for select
  using (
    (is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
      and exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active'))
    or tenant_id = public.my_tenant_id()
    or public.is_super()
  );

drop policy if exists offers_owner_write on public.offers;
create policy offers_owner_write on public.offers for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

grant select on public.offers to anon, authenticated;
grant insert, update, delete on public.offers to authenticated;

delete from public.tenants where slug = 'demo-full';

insert into public.tenants (name, slug, address, phone, whatsapp, theme, brand_color, logo_url, ordering_enabled, order_mode, status)
values ('كافيه تجريبي', 'demo-full', 'التجمع الخامس · القاهرة الجديدة', '01001234567', '201001234567', 'caramel', null, 'https://apdla-coder.github.io/QR-Menu/brand/smile-face.png', true, 'inapp', 'active');

insert into public.categories (tenant_id, name, icon, sort)
select t.id, v.name, v.icon, v.sort
from public.tenants t
cross join (values
  ('قهوة ساخنة', 'hot', 1),
  ('قهوة باردة', 'iced', 2),
  ('مشروبات', 'glass', 3),
  ('حلويات', 'cake', 4),
  ('ساندوتشات', 'sand', 5),
  ('فطور', 'breakfast', 6)
) as v(name, icon, sort)
where t.slug = 'demo-full';

with v(cat, name, descr, price, img, badge, featured, sort) as (values
  ('قهوة ساخنة', 'قهوة تركي', 'على الرملة، محوج أو سادة', 30, 'turkish', 'الأكثر طلبًا', true, 1),
  ('قهوة ساخنة', 'إسبريسو', 'شوت مركز من بن مختص', 25, 'espresso', '', false, 2),
  ('قهوة ساخنة', 'لاتيه', 'إسبريسو مع حليب مبخّر', 45, 'latte', 'الأكثر طلبًا', true, 3),
  ('قهوة ساخنة', 'كابتشينو', 'رغوة حليب ناعمة', 40, 'cappuccino', '', false, 4),
  ('قهوة باردة', 'آيس لاتيه', 'قهوة باردة مع ثلج وحليب', 55, 'icedlatte', 'الأكثر طلبًا', true, 1),
  ('قهوة باردة', 'كولد برو', 'بن منقوع 18 ساعة', 50, 'coldbrew', '', false, 2),
  ('قهوة باردة', 'آيس كوفي', 'قهوة باردة مع ثلج', 45, 'icedcoffee', '', false, 3),
  ('قهوة باردة', 'آيس سبانيش', 'لاتيه بحليب مكثف محلى', 60, 'icedspanish', 'جديد', false, 4),
  ('مشروبات', 'موهيتو', 'ليمون ونعناع طازج', 45, 'mojito', '', false, 1),
  ('مشروبات', 'برتقال فريش', 'برتقال معصور طازج', 40, 'orange', '', false, 2),
  ('مشروبات', 'شوكولاتة ساخنة', 'شوكولاتة بالحليب الساخن', 50, 'hotchoc', '', false, 3),
  ('مشروبات', 'ليمون بالنعناع', 'ليمون ونعناع مثلج', 35, 'lemonmint', '', false, 4),
  ('حلويات', 'تشيز كيك', 'قطعة تشيز كيك بكريز', 65, 'cheesecake', '', false, 1),
  ('حلويات', 'براوني', 'براوني شوكولاتة سخن', 55, 'brownie', '', false, 2),
  ('حلويات', 'تيراميسو', 'طبقات قهوة وماسكاربوني', 60, 'tiramisu', '', false, 3),
  ('حلويات', 'دونات', 'دونات بكريمة الشوكولاتة', 35, 'donut', '', false, 4),
  ('ساندوتشات', 'كلوب ساندوتش', 'فراخ وجبنة وخس وطماطم', 75, 'club', '', false, 1),
  ('ساندوتشات', 'توست جبنة', 'جبنة شيدر مشوية', 40, 'toast', '', false, 2),
  ('فطور', 'أومليت', 'بيض مخفوق بالأعشاب', 45, 'omelette', '', false, 1),
  ('فطور', 'بان كيك', 'بان كيك بالعسل والتوت', 65, 'pancakes', '', false, 2)
)
insert into public.items (tenant_id, category_id, name, description, price, image_url, badge, featured, available, sort)
select t.id, c.id, v.name, v.descr, v.price,
       'https://apdla-coder.github.io/QR-Menu/demo/' || v.img || '.jpg',
       nullif(v.badge, ''), v.featured, true, v.sort
from v
join public.tenants t on t.slug = 'demo-full'
join public.categories c on c.tenant_id = t.id and c.name = v.cat;

insert into public.offers (tenant_id, title, description, price_before, price_after, image_url, is_active, sort_order)
select t.id, v.title, v.descr, v.pb, v.pa, 'https://apdla-coder.github.io/QR-Menu/demo/' || v.img || '.jpg', true, v.sort
from public.tenants t
cross join (values
  ('كومبو الفطار', 'بان كيك + قهوة تركي بسعر واحد', 95, 70, 'pancakes', 1),
  ('ساندوتش ومشروب', 'كلوب ساندوتش + آيس لاتيه', 110, 85, 'club', 2),
  ('آيس لاتيه الصيف', 'خصم على الآيس لاتيه طول اليوم', 55, 40, 'icedlatte', 3)
) as v(title, descr, pb, pa, img, sort)
where t.slug = 'demo-full';

insert into public.tables (tenant_id, code, label, active)
select t.id, 'T' || g.n, 'ترابيزة ' || g.n, true
from public.tenants t
cross join generate_series(1, 8) as g(n)
where t.slug = 'demo-full';
