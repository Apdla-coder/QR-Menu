create table if not exists public.demo_snapshot (
  id int primary key default 1,
  cats jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  offers jsonb not null default '[]'::jsonb,
  tables jsonb not null default '[]'::jsonb,
  taken_at timestamptz not null default now()
);

alter table public.demo_snapshot enable row level security;
revoke all on public.demo_snapshot from anon, authenticated;

update public.tenants set is_demo = true, plan = 'basic', sub_status = 'active'
 where slug in ('demo', 'demo-full');

create or replace function public.demo_snapshot_take()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t uuid;
begin
  if auth.uid() is not null and not public.is_super() then raise exception 'not allowed'; end if;

  select id into t from public.tenants where is_demo order by created_at limit 1;
  if t is null then raise exception 'no demo cafe'; end if;

  insert into public.demo_snapshot (id, cats, items, offers, tables, taken_at)
  values (
    1,
    coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'icon', c.icon, 'sort', c.sort) order by c.sort)
                from public.categories c where c.tenant_id = t), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
                'name', i.name, 'description', i.description, 'price', i.price,
                'image_url', i.image_url, 'badge', i.badge, 'featured', i.featured,
                'available', i.available, 'sort', i.sort,
                'cat', (select c.name from public.categories c where c.id = i.category_id)
              ) order by i.sort)
                from public.items i where i.tenant_id = t), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
                'title', o.title, 'description', o.description,
                'price_before', o.price_before, 'price_after', o.price_after,
                'image_url', o.image_url, 'is_active', o.is_active, 'sort_order', o.sort_order
              ) order by o.sort_order)
                from public.offers o where o.tenant_id = t), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('code', x.code, 'label', x.label) order by x.code)
                from public.tables x where x.tenant_id = t), '[]'::jsonb),
    now()
  )
  on conflict (id) do update set
    cats = excluded.cats,
    items = excluded.items,
    offers = excluded.offers,
    tables = excluded.tables,
    taken_at = excluded.taken_at;
end $$;

revoke execute on function public.demo_snapshot_take() from public, anon;
grant execute on function public.demo_snapshot_take() to authenticated;

create or replace function public.demo_reset()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t uuid;
  s public.demo_snapshot;
begin
  select id into t from public.tenants where is_demo order by created_at limit 1;
  if t is null then return; end if;

  select * into s from public.demo_snapshot where id = 1;
  if s.id is null then return; end if;

  delete from public.order_items where order_id in (select id from public.orders where tenant_id = t);
  delete from public.orders where tenant_id = t;
  delete from public.offers where tenant_id = t;
  delete from public.items where tenant_id = t;
  delete from public.tables where tenant_id = t;
  delete from public.categories where tenant_id = t;

  insert into public.categories (tenant_id, name, icon, sort)
    select t, x.name, coalesce(x.icon, 'hot'), coalesce(x.sort, 0)
      from jsonb_to_recordset(s.cats) as x(name text, icon text, sort int);

  insert into public.items (tenant_id, category_id, name, description, price, image_url, badge, featured, available, sort)
    select t, c.id, x.name, x.description, coalesce(x.price, 0), x.image_url, x.badge,
           coalesce(x.featured, false), coalesce(x.available, true), coalesce(x.sort, 0)
      from jsonb_to_recordset(s.items) as x(name text, description text, price numeric, image_url text,
                                           badge text, featured boolean, available boolean, sort int, cat text)
      left join public.categories c on c.tenant_id = t and c.name = x.cat;

  insert into public.offers (tenant_id, title, description, price_before, price_after, image_url, is_active, sort_order)
    select t, x.title, x.description, x.price_before, coalesce(x.price_after, 0), x.image_url,
           coalesce(x.is_active, true), coalesce(x.sort_order, 0)
      from jsonb_to_recordset(s.offers) as x(title text, description text, price_before numeric,
                                             price_after numeric, image_url text, is_active boolean, sort_order int);

  insert into public.tables (tenant_id, code, label)
    select t, x.code, x.label
      from jsonb_to_recordset(s.tables) as x(code text, label text);

  update public.tenants set demo_reset_at = now() where id = t;
end $$;

revoke execute on function public.demo_reset() from public, anon, authenticated;

create or replace function public.menu_state(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.tenants;
  tid uuid;
begin
  select * into t from public.tenants where slug = lower(trim(coalesce(p_slug, ''))) limit 1;
  if t.id is null then return jsonb_build_object('exists', false); end if;

  if t.is_demo and (t.demo_reset_at is null or t.demo_reset_at < now() - interval '6 hours') then
    tid := t.id;
    perform public.demo_reset();
    select * into t from public.tenants where id = tid;
  end if;

  return jsonb_build_object(
    'exists', true,
    'live', public.tenant_public_ok(t.id),
    'name', t.name,
    'demo', t.is_demo,
    'menu_until', public.tenant_menu_until(t.id)
  );
end $$;

grant execute on function public.menu_state(text) to anon, authenticated;

select public.demo_snapshot_take();
select public.demo_reset();
select slug, is_demo, plan, sub_status, demo_reset_at from public.tenants order by created_at;
