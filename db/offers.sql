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
