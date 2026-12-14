alter table public.tenants add column if not exists plan text not null default 'trial';
alter table public.tenants add column if not exists sub_status text not null default 'trial';
alter table public.tenants add column if not exists trial_ends_at timestamptz not null default (now() + interval '14 days');
alter table public.tenants add column if not exists paid_until timestamptz;
alter table public.tenants add column if not exists max_items int not null default 30;
alter table public.tenants add column if not exists max_branches int not null default 1;
alter table public.tenants add column if not exists branches int not null default 1;
alter table public.tenants add column if not exists is_demo boolean not null default false;
alter table public.tenants add column if not exists demo_reset_at timestamptz;
alter table public.tenants add column if not exists created_via text not null default 'admin';

alter table public.tenants drop constraint if exists tenants_sub_status_chk;
alter table public.tenants add constraint tenants_sub_status_chk
  check (sub_status in ('trial', 'active', 'past_due', 'canceled'));

create or replace function public.tenant_menu_until(p_tenant uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select case
    when t.is_demo then 'infinity'::timestamptz
    when t.sub_status = 'trial' then t.trial_ends_at + interval '7 days'
    when t.sub_status = 'active' then coalesce(t.paid_until, 'infinity'::timestamptz) + interval '7 days'
    else greatest(coalesce(t.paid_until, now()), now()) + interval '7 days'
  end
  from public.tenants t
  where t.id = p_tenant
$$;

create or replace function public.tenant_public_ok(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select t.status = 'active' and (t.is_demo or public.tenant_menu_until(t.id) > now())
    from public.tenants t
    where t.id = p_tenant
  ), false)
$$;

grant execute on function public.tenant_menu_until(uuid) to anon, authenticated;
grant execute on function public.tenant_public_ok(uuid) to anon, authenticated;

drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories for select
  using (public.tenant_public_ok(tenant_id)
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists items_public_read on public.items;
create policy items_public_read on public.items for select
  using (public.tenant_public_ok(tenant_id)
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists tables_public_read on public.tables;
create policy tables_public_read on public.tables for select
  using (public.tenant_public_ok(tenant_id)
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers for select
  using ((is_active
          and (starts_at is null or starts_at <= now())
          and (ends_at is null or ends_at >= now())
          and public.tenant_public_ok(tenant_id))
         or tenant_id = public.my_tenant_id()
         or public.is_super());

create or replace function public.enforce_item_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cap int;
  used int;
begin
  select max_items into cap from public.tenants where id = new.tenant_id;
  if cap is null then return new; end if;
  select count(*) into used from public.items where tenant_id = new.tenant_id;
  if used >= cap then
    raise exception 'plan item limit reached';
  end if;
  return new;
end $$;

drop trigger if exists items_plan_limit on public.items;
create trigger items_plan_limit before insert on public.items
for each row execute function public.enforce_item_limit();

create or replace function public.enforce_branch_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.branches > new.max_branches then
    raise exception 'plan branch limit reached';
  end if;
  return new;
end $$;

drop trigger if exists tenants_branch_limit on public.tenants;
create trigger tenants_branch_limit before insert or update on public.tenants
for each row execute function public.enforce_branch_limit();

select slug, plan, sub_status, trial_ends_at, paid_until, max_items, max_branches, is_demo
from public.tenants
order by created_at;
