revoke execute on function public.demo_snapshot_take() from public, anon;
grant execute on function public.demo_snapshot_take() to authenticated;
revoke execute on function public.demo_reset() from public, anon, authenticated;

select has_function_privilege('anon', 'public.demo_snapshot_take()', 'execute') as anon_can_snapshot,
       has_function_privilege('anon', 'public.demo_reset()', 'execute') as anon_can_reset;
