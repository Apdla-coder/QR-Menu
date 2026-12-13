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
begin
  insert into public.profiles (id, email, role, tenant_id)
  values (new.id, new.email, 'owner', null)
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
create policy tenants_public_read on public.tenants for select
  using (status = 'active' or id = public.my_tenant_id() or public.is_super());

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

create or replace function public.admin_create_owner(p_tenant uuid, p_login text, p_password text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  em text;
  uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'password too short'; end if;
  if l = '' then raise exception 'login required'; end if;

  if position('@' in l) > 0 then
    em := lower(l);
    ph := null;
  else
    ph := public.normalize_phone(l);
    if length(ph) < 10 or length(ph) > 15 then raise exception 'phone invalid'; end if;
    em := ph || '@tably.app';
  end if;

  if exists (select 1 from auth.users where lower(email) = em) then
    raise exception 'account already exists';
  end if;

  uid := gen_random_uuid();

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    crypt(p_password, gen_salt('bf')), now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('phone', coalesce(ph, '')));

  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', em), 'email', uid::text, now(), now(), now());

  insert into public.profiles (id, email, role, tenant_id, phone)
  values (uid, em, 'owner', p_tenant, ph)
  on conflict (id) do update
    set role = 'owner',
        tenant_id = p_tenant,
        phone = coalesce(excluded.phone, public.profiles.phone);

  return uid;
end $$;

create or replace function public.admin_link_owner(p_tenant uuid, p_login text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  if l = '' then raise exception 'login required'; end if;

  if position('@' in l) > 0 then
    select id into uid from public.profiles where lower(email) = lower(l);
  else
    ph := public.normalize_phone(l);
    select id into uid from public.profiles
     where phone = ph or lower(email) = ph || '@tably.app'
     limit 1;
  end if;

  if uid is null then raise exception 'no account with this login'; end if;

  update public.profiles set tenant_id = null
   where tenant_id = p_tenant and id <> uid;

  update public.profiles
     set tenant_id = p_tenant,
         phone = coalesce(phone, ph),
         role = case when role = 'super' then 'super' else 'owner' end
   where id = uid;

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

-- order mode: inapp (order from the menu) or whatsapp
alter table public.tenants add column if not exists order_mode text not null default 'inapp';

-- orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated by default as identity,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  table_code text,
  status text not null default 'new',
  total numeric(10,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_tenant_idx on public.orders(tenant_id, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  name text not null,
  price numeric(10,2) not null,
  qty int not null default 1,
  note text
);
create index if not exists order_items_order_idx on public.order_items(order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists orders_owner_read on public.orders;
create policy orders_owner_read on public.orders for select to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super());

drop policy if exists orders_owner_update on public.orders;
create policy orders_owner_update on public.orders for update to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

drop policy if exists order_items_owner_read on public.order_items;
create policy order_items_owner_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o
                 where o.id = order_id
                   and (o.tenant_id = public.my_tenant_id() or public.is_super())));

