-- Tably: an owner always sees and edits their own cafe, even when it is suspended
-- run in the Supabase SQL editor, safe to run again

drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories for select
  using (exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active')
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists items_public_read on public.items;
create policy items_public_read on public.items for select
  using (exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active')
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists tables_public_read on public.tables;
create policy tables_public_read on public.tables for select
  using (exists (select 1 from public.tenants t where t.id = tenant_id and t.status = 'active')
         or tenant_id = public.my_tenant_id()
         or public.is_super());

drop policy if exists categories_owner_write on public.categories;
create policy categories_owner_write on public.categories for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

drop policy if exists items_owner_write on public.items;
create policy items_owner_write on public.items for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

drop policy if exists tables_owner_write on public.tables;
create policy tables_owner_write on public.tables for all to authenticated
  using (tenant_id = public.my_tenant_id() or public.is_super())
  with check (tenant_id = public.my_tenant_id() or public.is_super());

select p.email, p.role, p.tenant_id is not null as linked, t.slug, t.status
from public.profiles p
left join public.tenants t on t.id = p.tenant_id
order by p.role, p.email;
