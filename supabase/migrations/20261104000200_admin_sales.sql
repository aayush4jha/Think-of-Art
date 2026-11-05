-- =============================================================================
-- Admin sales & operations: aggregate read functions for the admin panel.
-- Security definer with explicit role checks; read-only.
-- =============================================================================

-- Customer directory with order statistics
create or replace function public.admin_customers(
  p_query text default null,
  p_filter text default 'all',
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id uuid, email text, full_name text, phone text, is_blocked boolean, created_at timestamptz,
  order_count bigint, lifetime_paise bigint, last_order_at timestamptz, total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(trim(coalesce(p_query, '')), '');
begin
  if not public.is_staff() and not public.is_trusted_context() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return query
  with stats as (
    select o.user_id,
           count(*) filter (where o.status not in ('pending_payment', 'expired', 'payment_failed')) as order_count,
           coalesce(sum(o.total_paise - o.refunded_paise) filter (where o.payment_status in ('paid', 'partially_refunded', 'refunded')), 0)::bigint as lifetime_paise,
           max(o.created_at) as last_order_at
      from public.orders o
     where o.user_id is not null
     group by o.user_id
  ), base as (
    select p.id, p.email::text, p.full_name, p.phone, p.is_blocked, p.created_at,
           coalesce(s.order_count, 0) as order_count,
           coalesce(s.lifetime_paise, 0)::bigint as lifetime_paise,
           s.last_order_at
      from public.profiles p
      left join stats s on s.user_id = p.id
     where (v_q is null or p.email::text ilike '%' || v_q || '%' or p.full_name ilike '%' || v_q || '%' or p.phone ilike '%' || v_q || '%')
       and (
         p_filter = 'all'
         or (p_filter = 'buyers' and coalesce(s.order_count, 0) > 0)
         or (p_filter = 'repeat' and coalesce(s.order_count, 0) > 1)
         or (p_filter = 'blocked' and p.is_blocked)
         or (p_filter = 'new' and p.created_at >= now() - interval '30 days')
       )
  )
  select b.*, count(*) over () as total_count
    from base b
   order by b.created_at desc
   limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

grant execute on function public.admin_customers(text, text, integer, integer) to authenticated, service_role;
