-- Tably: حزمة منيو العميل — عروض بتخصم على السلة، لغتين، حساسية وسعرات، معرض صور للصنف
-- شغّله مرة واحدة في Supabase SQL Editor. آمن لو اتشغّل أكتر من مرة.

-- 1) العروض: كود خصم + نسبة + أصناف محددة + حد أدنى
alter table public.offers add column if not exists code text;
alter table public.offers add column if not exists discount_percent numeric(5,2);
alter table public.offers add column if not exists applies_to jsonb not null default '[]'::jsonb;
alter table public.offers add column if not exists min_total numeric(10,2) not null default 0;
alter table public.offers add column if not exists title_en text;

alter table public.orders add column if not exists discount numeric(10,2) not null default 0;
alter table public.orders add column if not exists offer_title text;

create index if not exists offers_code_idx on public.offers (tenant_id, lower(code));

-- 2) لغتين
alter table public.items add column if not exists name_en text;
alter table public.items add column if not exists description_en text;
alter table public.categories add column if not exists name_en text;
alter table public.tenants add column if not exists menu_langs text[] not null default array['ar']::text[];

-- 3) حساسية وسعرات
alter table public.items add column if not exists allergens text[] not null default array[]::text[];
alter table public.items add column if not exists calories int;

-- 4) معرض صور للصنف (لينكات صور زيادة)
alter table public.items add column if not exists gallery jsonb not null default '[]'::jsonb;

-- 5) place_order: بيحسب الخصم من الداتابيز مش من المتصفح
drop function if exists public.place_order(text, text, jsonb, text);

create or replace function public.place_order(p_slug text, p_table text, p_items jsonb, p_note text default null, p_offer text default null)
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
  sub numeric(10,2) := 0;
  off public.offers;
  disc numeric(10,2) := 0;
  line_total numeric(10,2);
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

  select coalesce(sum(price * qty), 0) into sub from public.order_items where order_id = o.id;

  -- الخصم: بكود أو بأول عرض شغال ينطبق على السلة
  if p_offer is not null and trim(p_offer) <> '' then
    select * into off from public.offers
     where tenant_id = t.id
       and lower(code) = lower(trim(p_offer))
       and is_active
       and (starts_at is null or starts_at <= now())
       and (ends_at is null or ends_at >= now())
     limit 1;
    if off.id is null then raise exception 'offer not found'; end if;
  end if;

  if off.id is not null then
    if sub < coalesce(off.min_total, 0) then raise exception 'offer min total'; end if;
    if jsonb_array_length(coalesce(off.applies_to, '[]'::jsonb)) > 0 then
      select coalesce(sum(oi.price * oi.qty), 0) into line_total
        from public.order_items oi
       where oi.order_id = o.id
         and oi.item_id::text in (select value from jsonb_array_elements_text(off.applies_to));
    else
      line_total := sub;
    end if;
    disc := round(line_total * coalesce(off.discount_percent, 0) / 100.0, 2);
    if disc > sub then disc := sub; end if;
  end if;

  update public.orders set
    total = greatest(0, sub - disc),
    discount = disc,
    offer_title = case when off.id is not null then off.title else null end,
    updated_at = now()
  where id = o.id
  returning * into o;

  if o.total <= 0 and disc = 0 then raise exception 'no valid items'; end if;

  return jsonb_build_object(
    'id', o.id, 'number', o.number, 'total', o.total,
    'subtotal', sub, 'discount', disc, 'offer', o.offer_title,
    'table', o.table_code, 'created_at', o.created_at
  );
end $$;

grant execute on function public.place_order(text, text, jsonb, text, text) to anon, authenticated;

-- 6) تأكيد
select
  (select count(*) from information_schema.columns where table_name = 'items' and column_name = 'name_en') as items_name_en,
  (select count(*) from information_schema.columns where table_name = 'items' and column_name = 'allergens') as items_allergens,
  (select count(*) from information_schema.columns where table_name = 'items' and column_name = 'gallery') as items_gallery,
  (select count(*) from information_schema.columns where table_name = 'offers' and column_name = 'discount_percent') as offers_discount,
  (select count(*) from information_schema.columns where table_name = 'orders' and column_name = 'discount') as orders_discount,
  (select count(*) from information_schema.routines where routine_name = 'place_order') as place_order_fn;
