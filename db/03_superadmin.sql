create or replace function public.admin_tenant_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_super() then raise exception 'not allowed'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id,
      'name', t.name,
      'slug', t.slug,
      'status', t.status,
      'theme', t.theme,
      'brand_color', t.brand_color,
      'logo_url', t.logo_url,
      'phone', t.phone,
      'whatsapp', t.whatsapp,
      'address', t.address,
      'order_mode', t.order_mode,
      'ordering_enabled', t.ordering_enabled,
      'created_at', t.created_at,
      'plan', t.plan,
      'sub_status', t.sub_status,
      'trial_ends_at', t.trial_ends_at,
      'paid_until', t.paid_until,
      'max_items', t.max_items,
      'max_branches', t.max_branches,
      'is_demo', t.is_demo,
      'created_via', t.created_via,
      'menu_live', public.tenant_public_ok(t.id),
      'menu_live_until', public.tenant_menu_until(t.id),
      'items', (select count(*) from public.items i where i.tenant_id = t.id),
      'tables', (select count(*) from public.tables x where x.tenant_id = t.id),
      'orders', (select count(*) from public.orders o where o.tenant_id = t.id),
      'owner_phone', (select p.phone from public.profiles p where p.tenant_id = t.id limit 1),
      'owner_email', (select p.email from public.profiles p where p.tenant_id = t.id limit 1)
    ) order by t.created_at)
    from public.tenants t
  ), '[]'::jsonb);
end $$;

grant execute on function public.admin_tenant_list() to authenticated;

create or replace function public.admin_set_plan(p_tenant uuid, p_months int default 1)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m int := greatest(1, coalesce(p_months, 1));
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  update public.tenants set
    plan = 'basic',
    sub_status = 'active',
    paid_until = greatest(now(), coalesce(paid_until, now())) + (m || ' months')::interval
  where id = p_tenant;
end $$;

create or replace function public.admin_extend_trial(p_tenant uuid, p_days int default 7)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  d int := greatest(1, coalesce(p_days, 7));
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  update public.tenants set
    trial_ends_at = greatest(now(), coalesce(trial_ends_at, now())) + (d || ' days')::interval,
    sub_status = case when sub_status = 'active' then 'active' else 'trial' end
  where id = p_tenant;
end $$;

create or replace function public.admin_set_sub_status(p_tenant uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  if p_status not in ('trial', 'active', 'past_due', 'canceled') then
    raise exception 'bad status';
  end if;
  update public.tenants set sub_status = p_status where id = p_tenant;
end $$;

create or replace function public.admin_set_limits(p_tenant uuid, p_items int, p_branches int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super() then raise exception 'not allowed'; end if;
  update public.tenants set
    max_items = greatest(1, coalesce(p_items, max_items)),
    max_branches = greatest(1, coalesce(p_branches, max_branches))
  where id = p_tenant;
end $$;

create or replace function public.admin_platform_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_super() then raise exception 'not allowed'; end if;

  return (
    select jsonb_build_object(
      'cafes', count(*) filter (where not t.is_demo),
      'trial', count(*) filter (where not t.is_demo and t.sub_status = 'trial'),
      'paid', count(*) filter (where not t.is_demo and t.sub_status = 'active'),
      'paused', count(*) filter (where not t.is_demo and not public.tenant_public_ok(t.id)),
      'suspended', count(*) filter (where not t.is_demo and t.status <> 'active'),
      'items', (select count(*) from public.items i
                 join public.tenants x on x.id = i.tenant_id where not x.is_demo),
      'orders', (select count(*) from public.orders o
                  join public.tenants x on x.id = o.tenant_id where not x.is_demo),
      'new_this_week', count(*) filter (where not t.is_demo and t.created_at > now() - interval '7 days')
    )
    from public.tenants t
  );
end $$;

grant execute on function public.admin_set_plan(uuid, int) to authenticated;
grant execute on function public.admin_extend_trial(uuid, int) to authenticated;
grant execute on function public.admin_set_sub_status(uuid, text) to authenticated;
grant execute on function public.admin_set_limits(uuid, int, int) to authenticated;
grant execute on function public.admin_platform_stats() to authenticated;
