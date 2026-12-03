create table if not exists public.subscription_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('mercadopago', 'paypal')),
  transaction_reference text not null,
  business_id uuid not null references public.businesses (id) on delete cascade,
  provider_reference text not null,
  received_at timestamptz not null default now(),
  unique (provider, transaction_reference)
);

alter table public.subscription_payment_events enable row level security;
revoke all on table public.subscription_payment_events from public, anon, authenticated;

create table if not exists public.subscription_cancellation_events (
  provider text not null check (provider in ('mercadopago', 'paypal')),
  provider_reference text not null,
  business_id uuid not null references public.businesses (id) on delete cascade,
  received_at timestamptz not null default now(),
  primary key (provider, provider_reference)
);

alter table public.subscription_cancellation_events enable row level security;
revoke all on table public.subscription_cancellation_events from public, anon, authenticated;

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
    true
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
    and (c.branch_id is null or public.is_business_branch_within_plan(p_business_id, c.branch_id))
  order by c.starts_at desc
  limit 10;
$$;

drop function if exists public.activate_business_subscription(
  uuid, text, text, text, text, timestamptz, timestamptz
);

create function public.activate_business_subscription(
  p_business_id uuid,
  p_provider text,
  p_plan_id text,
  p_billing_cycle text,
  p_provider_reference text,
  p_transaction_reference text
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
  current_subscription public.subscriptions%rowtype;
  existing_payment public.subscription_payment_events%rowtype;
  existing_cancellation public.subscription_cancellation_events%rowtype;
  cancellation_recorded boolean;
  period_start timestamptz;
  period_end timestamptz;
begin
  if auth.role() is distinct from 'service_role' then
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
  if nullif(trim(p_provider_reference), '') is null
    or nullif(trim(p_transaction_reference), '') is null then
    raise exception 'La referencia de pago no es válida';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_provider || ':' || trim(p_provider_reference))
  );

  perform 1
  from public.businesses b
  where b.id = p_business_id
  for update;
  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  perform 1
  from public.subscriptions s
  where s.provider = p_provider
    and s.provider_reference = trim(p_provider_reference)
    and s.business_id <> p_business_id
  for update;
  if found then
    raise exception 'La suscripción ya está vinculada a otro negocio';
  end if;

  insert into public.subscription_payment_events (
    provider, transaction_reference, business_id, provider_reference
  )
  values (
    p_provider, trim(p_transaction_reference), p_business_id, trim(p_provider_reference)
  )
  on conflict (provider, transaction_reference) do nothing;

  if not found then
    select * into existing_payment
    from public.subscription_payment_events e
    where e.provider = p_provider
      and e.transaction_reference = trim(p_transaction_reference);

    if existing_payment.business_id <> p_business_id
      or existing_payment.provider_reference <> trim(p_provider_reference) then
      raise exception 'La transacción ya está vinculada a otra suscripción';
    end if;
    return;
  end if;

  select * into existing_cancellation
  from public.subscription_cancellation_events e
  where e.provider = p_provider
    and e.provider_reference = trim(p_provider_reference)
  for update;
  cancellation_recorded := found;
  if cancellation_recorded and existing_cancellation.business_id <> p_business_id then
    raise exception 'La cancelación ya está vinculada a otro negocio';
  end if;

  select * into current_subscription
  from public.subscriptions s
  where s.business_id = p_business_id
    and s.provider = p_provider
    and s.provider_reference = trim(p_provider_reference)
  for update;

  has_existing_subscription := found;
  has_active_subscription := has_existing_subscription
    and current_subscription.status = 'active'
    and current_subscription.billing_period_end > now();
  period_start := case
    when has_existing_subscription and current_subscription.billing_period_end > now()
      then current_subscription.billing_period_end
    else now()
  end;
  period_end := period_start + case
    when p_billing_cycle = 'annual' then interval '12 months'
    else interval '1 month'
  end;

  insert into public.subscriptions (
    business_id, provider, plan_id, billing_cycle, status,
    provider_reference, billing_period_start, billing_period_end
  )
  values (
    p_business_id, p_provider, p_plan_id, p_billing_cycle,
    case when cancellation_recorded then 'cancelled' else 'active' end,
    trim(p_provider_reference), period_start, period_end
  )
  on conflict (provider, provider_reference)
  where provider_reference is not null
  do update set
    plan_id = excluded.plan_id,
    billing_cycle = excluded.billing_cycle,
    status = case when subscriptions.status = 'cancelled' or cancellation_recorded
      then 'cancelled' else 'active' end,
    billing_period_start = excluded.billing_period_start,
    billing_period_end = excluded.billing_period_end;

  update public.businesses
  set subscription_enforced = true
  where id = p_business_id;

  delete from public.subscription_notifications
  where business_id = p_business_id
    and notification_type in ('payment_due_7d', 'payment_expired');

  if cancellation_recorded
    or (has_existing_subscription and current_subscription.status = 'cancelled') then
    notification_type := null;
  elsif not has_existing_subscription then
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
declare
  existing_cancellation public.subscription_cancellation_events%rowtype;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Solo el backend puede cancelar una suscripción';
  end if;
  if p_provider not in ('mercadopago', 'paypal')
    or nullif(trim(p_provider_reference), '') is null then
    raise exception 'La referencia de pago no es válida';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_provider || ':' || trim(p_provider_reference))
  );

  perform 1
  from public.businesses b
  where b.id = p_business_id
  for update;
  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  perform 1
  from public.subscriptions s
  where s.provider = p_provider
    and s.provider_reference = trim(p_provider_reference)
    and s.business_id <> p_business_id
  for update;
  if found then
    raise exception 'La suscripción ya está vinculada a otro negocio';
  end if;

  insert into public.subscription_cancellation_events (
    provider, provider_reference, business_id
  )
  values (p_provider, trim(p_provider_reference), p_business_id)
  on conflict (provider, provider_reference) do nothing;

  if not found then
    select * into existing_cancellation
    from public.subscription_cancellation_events e
    where e.provider = p_provider
      and e.provider_reference = trim(p_provider_reference);
    if existing_cancellation.business_id <> p_business_id then
      raise exception 'La cancelación ya está vinculada a otro negocio';
    end if;
  end if;

  update public.subscriptions
  set status = 'cancelled'
  where business_id = p_business_id
    and provider = p_provider
    and provider_reference = trim(p_provider_reference)
    and status in ('active', 'past_due');

  if found then
    update public.businesses
    set subscription_enforced = true
    where id = p_business_id;
  end if;
end;
$$;

revoke all on function public.get_business_plan_entitlements(uuid) from public;
grant execute on function public.get_business_plan_entitlements(uuid) to authenticated, service_role;

revoke all on function public.get_public_business_campaigns(uuid) from public;
grant execute on function public.get_public_business_campaigns(uuid) to anon, authenticated;

revoke all on function public.activate_business_subscription(uuid, text, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.activate_business_subscription(uuid, text, text, text, text, text)
  to service_role;

revoke all on function public.cancel_business_subscription(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.cancel_business_subscription(uuid, text, text)
  to service_role;
