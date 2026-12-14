create or replace function public.tenant_menu_until(p_tenant uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select case
    when t.is_demo then 'infinity'::timestamptz
    when t.sub_status = 'trial' then t.trial_ends_at + interval '7 days'
    when t.sub_status = 'active' then coalesce(t.paid_until, 'infinity'::timestamptz) + interval '7 days'
    else greatest(coalesce(t.paid_until, now()), now()) + interval '7 days'
  end
  from public.tenants t
  where t.id = p_tenant
$$;

select slug, sub_status, paid_until, trial_ends_at, public.tenant_menu_until(id) as menu_until
from public.tenants
order by created_at;
