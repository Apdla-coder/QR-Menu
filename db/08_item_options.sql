-- Tably: خيارات الصنف (أحجام وإضافات)
-- شغّله مرة واحدة في Supabase SQL Editor. آمن لو اتشغّل أكتر من مرة.
-- بعد تشغيله: كل صنف يقدر ياخد مجموعات خيارات (الحجم / الإضافات)، والعميل يختار،
-- والسعر بيتحسب في السلة والطلب، والطلب بيحفظ اختياراته.

-- ---------- 1) جدول الخيارات ----------
create table if not exists public.item_options (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  group_name text not null default 'الحجم',
  name text not null,
  price_delta numeric(10,2) not null default 0,
  is_default boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists item_options_item_idx on public.item_options(item_id);
create index if not exists item_options_tenant_idx on public.item_options(tenant_id);

-- مجموعة واحدة بس تختار منها واحد (الحجم)، والباقي إضافات متعددة
alter table public.item_options add column if not exists multi boolean not null default false;

-- ---------- 2) الطلب بيحفظ الاختيارات ----------
alter table public.order_items add column if not exists options text;
alter table public.order_items add column if not exists options_total numeric(10,2) not null default 0;

-- ---------- 3) الصلاحيات ----------
alter table public.item_options enable row level security;

drop policy if exists item_options_public_read on public.item_options;
create policy item_options_public_read on public.item_options for select
  using (public.tenant_public_ok(tenant_id)
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists item_options_owner_write on public.item_options;
create policy item_options_owner_write on public.item_options for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

grant select on public.item_options to anon, authenticated;
grant insert, update, delete on public.item_options to authenticated;

-- ---------- 4) place_order بيحسب الخيارات ----------
create or replace function public.place_order(p_slug text, p_table text, p_items jsonb, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.tenants;
  o public.orders;
  it record;
  u text;
  q numeric(10,3);
  opt record;
  picked text;
  extra numeric(10,2);
  base numeric(10,2);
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

  for it in select * from jsonb_to_recordset(p_items) as x(id uuid, qty numeric, opts jsonb) loop
    u := null;
    select coalesce(i.unit, 'piece') into u
      from public.items i
     where i.id = it.id and i.tenant_id = t.id and i.available;

    if u is null then
      continue;
    end if;

    if u = 'kg' then
      q := round(greatest(0.05, least(20, coalesce(it.qty, 0.5))), 3);
    else
      q := greatest(1, least(99, round(coalesce(it.qty, 1))));
    end if;

    -- الخيارات: أسامي الخيارات اللي جاية من العميل، وسعرها من الداتابيز مش من المتصفح
    picked := null;
    extra := 0;
    if it.opts is not null and jsonb_typeof(it.opts) = 'array' then
      for opt in
        select o2.name, o2.price_delta
          from public.item_options o2
         where o2.item_id = it.id
           and o2.tenant_id = t.id
           and o2.name in (select value from jsonb_array_elements_text(it.opts))
      loop
        picked := coalesce(picked || ' · ', '') || opt.name;
        extra := extra + coalesce(opt.price_delta, 0);
      end loop;
    end if;

    select i.price into base from public.items i where i.id = it.id;

    insert into public.order_items (order_id, item_id, name, price, qty, unit, options, options_total)
    values (o.id, it.id, (select i.name from public.items i where i.id = it.id),
            coalesce(base, 0) + extra, q, u, picked, extra * q);
  end loop;

  update public.orders set
    total = (select coalesce(sum(price * qty), 0) from public.order_items where order_id = o.id),
    updated_at = now()
  where id = o.id
  returning * into o;

  if o.total <= 0 then raise exception 'no valid items'; end if;

  return jsonb_build_object(
    'id', o.id, 'number', o.number, 'total', o.total,
    'table', o.table_code, 'created_at', o.created_at
  );
end $$;

grant execute on function public.place_order(text, text, jsonb, text) to anon, authenticated;

-- ---------- 5) تأكيد ----------
select
  (select count(*) from information_schema.tables where table_name = 'item_options') as item_options_table,
  (select count(*) from information_schema.columns where table_name = 'order_items' and column_name = 'options') as order_items_options;
