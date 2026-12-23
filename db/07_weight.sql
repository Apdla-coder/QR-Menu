alter table public.items add column if not exists unit text not null default 'piece';

alter table public.items drop constraint if exists items_unit_chk;
alter table public.items add constraint items_unit_chk check (unit in ('piece', 'kg'));

alter table public.order_items alter column qty type numeric(10,3) using qty::numeric;
alter table public.order_items add column if not exists unit text not null default 'piece';

create or replace function public.place_order(p_slug text, p_table text, p_items jsonb, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.tenants;
  o public.orders;
  it record;
  u text;
  q numeric(10,3);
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

  for it in select * from jsonb_to_recordset(p_items) as x(id uuid, qty numeric) loop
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

    insert into public.order_items (order_id, item_id, name, price, qty, unit)
    select o.id, i.id, i.name, i.price, q, u
      from public.items i
     where i.id = it.id;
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

select unit, count(*) from public.items group by unit order by unit;
