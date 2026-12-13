-- Tably: super admin is granted explicitly, never automatically
-- run in the Supabase SQL editor, safe to run again

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role, tenant_id)
  values (new.id, new.email, 'owner', null)
  on conflict (id) do nothing;
  return new;
end $$;

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists tenants_public_read on public.tenants;
create policy tenants_public_read on public.tenants for select
  using (status = 'active' or id = public.my_tenant_id() or public.is_super());

revoke execute on function public.admin_create_tenant(text, text, text, text, text) from anon, public;
revoke execute on function public.admin_set_status(uuid, text) from anon, public;
revoke execute on function public.admin_delete_tenant(uuid) from anon, public;
revoke execute on function public.admin_create_owner(uuid, text, text) from anon, public;
revoke execute on function public.admin_link_owner(uuid, text) from anon, public;

grant execute on function public.admin_create_tenant(text, text, text, text, text) to authenticated;
grant execute on function public.admin_set_status(uuid, text) to authenticated;
grant execute on function public.admin_delete_tenant(uuid) to authenticated;
grant execute on function public.admin_create_owner(uuid, text, text) to authenticated;
grant execute on function public.admin_link_owner(uuid, text) to authenticated;

select count(*) filter (where role = 'super') as super_admins,
       count(*) filter (where role = 'owner') as owners,
       count(*) as all_profiles
from public.profiles;
