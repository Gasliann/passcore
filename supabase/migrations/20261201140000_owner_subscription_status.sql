create or replace function public.is_business_subscription_active_internal(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not b.subscription_enforced
    or exists (
      select 1
      from public.subscriptions s
      where s.business_id = b.id
        and s.status in ('active', 'cancelled')
        and s.billing_period_end > now()
    )
  from public.businesses b
  where b.id = p_business_id
  limit 1;
$$;

revoke all on function public.is_business_subscription_active_internal(uuid) from public, anon, authenticated, service_role;

create or replace function public.is_business_subscription_active(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1
      from public.businesses b
      where b.id = p_business_id
        and b.owner_id = auth.uid()
    )
    then public.is_business_subscription_active_internal(p_business_id)
    else false
  end;
$$;

revoke all on function public.is_business_subscription_active(uuid) from public, anon, authenticated, service_role;
grant execute on function public.is_business_subscription_active(uuid) to authenticated;

create or replace function public.require_active_subscription(p_business_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_business_subscription_active_internal(p_business_id) then
    raise exception 'Suscripción vencida. Realiza el pago para volver a usar los pases.';
  end if;
end;
$$;

revoke all on function public.require_active_subscription(uuid) from public, anon, authenticated, service_role;

create or replace function public.get_public_customer_pass(p_pass_code text)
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
    not public.is_business_subscription_active_internal(p.business_id)
  from public.customer_passes p
  join public.businesses b on b.id = p.business_id
  join public.branches br on br.business_id = b.id and br.is_active
  join public.loyalty_programs lp on lp.business_id = b.id
  where p.code = p_pass_code
    and p.is_active
  order by br.created_at
  limit 1;
$$;

revoke all on function public.get_public_customer_pass(text) from public, anon, authenticated, service_role;
grant execute on function public.get_public_customer_pass(text) to anon, authenticated;

create or replace function public.get_public_business_enrollment(p_business_id uuid)
returns table (
  business_name text,
  branch_name text,
  max_stamps integer,
  reward_title text,
  midpoint_reward_enabled boolean,
  midpoint_reward_title text,
  design jsonb,
  subscription_blocked boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    b.name,
    br.name,
    lp.max_stamps,
    lp.reward_title,
    lp.midpoint_reward_enabled,
    lp.midpoint_reward_title,
    lp.design,
    not public.is_business_subscription_active_internal(b.id)
  from public.businesses b
  join public.branches br on br.business_id = b.id and br.is_active
  join public.loyalty_programs lp on lp.business_id = b.id
  where b.id = p_business_id
  order by br.created_at
  limit 1;
$$;

revoke all on function public.get_public_business_enrollment(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_public_business_enrollment(uuid) to anon, authenticated;

create or replace function public.get_public_business_campaigns(p_business_id uuid)
returns table (
  id uuid,
  title text,
  message text,
  branch_name text,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.title, c.message, br.name, c.ends_at
  from public.campaigns c
  join public.businesses b on b.id = c.business_id
  left join public.branches br on br.id = c.branch_id and br.is_active
  where c.business_id = p_business_id
    and c.status = 'active'
    and c.starts_at <= now()
    and (c.ends_at is null or c.ends_at > now())
    and (c.branch_id is null or br.id is not null)
    and public.is_business_subscription_active_internal(p_business_id)
    and exists (
      select 1
      from public.subscriptions s
      where s.business_id = p_business_id
        and s.plan_id = 'pro'
        and s.status in ('active', 'cancelled')
        and s.billing_period_end > now()
    )
    and (c.branch_id is null or public.is_business_branch_within_plan(p_business_id, c.branch_id))
  order by c.starts_at desc
  limit 10;
$$;

revoke all on function public.get_public_business_campaigns(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_public_business_campaigns(uuid) to anon, authenticated;
