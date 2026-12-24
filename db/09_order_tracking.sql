-- Tably: متابعة الطلب للعميل + تقييم بعد الطلب
-- شغّله مرة واحدة في Supabase SQL Editor. آمن لو اتشغّل أكتر من مرة.

-- ---------- 1) حالة الطلب للعميل ----------
-- بيرجّع حالة الطلب برقمه واسم الكافيه بس (مش بيانات عملاء تانية)
create or replace function public.order_status(p_slug text, p_number int)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'number', o.number,
           'status', o.status,
           'total', o.total,
           'table', o.table_code,
           'created_at', o.created_at,
           'updated_at', o.updated_at
         )
  from public.orders o
  join public.tenants t on t.id = o.tenant_id
  where t.slug = lower(trim(coalesce(p_slug, '')))
    and o.number = p_number
  limit 1
$$;

grant execute on function public.order_status(text, int) to anon, authenticated;

-- ---------- 2) تقييم بعد الطلب ----------
create table if not exists public.order_ratings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  note text,
  created_at timestamptz not null default now(),
  unique (order_id)
);

create index if not exists order_ratings_tenant_idx on public.order_ratings(tenant_id);

alter table public.order_ratings enable row level security;

drop policy if exists order_ratings_owner_read on public.order_ratings;
create policy order_ratings_owner_read on public.order_ratings for select to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super());

grant select on public.order_ratings to authenticated;

-- العميل بيقيّم برقم الطلب (واحد بس لكل طلب)
create or replace function public.rate_order(p_slug text, p_number int, p_stars int, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.tenants;
  o public.orders;
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then
    raise exception 'stars must be 1..5';
  end if;

  select * into t from public.tenants
   where slug = lower(trim(coalesce(p_slug, ''))) limit 1;
  if t.id is null then raise exception 'menu not available'; end if;

  select * into o from public.orders
   where tenant_id = t.id and number = p_number limit 1;
  if o.id is null then raise exception 'order not found'; end if;

  insert into public.order_ratings (tenant_id, order_id, stars, note)
  values (t.id, o.id, p_stars, nullif(trim(coalesce(p_note, '')), ''))
  on conflict (order_id) do update set stars = excluded.stars, note = excluded.note;

  return jsonb_build_object('ok', true, 'stars', p_stars);
end $$;

grant execute on function public.rate_order(text, int, int, text) to anon, authenticated;

-- ---------- 3) متوسط التقييم للكافيه (للوحة صاحب الكافيه) ----------
create or replace function public.tenant_rating(p_tenant uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'count', count(*),
           'avg', coalesce(round(avg(stars)::numeric, 2), 0)
         )
  from public.order_ratings
  where tenant_id = p_tenant
    and (tenant_id = public.my_tenant_id() or public.is_super())
$$;

grant execute on function public.tenant_rating(uuid) to authenticated;

-- ---------- 4) تأكيد ----------
select
  (select count(*) from information_schema.routines where routine_name = 'order_status') as order_status_fn,
  (select count(*) from information_schema.routines where routine_name = 'rate_order') as rate_order_fn,
  (select count(*) from information_schema.tables where table_name = 'order_ratings') as ratings_table;
