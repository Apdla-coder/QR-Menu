-- Tably: one identity for everyone, the phone number
-- run in the Supabase SQL editor, safe to run again

drop function if exists public.admin_create_owner(uuid, text, text);
drop function if exists public.admin_link_owner(uuid, text);

create or replace function public.admin_create_owner(p_tenant uuid, p_login text, p_password text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  em text;
  uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'password too short'; end if;
  if l = '' then raise exception 'login required'; end if;

  if position('@' in l) > 0 then
    em := lower(l);
    ph := null;
  else
    ph := public.normalize_phone(l);
    if length(ph) < 10 or length(ph) > 15 then raise exception 'phone invalid'; end if;
    em := ph || '@tably.app';
  end if;

  if exists (select 1 from auth.users where lower(email) = em) then
    raise exception 'account already exists';
  end if;

  uid := gen_random_uuid();

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    crypt(p_password, gen_salt('bf')), now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('phone', coalesce(ph, '')));

  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', em), 'email', uid::text, now(), now(), now());

  insert into public.profiles (id, email, role, tenant_id, phone)
  values (uid, em, 'owner', p_tenant, ph)
  on conflict (id) do update
    set role = 'owner',
        tenant_id = p_tenant,
        phone = coalesce(excluded.phone, public.profiles.phone);

  return uid;
end $$;

create or replace function public.admin_link_owner(p_tenant uuid, p_login text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  uid uuid;
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  if l = '' then raise exception 'login required'; end if;

  if position('@' in l) > 0 then
    select id into uid from public.profiles where lower(email) = lower(l);
  else
    ph := public.normalize_phone(l);
    select id into uid from public.profiles
     where phone = ph or lower(email) = ph || '@tably.app'
     limit 1;
  end if;

  if uid is null then raise exception 'no account with this login'; end if;

  update public.profiles set tenant_id = null
   where tenant_id = p_tenant and id <> uid;

  update public.profiles
     set tenant_id = p_tenant,
         phone = coalesce(phone, ph),
         role = case when role = 'super' then 'super' else 'owner' end
   where id = uid;

  return uid;
end $$;

create or replace function public.login_email_for(p_login text)
returns text language plpgsql security definer set search_path = public as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  em text;
begin
  if l = '' then return null; end if;
  if position('@' in l) > 0 then return lower(l); end if;
  ph := public.normalize_phone(l);
  if length(ph) < 10 then return null; end if;
  select email into em from public.profiles where phone = ph limit 1;
  if em is not null then return em; end if;
  return ph || '@tably.app';
end $$;

create or replace function public.set_my_phone(p_phone text)
returns text language plpgsql security definer set search_path = public as $$
declare
  ph text := public.normalize_phone(p_phone);
  em text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(ph) < 10 or length(ph) > 15 then raise exception 'phone invalid'; end if;
  if exists (select 1 from public.profiles where phone = ph and id <> auth.uid()) then
    raise exception 'phone already registered';
  end if;
  update public.profiles set phone = ph where id = auth.uid() returning email into em;
  if em is null then raise exception 'no profile'; end if;
  return em;
end $$;

grant execute on function public.admin_create_owner(uuid, text, text) to authenticated;
grant execute on function public.admin_link_owner(uuid, text) to authenticated;
grant execute on function public.login_email_for(text) to anon, authenticated;
grant execute on function public.set_my_phone(text) to authenticated;
