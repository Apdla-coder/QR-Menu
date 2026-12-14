create or replace function public.self_signup_tenant(
  p_name text,
  p_slug text,
  p_theme text default 'caramel',
  p_phone text default null,
  p_address text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pr public.profiles;
  sl text;
  t public.tenants;
begin
  if uid is null then raise exception 'not signed in'; end if;

  select * into pr from public.profiles where id = uid;
  if pr.id is null then raise exception 'no profile'; end if;
  if pr.role = 'super' then raise exception 'super cannot own a cafe'; end if;
  if pr.tenant_id is not null then raise exception 'already has a cafe'; end if;

  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'name required'; end if;

  sl := lower(regexp_replace(coalesce(p_slug, ''), '[^a-zA-Z0-9-]', '', 'g'));
  if length(sl) < 2 then raise exception 'slug invalid'; end if;
  if exists (select 1 from public.tenants where slug = sl) then raise exception 'slug taken'; end if;

  insert into public.tenants (
    name, slug, theme, phone, address, plan, sub_status, trial_ends_at,
    created_via, max_items, max_branches, branches
  )
  values (
    trim(p_name), sl, coalesce(p_theme, 'caramel'),
    nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_address, '')), ''),
    'trial', 'trial', now() + interval '14 days',
    'self', 30, 1, 1
  )
  returning * into t;

  insert into public.categories (tenant_id, name, icon, sort) values
    (t.id, 'مشروبات ساخنة', 'hot', 1),
    (t.id, 'مشروبات باردة', 'iced', 2),
    (t.id, 'حلويات', 'cake', 3);

  update public.profiles set tenant_id = t.id where id = uid;

  return jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'slug', t.slug,
    'theme', t.theme,
    'trial_ends_at', t.trial_ends_at
  );
end $$;

grant execute on function public.self_signup_tenant(text, text, text, text, text) to authenticated;

create or replace function public.my_subscription(p_tenant uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  tid uuid;
  t public.tenants;
begin
  tid := coalesce(p_tenant, public.my_tenant_id());
  if tid is null then return null; end if;
  if not (tid = public.my_tenant_id() or public.is_super()) then
    raise exception 'not allowed';
  end if;

  select * into t from public.tenants where id = tid;
  if t.id is null then return null; end if;

  return jsonb_build_object(
    'tenant_id', t.id,
    'plan', t.plan,
    'status', t.sub_status,
    'trial_ends_at', t.trial_ends_at,
    'paid_until', t.paid_until,
    'menu_live', public.tenant_public_ok(t.id),
    'menu_live_until', public.tenant_menu_until(t.id),
    'max_items', t.max_items,
    'max_branches', t.max_branches,
    'branches', t.branches,
    'is_demo', t.is_demo,
    'items_used', (select count(*) from public.items i where i.tenant_id = t.id),
    'days_left', case
      when t.sub_status = 'trial'
      then greatest(0, ceil(extract(epoch from (t.trial_ends_at - now())) / 86400))::int
      else null
    end
  );
end $$;

grant execute on function public.my_subscription(uuid) to authenticated;