-- customers place orders through this function only; prices come from the database
create or replace function public.place_order(p_slug text, p_table text, p_items jsonb, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.tenants;
  o public.orders;
  it record;
  tot numeric(10,2) := 0;
begin
  select * into t from public.tenants
   where slug = lower(trim(coalesce(p_slug, ''))) and status = 'active' limit 1;
  if t.id is null then raise exception 'menu not available'; end if;
  if t.ordering_enabled is false then raise exception 'ordering is off'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty order';
  end if;
  if jsonb_array_length(p_items) > 60 then raise exception 'too many items'; end if;

  insert into public.orders (tenant_id, table_code, note)
  values (t.id, nullif(trim(coalesce(p_table, '')), ''), nullif(trim(coalesce(p_note, '')), ''))
  returning * into o;

  for it in select * from jsonb_to_recordset(p_items) as x(id uuid, qty int) loop
    insert into public.order_items (order_id, item_id, name, price, qty)
    select o.id, i.id, i.name, i.price, greatest(1, least(99, coalesce(it.qty, 1)))
      from public.items i
     where i.id = it.id and i.tenant_id = t.id and i.available;
  end loop;

  update public.orders set
    total = (select coalesce(sum(price * qty), 0) from public.order_items where order_id = o.id),
    updated_at = now()
  where id = o.id
  returning * into o;

  if o.total <= 0 then raise exception 'no valid items'; end if;

  return jsonb_build_object('id', o.id, 'number', o.number, 'total', o.total, 'table', o.table_code);
end $$;

grant execute on function public.place_order(text, text, jsonb, text) to anon, authenticated;

-- Tably: transferring a cafe from one owner to another
-- run in the Supabase SQL editor, safe to run again

create or replace function public.admin_link_owner(p_tenant uuid, p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  select id into uid from public.profiles where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no account with this email'; end if;
  update public.profiles set tenant_id = null
   where tenant_id = p_tenant and id <> uid;
  update public.profiles
     set tenant_id = p_tenant,
         role = case when role = 'super' then 'super' else 'owner' end
   where id = uid;
  return uid;
end $$;

-- ---------- hardening: no automatic super admin, no client writes to profiles ----------
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

revoke execute on function public.admin_create_tenant(text, text, text, text, text) from anon, public;
revoke execute on function public.admin_set_status(uuid, text) from anon, public;
revoke execute on function public.admin_delete_tenant(uuid) from anon, public;
revoke execute on function public.admin_create_owner(uuid, text, text) from anon, public;
revoke execute on function public.admin_link_owner(uuid, text) from anon, public;

grant execute on function public.admin_create_tenant(text, text, text, text, text) to authenticated;
grant execute on function public.admin_set_status(uuid, text) to authenticated;
grant execute on function public.admin_delete_tenant(uuid) to authenticated;
grant execute on function public.admin_create_owner(uuid, text, text) to authenticated;
grant execute on function public.admin_link_owner(uuid, text) to authenticated;

-- Tably: table grants. Row level security stays on and decides the rows.
-- run in the Supabase SQL editor, safe to run again

grant usage on schema public to anon, authenticated;

grant select on public.tenants to anon, authenticated;
revoke insert, delete on public.tenants from anon, authenticated;
revoke update on public.tenants from anon, authenticated;
grant update (name, slug, logo_url, phone, whatsapp, address, theme, brand_color, ordering_enabled, order_mode)
  on public.tenants to authenticated;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

grant select on public.items to anon, authenticated;
grant insert, update, delete on public.items to authenticated;

grant select on public.tables to anon, authenticated;
grant insert, update, delete on public.tables to authenticated;

grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;

grant select on public.profiles to authenticated;
revoke insert, update, delete on public.profiles from anon, authenticated;

grant execute on function public.place_order(text, text, jsonb, text) to anon, authenticated;
grant execute on function public.my_tenant_id() to anon, authenticated;
grant execute on function public.is_super() to anon, authenticated;

select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
  and table_name in ('tenants', 'categories', 'items', 'tables', 'orders', 'order_items', 'profiles')
group by grantee, table_name
order by table_name, grantee;

create or replace function public.login_email_for(p_login text)
returns text language plpgsql security definer set search_path = public as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  em text;
begin
  if l = '' then return null; end if;
  if position('@' in l) > 0 then return lower(l); end if;
  ph := public.normalize_phone(l);
  if length(ph) < 10 then return null; end if;
  select email into em from public.profiles where phone = ph limit 1;
  if em is not null then return em; end if;
  return ph || '@tably.app';
end $$;

create or replace function public.set_my_phone(p_phone text)
returns text language plpgsql security definer set search_path = public as $$
declare
  ph text := public.normalize_phone(p_phone);
  em text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(ph) < 10 or length(ph) > 15 then raise exception 'phone invalid'; end if;
  if exists (select 1 from public.profiles where phone = ph and id <> auth.uid()) then
    raise exception 'phone already registered';
  end if;
  update public.profiles set phone = ph where id = auth.uid() returning email into em;
  if em is null then raise exception 'no profile'; end if;
  return em;
end $$;

grant execute on function public.admin_create_owner(uuid, text, text) to authenticated;
grant execute on function public.admin_link_owner(uuid, text) to authenticated;
grant execute on function public.login_email_for(text) to anon, authenticated;
grant execute on function public.set_my_phone(text) to authenticated;
