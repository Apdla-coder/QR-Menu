-- Tably: repair accounts created with a phone number typed into the email field
-- run in the Supabase SQL editor, safe to run again

update public.profiles
   set phone = coalesce(phone, public.normalize_phone(regexp_replace(email, '[^0-9]', '', 'g'))),
       email = public.normalize_phone(regexp_replace(email, '[^0-9]', '', 'g')) || '@tably.app'
 where position('@' in email) = 0;

update public.profiles
   set phone = public.normalize_phone(phone)
 where phone is not null and phone <> public.normalize_phone(phone);

update auth.users u
   set email = p.email
  from public.profiles p
 where p.id = u.id
   and position('@' in u.email) = 0;

update auth.identities i
   set identity_data = jsonb_set(coalesce(i.identity_data, '{}'::jsonb), '{email}', to_jsonb(p.email))
  from public.profiles p
 where p.id = i.user_id
   and position('@' in coalesce(i.identity_data ->> 'email', '')) = 0;

select p.email, p.phone, p.role,
       (u.email is not null) as auth_user_ok,
       (u.email = p.email) as emails_match
from public.profiles p
left join auth.users u on u.id = p.id
order by p.role, p.email;
