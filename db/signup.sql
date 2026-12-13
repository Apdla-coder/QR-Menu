-- Tably: phone signup without email confirmation
-- run in the Supabase SQL editor, safe to run again

alter table public.profiles add column if not exists name text;
alter table public.profiles add column if not exists phone text;

create unique index if not exists profiles_phone_key
  on public.profiles (phone) where phone is not null;

create or replace function public.normalize_phone(p_raw text)
returns text language plpgsql immutable as $$
declare d text;
begin
  d := regexp_replace(coalesce(p_raw, ''), '[^0-9]', '', 'g');
  if left(d, 2) = '00' then d := substr(d, 3); end if;
  if left(d, 1) = '0' then d := '20' || substr(d, 2); end if;
  if length(d) = 10 and left(d, 1) = '1' then d := '20' || d; end if;
  return d;
end $$;

create or replace function public.signup_phone(p_phone text, p_password text, p_name text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  ph text := public.normalize_phone(p_phone);
  em text;
  uid uuid;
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

grant execute on function public.normalize_phone(text) to anon, authenticated;
grant execute on function public.signup_phone(text, text, text) to anon, authenticated;

select count(*) filter (where role = 'super') as super_admins,
       count(*) filter (where phone is not null) as phone_accounts,
       count(*) as all_profiles
from public.profiles;
