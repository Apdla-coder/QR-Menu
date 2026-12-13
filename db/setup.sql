-- Tably - schema, RLS, functions, seed
-- run in the Supabase SQL editor (safe to run again)

create extension if not exists pgcrypto with schema extensions;

-- ---------- tables ----------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  phone text,
  whatsapp text,
  address text,
  theme text not null default 'caramel',
  brand_color text,
  ordering_enabled boolean not null default true,
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'owner' check (role in ('super','owner')),
  tenant_id uuid references public.tenants(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  icon text default 'hot',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(10,2) not null default 0,
  image_url text,
  badge text,
  featured boolean not null default false,
  available boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.tables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  label text not null,
  code text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create index if not exists items_tenant_idx on public.items(tenant_id);
create index if not exists categories_tenant_idx on public.categories(tenant_id);
create index if not exists tables_tenant_idx on public.tables(tenant_id);

-- ---------- helper functions ----------
create or replace function public.my_tenant_id()
returns uuid language sql stable security definer set search_path = public as $$
  select tenant_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_super()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'super' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  n int;
  t uuid;
begin
  select count(*) into n from public.profiles;
  select id into t from public.tenants order by created_at limit 1;
  insert into public.profiles (id, email, role, tenant_id)
  values (new.id, new.email, case when n = 0 then 'super' else 'owner' end,
          case when n = 0 then t else null end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- row level security ----------
alter table public.tenants enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.tables enable row level security;

drop policy if exists tenants_public_read on public.tenants;
create policy tenants_public_read on public.tenants for select using (true);

drop policy if exists tenants_owner_update on public.tenants;
create policy tenants_owner_update on public.tenants for update to authenticated
  using (id = public.my_tenant_id() or public.is_super())
  with check (id = public.my_tenant_id() or public.is_super());

drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super());

drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories for select
  using (exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active'));

drop policy if exists categories_owner_write on public.categories;
create policy categories_owner_write on public.categories for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

drop policy if exists items_public_read on public.items;
create policy items_public_read on public.items for select
  using (exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active'));

drop policy if exists items_owner_write on public.items;
create policy items_owner_write on public.items for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

drop policy if exists tables_public_read on public.tables;
create policy tables_public_read on public.tables for select
  using (exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active'));

drop policy if exists tables_owner_write on public.tables;
create policy tables_owner_write on public.tables for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

-- owners may only change their own brand columns
revoke insert, delete on public.tenants from authenticated;
revoke update on public.tenants from authenticated;
grant update (name, slug, logo_url, phone, whatsapp, address, theme, brand_color, ordering_enabled)
  on public.tenants to authenticated;

-- ---------- super admin functions ----------
create or replace function public.admin_create_tenant(
  p_name text, p_slug text, p_phone text default null,
  p_whatsapp text default null, p_theme text default 'caramel')
returns public.tenants language plpgsql security definer set search_path = public as $$
declare r public.tenants;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  insert into public.tenants (name, slug, phone, whatsapp, theme)
  values (p_name, lower(regexp_replace(p_slug, '[^a-zA-Z0-9-]', '', 'g')), p_phone, p_whatsapp, p_theme)
  returning * into r;
  return r;
end $$;

create or replace function public.admin_set_status(p_tenant uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  update public.tenants set status = p_status where id = p_tenant;
end $$;

create or replace function public.admin_delete_tenant(p_tenant uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  delete from public.tenants where id = p_tenant;
end $$;

create or replace function public.admin_create_owner(p_tenant uuid, p_email text, p_password text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid;
  e text := lower(trim(p_email));
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'password too short'; end if;
  if exists (select 1 from auth.users where lower(email) = e) then raise exception 'email already exists'; end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e,
    crypt(p_password, gen_salt('bf')), now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', e), 'email', e, now(), now(), now());
  insert into public.profiles (id, email, role, tenant_id)
  values (uid, e, 'owner', p_tenant)
  on conflict (id) do update set role = 'owner', tenant_id = excluded.tenant_id;
  return uid;
end $$;

create or replace function public.admin_link_owner(p_tenant uuid, p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  update public.profiles set tenant_id = p_tenant, role = 'owner'
  where lower(email) = lower(trim(p_email)) returning id into uid;
  if uid is null then raise exception 'no account with this email'; end if;
  return uid;
end $$;

-- ---------- seed: first café ----------
insert into public.tenants (name, slug, theme, ordering_enabled, address)
values ('كافيه تجريبي', 'demo', 'caramel', true, 'القاهرة الجديدة')
on conflict (slug) do nothing;

insert into public.categories (tenant_id, name, icon, sort)
select t.id, v.name, v.icon, v.sort
from public.tenants t
join (values
  ('قهوة ساخنة', 'hot', 1),
  ('قهوة باردة', 'iced', 2),
  ('مشروبات', 'glass', 3),
  ('حلويات', 'cake', 4),
  ('ساندوتشات', 'sand', 5)
) as v(name, icon, sort) on true
where t.slug = 'demo'
  and not exists (select 1 from public.categories c where c.tenant_id = t.id);

insert into public.items (tenant_id, category_id, name, description, price, badge, featured, sort)
select t.id, c.id, v.name, v.descr, v.price, v.badge, v.featured, v.sort
from public.tenants t
join (values
  ('قهوة ساخنة', 'لاتيه ساخن', 'إسبريسو مع حليب مبخّر', 45, 'الأكثر طلبًا', true, 1),
  ('قهوة ساخنة', 'كابتشينو', 'رغوة حليب ناعمة', 40, 'الأكثر طلبًا', true, 2),
  ('قهوة ساخنة', 'قهوة تركي', 'على الطريقة التركية', 30, 'جديد', true, 3),
  ('قهوة ساخنة', 'إسبريسو', 'شوت مركز', 25, null, false, 4),
  ('قهوة باردة', 'آيس لاتيه', 'قهوة باردة مع ثلج', 55, 'عرض', true, 5),
  ('قهوة باردة', 'كولد برو', 'قهوة باردة مركزة', 50, null, false, 6),
  ('قهوة باردة', 'آيس سبانيش', 'لاتيه بحليب مكثف', 60, 'جديد', false, 7),
  ('مشروبات', 'موهيتو', 'ليمون ونعناع', 45, null, false, 8),
  ('مشروبات', 'شاي مثلج', 'خوخ أو ليمون', 35, null, false, 9),
  ('حلويات', 'تشيز كيك', 'قطعة تشيز كيك بكريز', 65, 'جديد', false, 10),
  ('حلويات', 'براوني', 'براوني شوكولاتة سخن', 55, null, false, 11),
  ('حلويات', 'كرواسون', 'زبدة طازجة', 35, null, false, 12),
  ('ساندوتشات', 'كلوب ساندوتش', 'فراخ وجبنة وخس', 75, null, false, 13),
  ('ساندوتشات', 'توست جبنة', 'جبنة مشوية', 40, null, false, 14)
) as v(cat, name, descr, price, badge, featured, sort) on true
join public.categories c on c.tenant_id = t.id and c.name = v.cat
where t.slug = 'demo'
  and not exists (select 1 from public.items i where i.tenant_id = t.id);

-- ---------- storage for menu images ----------
insert into storage.buckets (id, name, public) values ('menu', 'menu', true)
on conflict (id) do nothing;

drop policy if exists menu_public_read on storage.objects;
create policy menu_public_read on storage.objects for select using (bucket_id = 'menu');

drop policy if exists menu_owner_insert on storage.objects;
create policy menu_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'menu' and (storage.foldername(name))[1] = public.my_tenant_id()::text);

drop policy if exists menu_owner_update on storage.objects;
create policy menu_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'menu' and (storage.foldername(name))[1] = public.my_tenant_id()::text);

drop policy if exists menu_owner_delete on storage.objects;
create policy menu_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'menu' and (storage.foldername(name))[1] = public.my_tenant_id()::text);
