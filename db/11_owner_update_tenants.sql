-- Taply: صاحب الكافيه يقدر يحفظ إعدادات كافيهه
-- السبب: صلاحية التعديل على tenants كانت معمولة لأعمدة بعينها (column-level)،
-- فلما ضفنا عمود menu_langs في 10_customer_menu.sql، العمود الجديد مكانش داخل في الصلاحية،
-- وظهر "permission denied for table tenants" عند الحفظ.
-- الحل: صلاحية تعديل على مستوى الجدول كله، فمافيش عمود جديد يعطّل الحفظ تاني.
-- شغّله مرة واحدة. آمن لو اتشغّل أكتر من مرة.

grant select, update on public.tenants to authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.offers to authenticated;
grant select, insert, update, delete on public.tables to authenticated;
grant select, insert, update, delete on public.item_options to authenticated;
grant select, update on public.orders to authenticated;
grant select, insert, update, delete on public.order_items to authenticated;
grant select on public.profiles to authenticated;

-- صاحب الكافيه يعدّل صفّه هو بس، والسوبر أدمن يعدّل أي كافيه
drop policy if exists tenants_owner_update on public.tenants;
create policy tenants_owner_update on public.tenants for update to authenticated
  using (id = public.my_tenant_id() or public.is_super())
  with check (id = public.my_tenant_id() or public.is_super());

-- مفيش إضافة أو حذف كافيهات من صاحب الكافيه
revoke insert, delete on public.tenants from anon, authenticated;

-- تأكيد
select grantee, privilege_type, table_name
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('tenants', 'items', 'offers', 'tables', 'item_options', 'orders')
  and grantee in ('authenticated')
order by table_name, privilege_type;

select policyname, cmd, roles::text
from pg_policies
where schemaname = 'public' and tablename = 'tenants';
