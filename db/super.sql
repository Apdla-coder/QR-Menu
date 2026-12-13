-- Tably: transferring a cafe from one owner to another
-- run in the Supabase SQL editor, safe to run again

create or replace function public.admin_link_owner(p_tenant uuid, p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  select id into uid from public.profiles where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no account with this email'; end if;
  update public.profiles set tenant_id = null
   where tenant_id = p_tenant and id <> uid;
  update public.profiles
     set tenant_id = p_tenant,
         role = case when role = 'super' then 'super' else 'owner' end
   where id = uid;
  return uid;
end $$;
