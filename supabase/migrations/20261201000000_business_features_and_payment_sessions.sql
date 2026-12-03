create table if not exists public.payment_checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  provider text not null check (provider in ('mercadopago', 'paypal')),
  plan_id text not null check (plan_id in ('starter', 'growth', 'pro')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  status text not null default 'creating'
    check (status in ('creating', 'pending', 'active', 'cancelled', 'failed')),
  provider_reference text,
  checkout_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_checkout_sessions_business_idx
  on public.payment_checkout_sessions (business_id, created_at desc);
create unique index if not exists payment_checkout_sessions_provider_reference_idx
  on public.payment_checkout_sessions (provider, provider_reference)
  where provider_reference is not null;

alter table public.payment_checkout_sessions enable row level security;

create policy "Owners can read their checkout sessions"
  on public.payment_checkout_sessions for select to authenticated
  using (exists (
    select 1
    from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

create or replace function public.get_business_plan_entitlements(p_business_id uuid)
returns table (
  plan_id text,
  max_branches integer,
  campaigns_enabled boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(active_subscription.plan_id, 'starter'),
    case coalesce(active_subscription.plan_id, 'starter')
      when 'growth' then 3
      when 'pro' then 2147483647
      else 1
    end,
    coalesce(active_subscription.plan_id, 'starter') = 'pro'
  from public.businesses b
  left join lateral (
    select s.plan_id
    from public.subscriptions s
    where s.business_id = b.id
      and s.status in ('active', 'cancelled')
      and s.billing_period_end > now()
    order by s.billing_period_end desc
    limit 1
  ) active_subscription on true
  where b.id = p_business_id
    and (b.owner_id = auth.uid() or auth.role() = 'service_role');
$$;

create or replace function public.is_business_branch_within_plan(
  p_business_id uuid,
  p_branch_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from (
      select
        br.id,
        row_number() over (order by br.created_at, br.id) as branch_position
      from public.branches br
      where br.business_id = p_business_id
        and br.is_active
    ) ranked_branches
    where ranked_branches.id = p_branch_id
      and ranked_branches.branch_position <= coalesce((
        select case s.plan_id
          when 'growth' then 3
          when 'pro' then 2147483647
          else 1
        end
        from public.subscriptions s
        where s.business_id = p_business_id
          and s.status in ('active', 'cancelled')
          and s.billing_period_end > now()
        order by s.billing_period_end desc
        limit 1
      ), 1)
  );
$$;

create or replace function public.award_stamp(p_pass_code text, p_branch_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_pass public.customer_passes%rowtype;
  max_stamps integer;
begin
  select p.* into current_pass
  from public.customer_passes p
  join public.businesses b on b.id = p.business_id
  join public.branches br on br.business_id = b.id
  where p.code = p_pass_code
    and p.is_active
    and br.id = p_branch_id
    and br.is_active
    and b.owner_id = auth.uid()
  for update of p;

  if not found then
    raise exception 'Pase no encontrado o sucursal no autorizada';
  end if;

  perform public.require_active_subscription(current_pass.business_id);
  if not public.is_business_branch_within_plan(current_pass.business_id, p_branch_id) then
    raise exception 'El plan actual no permite operar desde esta sucursal';
  end if;

  select lp.max_stamps into max_stamps
  from public.loyalty_programs lp
  where lp.business_id = current_pass.business_id;

  if current_pass.stamps >= max_stamps then
    raise exception 'El pase ya completó su ciclo y debe canjearse';
  end if;

  update public.customer_passes
  set stamps = stamps + 1
  where id = current_pass.id
  returning stamps into current_pass.stamps;

  insert into public.stamp_events (pass_id, branch_id, actor_user_id, event_type, stamp_delta)
  values (current_pass.id, p_branch_id, auth.uid(), 'stamp', 1);

  return current_pass.stamps;
end;
$$;

create or replace function public.redeem_reward(p_pass_code text, p_branch_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_pass public.customer_passes%rowtype;
  max_stamps integer;
begin
  select p.* into current_pass
  from public.customer_passes p
  join public.businesses b on b.id = p.business_id
  join public.branches br on br.business_id = b.id
  where p.code = p_pass_code
    and p.is_active
    and br.id = p_branch_id
    and br.is_active
    and b.owner_id = auth.uid()
  for update of p;

  if not found then
    raise exception 'Pase no encontrado o sucursal no autorizada';
  end if;

  perform public.require_active_subscription(current_pass.business_id);
  if not public.is_business_branch_within_plan(current_pass.business_id, p_branch_id) then
    raise exception 'El plan actual no permite operar desde esta sucursal';
  end if;

  select lp.max_stamps into max_stamps
  from public.loyalty_programs lp
  where lp.business_id = current_pass.business_id;

  if current_pass.stamps < max_stamps then
    raise exception 'El pase aún no completó los sellos necesarios';
  end if;

  update public.customer_passes
  set stamps = 0, completed_cycles = completed_cycles + 1
  where id = current_pass.id;

  insert into public.stamp_events (pass_id, branch_id, actor_user_id, event_type, stamp_delta)
  values (current_pass.id, p_branch_id, auth.uid(), 'redeem', -max_stamps);

  return 0;
end;
$$;

create or replace function public.create_customer_pass(
  p_branch_id uuid,
  p_customer_name text default ''
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_business_id uuid;
  selected_customer_id uuid;
  new_pass_code text;
  customer_name text;
begin
  customer_name := left(trim(coalesce(p_customer_name, '')), 120);

  select b.id into selected_business_id
  from public.branches br
  join public.businesses b on b.id = br.business_id
  where br.id = p_branch_id
    and br.is_active
    and b.owner_id = auth.uid();

  if selected_business_id is null then
    raise exception 'Sucursal no encontrada o no autorizada';
  end if;

  perform public.require_active_subscription(selected_business_id);
  if not public.is_business_branch_within_plan(selected_business_id, p_branch_id) then
    raise exception 'El plan actual no permite operar desde esta sucursal';
  end if;

  insert into public.customers (business_id, display_name)
  values (selected_business_id, customer_name)
  returning id into selected_customer_id;

  insert into public.customer_passes (business_id, customer_id)
  values (selected_business_id, selected_customer_id)
  returning code into new_pass_code;

  return new_pass_code;
end;
$$;

revoke all on function public.is_business_branch_within_plan(uuid, uuid) from public;
revoke all on function public.award_stamp(text, uuid) from public;
revoke all on function public.redeem_reward(text, uuid) from public;
revoke all on function public.create_customer_pass(uuid, text) from public;
grant execute on function public.award_stamp(text, uuid) to authenticated;
grant execute on function public.redeem_reward(text, uuid) to authenticated;
grant execute on function public.create_customer_pass(uuid, text) to authenticated;

drop policy if exists "Owners can manage their branches" on public.branches;
create policy "Owners can read their branches"
  on public.branches for select to authenticated
  using (exists (
    select 1
    from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

drop policy if exists "Owners can update their businesses" on public.businesses;

create or replace function public.create_business_branch(
  p_business_id uuid,
  p_name text
)
returns table (id uuid, name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  branch_limit integer;
  active_branch_count integer;
begin
  if length(trim(coalesce(p_name, ''))) not between 2 and 120 then
    raise exception 'El nombre de la sucursal debe tener entre 2 y 120 caracteres';
  end if;

  perform 1
  from public.businesses b
  where b.id = p_business_id and b.owner_id = auth.uid()
  for update;
  if not found then
    raise exception 'Negocio no autorizado';
  end if;

  perform public.require_active_subscription(p_business_id);

  select e.max_branches into branch_limit
  from public.get_business_plan_entitlements(p_business_id) e;

  select count(*) into active_branch_count
  from public.branches b
  where b.business_id = p_business_id and b.is_active;

  if active_branch_count >= branch_limit then
    raise exception 'El plan actual alcanzó el límite de sucursales';
  end if;

  return query
  insert into public.branches (business_id, name)
  values (p_business_id, trim(p_name))
  returning branches.id, branches.name;
end;
$$;

create or replace function public.deactivate_business_branch(p_branch_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_business_id uuid;
  active_branch_count integer;
begin
  select b.business_id into selected_business_id
  from public.branches b
  join public.businesses business on business.id = b.business_id
  where b.id = p_branch_id
    and b.is_active
    and business.owner_id = auth.uid();

  if selected_business_id is null then
    raise exception 'Sucursal no encontrada o no autorizada';
  end if;

  perform 1
  from public.businesses b
  where b.id = selected_business_id
  for update;

  select count(*) into active_branch_count
  from public.branches b
  where b.business_id = selected_business_id and b.is_active;

  if active_branch_count <= 1 then
    raise exception 'El negocio debe conservar al menos una sucursal activa';
  end if;

  update public.branches
  set is_active = false
  where id = p_branch_id;
end;
$$;

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 100),
  message text not null check (length(trim(message)) between 2 and 500),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'active'
    check (status in ('active', 'paused', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index if not exists campaigns_public_active_idx
  on public.campaigns (business_id, status, starts_at, ends_at);

alter table public.campaigns enable row level security;

create policy "Owners can read their campaigns"
  on public.campaigns for select to authenticated
  using (exists (
    select 1
    from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

create or replace function public.create_business_campaign(
  p_business_id uuid,
  p_branch_id uuid,
  p_title text,
  p_message text,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_campaign_access boolean;
  campaign_id uuid;
begin
  if not exists (
    select 1 from public.businesses b
    where b.id = p_business_id and b.owner_id = auth.uid()
  ) then
    raise exception 'Negocio no autorizado';
  end if;

  perform public.require_active_subscription(p_business_id);

  select e.campaigns_enabled into has_campaign_access
  from public.get_business_plan_entitlements(p_business_id) e;
  if not coalesce(has_campaign_access, false) then
    raise exception 'Las campañas están incluidas en el plan Multi-sucursal';
  end if;

  if p_branch_id is not null and not exists (
    select 1
    from public.branches b
    where b.id = p_branch_id
      and b.business_id = p_business_id
      and b.is_active
  ) then
    raise exception 'Sucursal no válida para esta campaña';
  end if;

  if p_branch_id is not null
    and not public.is_business_branch_within_plan(p_business_id, p_branch_id) then
    raise exception 'El plan actual no permite asignar campañas a esta sucursal';
  end if;

  if length(trim(coalesce(p_title, ''))) not between 2 and 100
    or length(trim(coalesce(p_message, ''))) not between 2 and 500
    or p_starts_at is null
    or p_ends_at is not null and p_ends_at <= p_starts_at then
    raise exception 'Los datos de la campaña no son válidos';
  end if;

  insert into public.campaigns (
    business_id, branch_id, title, message, starts_at, ends_at
  )
  values (
    p_business_id, p_branch_id, trim(p_title), trim(p_message), p_starts_at, p_ends_at
  )
  returning campaigns.id into campaign_id;

  return campaign_id;
end;
$$;

create or replace function public.set_business_campaign_status(
  p_campaign_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  campaign_business_id uuid;
  campaign_branch_id uuid;
begin
  if p_status not in ('active', 'paused', 'ended') then
    raise exception 'Estado de campaña no válido';
  end if;

  select c.business_id, c.branch_id
  into campaign_business_id, campaign_branch_id
  from public.campaigns c
  join public.businesses b on b.id = c.business_id
  where c.id = p_campaign_id
    and b.owner_id = auth.uid();

  if not found then
    raise exception 'Campaña no encontrada o no autorizada';
  end if;

  if p_status = 'active' then
    if not exists (
      select 1
      from public.get_business_plan_entitlements(campaign_business_id) e
      where e.campaigns_enabled
    ) then
      raise exception 'Las campañas requieren el plan Multi-sucursal';
    end if;

    if campaign_branch_id is not null
      and not public.is_business_branch_within_plan(campaign_business_id, campaign_branch_id) then
      raise exception 'El plan actual no permite publicar campañas para esta sucursal';
    end if;
  end if;

  update public.campaigns c
  set status = p_status, updated_at = now()
  where c.id = p_campaign_id;
end;
$$;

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
    and public.is_business_subscription_active(p_business_id)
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

create or replace function public.get_business_branch_activity(p_business_id uuid)
returns table (
  branch_id uuid,
  branch_name text,
  stamps_this_month bigint,
  rewards_this_month bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    br.id,
    br.name,
    count(e.id) filter (where e.event_type = 'stamp'),
    count(e.id) filter (where e.event_type = 'redeem')
  from public.branches br
  join public.businesses b on b.id = br.business_id
  left join public.stamp_events e
    on e.branch_id = br.id
    and e.created_at >= date_trunc('month', now())
  where b.id = p_business_id
    and b.owner_id = auth.uid()
    and br.is_active
    and public.is_business_branch_within_plan(p_business_id, br.id)
  group by br.id, br.name, br.created_at
  order by br.created_at;
$$;

revoke all on function public.get_business_plan_entitlements(uuid) from public;
revoke all on function public.create_business_branch(uuid, text) from public;
revoke all on function public.deactivate_business_branch(uuid) from public;
revoke all on function public.create_business_campaign(uuid, uuid, text, text, timestamptz, timestamptz) from public;
revoke all on function public.set_business_campaign_status(uuid, text) from public;
revoke all on function public.get_public_business_campaigns(uuid) from public;
revoke all on function public.get_business_branch_activity(uuid) from public;

grant execute on function public.get_business_plan_entitlements(uuid) to authenticated;
grant execute on function public.get_business_plan_entitlements(uuid) to service_role;
grant execute on function public.create_business_branch(uuid, text) to authenticated;
grant execute on function public.deactivate_business_branch(uuid) to authenticated;
grant execute on function public.create_business_campaign(uuid, uuid, text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.set_business_campaign_status(uuid, text) to authenticated;
grant execute on function public.get_public_business_campaigns(uuid) to anon, authenticated;
grant execute on function public.get_business_branch_activity(uuid) to authenticated;

delete from public.subscriptions older
using public.subscriptions newer
where older.provider_reference is not null
  and older.provider = newer.provider
  and older.provider_reference = newer.provider_reference
  and (older.created_at, older.id) < (newer.created_at, newer.id);

create unique index if not exists subscriptions_provider_reference_unique_idx
  on public.subscriptions (provider, provider_reference)
  where provider_reference is not null;

create or replace function public.activate_business_subscription(
  p_business_id uuid,
  p_provider text,
  p_plan_id text,
  p_billing_cycle text,
  p_provider_reference text,
  p_period_start timestamptz,
  p_period_end timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_existing_subscription boolean;
  has_active_subscription boolean;
  notification_type text;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Solo el backend puede activar una suscripción';
  end if;
  if p_provider not in ('mercadopago', 'paypal') then
    raise exception 'Proveedor de pago no válido';
  end if;
  if p_plan_id not in ('starter', 'growth', 'pro') then
    raise exception 'Plan no válido';
  end if;
  if p_billing_cycle not in ('monthly', 'annual') then
    raise exception 'Ciclo de facturación no válido';
  end if;
  if p_period_start is null or p_period_end is null or p_period_end <= p_period_start then
    raise exception 'El periodo de facturación no es válido';
  end if;
  if nullif(trim(p_provider_reference), '') is null then
    raise exception 'La referencia de pago no es válida';
  end if;

  select exists (
    select 1 from public.subscriptions s
    where s.business_id = p_business_id
  ) into has_existing_subscription;

  select exists (
    select 1 from public.subscriptions s
    where s.business_id = p_business_id
      and s.status = 'active'
      and s.billing_period_end > now()
  ) into has_active_subscription;

  insert into public.subscriptions (
    business_id, provider, plan_id, billing_cycle, status,
    provider_reference, billing_period_start, billing_period_end
  )
  values (
    p_business_id, p_provider, p_plan_id, p_billing_cycle, 'active',
    trim(p_provider_reference), p_period_start, p_period_end
  )
  on conflict (provider, provider_reference)
  where provider_reference is not null
  do update set
    business_id = excluded.business_id,
    plan_id = excluded.plan_id,
    billing_cycle = excluded.billing_cycle,
    status = 'active',
    billing_period_start = excluded.billing_period_start,
    billing_period_end = excluded.billing_period_end;

  update public.businesses
  set subscription_enforced = true
  where id = p_business_id;

  delete from public.subscription_notifications
  where business_id = p_business_id
    and notification_type in ('payment_due_7d', 'payment_expired');

  if not has_existing_subscription then
    notification_type := 'subscription_activated';
  elsif not has_active_subscription then
    notification_type := 'payment_reactivated';
  else
    notification_type := null;
  end if;

  if notification_type is not null then
    insert into public.subscription_notifications (
      business_id, notification_type, recipient_email, status
    )
    values (p_business_id, notification_type, '', 'pending')
    on conflict (business_id, notification_type) do update set
      status = 'pending',
      error_message = null,
      sent_at = null;
  end if;
end;
$$;

revoke all on function public.activate_business_subscription(uuid, text, text, text, text, timestamptz, timestamptz) from public;
grant execute on function public.activate_business_subscription(uuid, text, text, text, text, timestamptz, timestamptz) to service_role;
grant execute on function public.suspend_business_subscription(uuid) to service_role;
grant execute on function public.queue_subscription_notifications() to service_role;
grant execute on function public.get_pending_subscription_notifications() to service_role;

create or replace function public.is_business_subscription_active(p_business_id uuid)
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

create or replace function public.cancel_business_subscription(
  p_business_id uuid,
  p_provider text,
  p_provider_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Solo el backend puede cancelar una suscripción';
  end if;

  update public.subscriptions
  set status = 'cancelled'
  where business_id = p_business_id
    and provider = p_provider
    and provider_reference = p_provider_reference
    and status = 'active';

  if not found and not exists (
    select 1
    from public.subscriptions
    where business_id = p_business_id
      and provider = p_provider
      and provider_reference = p_provider_reference
      and status in ('past_due', 'cancelled')
  ) then
    raise exception 'No se encontró una suscripción activa del proveedor';
  end if;

  update public.businesses
  set subscription_enforced = true
  where id = p_business_id;
end;
$$;

create or replace function public.queue_subscription_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  queued integer := 0;
  record_row record;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Solo el backend puede procesar avisos';
  end if;

  update public.subscriptions s
  set status = 'past_due'
  from public.businesses b
  where b.id = s.business_id
    and b.subscription_enforced
    and s.status = 'active'
    and s.billing_period_end <= now();

  for record_row in
    select b.id as business_id
    from public.businesses b
    join public.subscriptions s on s.business_id = b.id
    where b.subscription_enforced
      and s.status = 'active'
      and s.billing_period_end between now() + interval '6 days' and now() + interval '8 days'
      and s.reminder_7d_sent_at is null
  loop
    insert into public.subscription_notifications (
      business_id, notification_type, recipient_email, status
    )
    values (record_row.business_id, 'payment_due_7d', '', 'pending')
    on conflict (business_id, notification_type) do nothing;

    if found then
      update public.subscriptions
      set reminder_7d_sent_at = now()
      where business_id = record_row.business_id and status = 'active';
      queued := queued + 1;
    end if;
  end loop;

  for record_row in
    select distinct b.id as business_id
    from public.businesses b
    join public.subscriptions s on s.business_id = b.id
    where b.subscription_enforced
      and s.status = 'past_due'
  loop
    insert into public.subscription_notifications (
      business_id, notification_type, recipient_email, status
    )
    values (record_row.business_id, 'payment_expired', '', 'pending')
    on conflict (business_id, notification_type) do update set
      status = 'pending',
      error_message = null,
      sent_at = null
    where public.subscription_notifications.status = 'failed';

    if found then queued := queued + 1; end if;
  end loop;

  return queued;
end;
$$;

revoke all on function public.is_business_subscription_active(uuid) from public;
revoke all on function public.cancel_business_subscription(uuid, text, text) from public;
revoke all on function public.queue_subscription_notifications() from public;
grant execute on function public.is_business_subscription_active(uuid) to authenticated, anon;
grant execute on function public.cancel_business_subscription(uuid, text, text) to service_role;
grant execute on function public.queue_subscription_notifications() to service_role;
