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
