drop function if exists public.get_public_customer_pass(text);

create function public.get_public_customer_pass(p_pass_code text)
returns table (
  business_id uuid,
  code text,
  business_name text,
  branch_name text,
  max_stamps integer,
  reward_title text,
  midpoint_reward_enabled boolean,
  midpoint_reward_title text,
  design jsonb,
  stamps integer,
  completed_cycles integer,
  subscription_blocked boolean
)
language sql
security definer
set search_path = ''
as $$
  select
    p.business_id,
    p.code,
    b.name,
    br.name,
    lp.max_stamps,
    lp.reward_title,
    lp.midpoint_reward_enabled,
    lp.midpoint_reward_title,
    lp.design,
    p.stamps,
    p.completed_cycles,
    not public.is_business_subscription_active(p.business_id)
  from public.customer_passes p
  join public.businesses b on b.id = p.business_id
  join public.branches br on br.business_id = b.id and br.is_active
  join public.loyalty_programs lp on lp.business_id = b.id
  where p.code = p_pass_code
    and p.is_active
  order by br.created_at
  limit 1;
$$;

revoke all on function public.get_public_customer_pass(text) from public;
grant execute on function public.get_public_customer_pass(text) to anon, authenticated;
