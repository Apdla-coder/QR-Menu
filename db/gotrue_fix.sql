-- Tably: make SQL-created accounts readable by Supabase Auth
-- run in the Supabase SQL editor, safe to run again

do $$
declare
  cols text[] := array['confirmation_token','recovery_token','email_change',
    'email_change_token_new','email_change_token_current','phone_change',
    'phone_change_token','reauthentication_token'];
  c text;
  sets text := '';
begin
  foreach c in array cols loop
    if exists (select 1 from information_schema.columns
                where table_schema = 'auth' and table_name = 'users' and column_name = c) then
      sets := sets || format('%I = coalesce(%I, %L), ', c, c, '');
    end if;
  end loop;
  sets := sets || 'instance_id = coalesce(instance_id, ''00000000-0000-0000-0000-000000000000''), '
              || 'aud = coalesce(aud, ''authenticated''), '
              || 'role = coalesce(role, ''authenticated''), '
              || 'email_confirmed_at = coalesce(email_confirmed_at, now())';
  execute 'update auth.users u set ' || sets ||
          ' where exists (select 1 from public.profiles p where p.id = u.id)';
end $$;

update auth.identities
   set provider_id = user_id::text
 where provider_id is null;

create or replace function public.signup_phone(p_phone text, p_password text, p_name text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  ph text := public.normalize_phone(p_phone);
  em text;
  uid uuid;
  cols text[] := array['confirmation_token','recovery_token','email_change',
    'email_change_token_new','email_change_token_current','phone_change',
    'phone_change_token','reauthentication_token'];
  c text;
  sets text := '';
begin
  if length(ph) < 10 or length(ph) > 15 then raise exception 'phone invalid'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'password too short'; end if;
  em := ph || '@tably.app';
  if exists (select 1 from public.profiles where phone = ph) then raise exception 'phone already registered'; end if;
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'phone already registered'; end if;

  uid := gen_random_uuid();

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    crypt(p_password, gen_salt('bf')), now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('phone', ph, 'name', coalesce(p_name, '')));

  foreach c in array cols loop
    if exists (select 1 from information_schema.columns
                where table_schema = 'auth' and table_name = 'users' and column_name = c) then
      sets := sets || format('%I = %L, ', c, '');
    end if;
  end loop;
  if sets <> '' then
    execute 'update auth.users set ' || rtrim(sets, ', ') || ' where id = $1' using uid;
  end if;

  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', em), 'email', uid::text, now(), now(), now());

  insert into public.profiles (id, email, role, tenant_id, name, phone)
  values (uid, em, 'owner', null, nullif(trim(coalesce(p_name, '')), ''), ph)
  on conflict (id) do update
    set name = excluded.name,
        phone = excluded.phone;

  return jsonb_build_object('email', em, 'phone', ph);
end $$;

create or replace function public.admin_create_owner(p_tenant uuid, p_login text, p_password text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  l text := trim(coalesce(p_login, ''));
  ph text;
  em text;
  uid uuid;
  cols text[] := array['confirmation_token','recovery_token','email_change',
    'email_change_token_new','email_change_token_current','phone_change',
    'phone_change_token','reauthentication_token'];
  c text;
  sets text := '';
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

  foreach c in array cols loop
    if exists (select 1 from information_schema.columns
                where table_schema = 'auth' and table_name = 'users' and column_name = c) then
      sets := sets || format('%I = %L, ', c, '');
    end if;
  end loop;
  if sets <> '' then
    execute 'update auth.users set ' || rtrim(sets, ', ') || ' where id = $1' using uid;
  end if;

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

grant execute on function public.signup_phone(text, text, text) to anon, authenticated;
grant execute on function public.admin_create_owner(uuid, text, text) to authenticated;

select u.email,
       u.instance_id, u.aud, u.role,
       (u.email_confirmed_at is not null) as confirmed,
       (u.encrypted_password is not null) as has_password
from auth.users u
where exists (select 1 from public.profiles p where p.id = u.id)
order by u.email;
