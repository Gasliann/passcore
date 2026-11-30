alter table public.subscriptions
  add column if not exists billing_period_end timestamptz,
  add column if not exists billing_period_start timestamptz;

alter table public.businesses
  add column if not exists subscription_enforced boolean not null default false;

alter table public.subscriptions
  add column if not exists grace_period_days integer not null default 0;

alter table public.subscriptions
  add column if not exists reminder_7d_sent_at timestamptz,
  add column if not exists expired_notice_sent_at timestamptz;

create table if not exists public.subscription_notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  notification_type text not null check (
    notification_type in ('payment_due_7d', 'payment_expired', 'payment_reactivated')
  ),
  recipient_email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed')),
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, notification_type)
);

alter table public.subscription_notifications enable row level security;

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
        and s.status = 'active'
        and s.billing_period_end is not null
        and s.billing_period_end > now()
      order by s.billing_period_end desc
      limit 1
    )
  from public.businesses b
  where b.id = p_business_id
  limit 1;
$$;

create or replace function public.require_active_subscription(p_business_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_business_subscription_active(p_business_id) then
    raise exception 'Suscripción vencida. Realiza el pago para volver a usar los pases.';
  end if;
end;
$$;

revoke all on function public.is_business_subscription_active(uuid) from public;
revoke all on function public.require_active_subscription(uuid) from public;
grant execute on function public.is_business_subscription_active(uuid) to authenticated, anon;
grant execute on function public.require_active_subscription(uuid) to authenticated;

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

  insert into public.customers (business_id, display_name)
  values (selected_business_id, customer_name)
  returning id into selected_customer_id;

  insert into public.customer_passes (business_id, customer_id)
  values (selected_business_id, selected_customer_id)
  returning code into new_pass_code;

  return new_pass_code;
end;
$$;

revoke all on function public.create_customer_pass(uuid, text) from public;
grant execute on function public.create_customer_pass(uuid, text) to authenticated;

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
  if p_period_end is null or p_period_end <= p_period_start then
    raise exception 'El periodo de facturación no es válido';
  end if;

  insert into public.subscriptions (
    business_id, provider, plan_id, billing_cycle, status,
    provider_reference, billing_period_start, billing_period_end
  )
  values (
    p_business_id, p_provider, p_plan_id, p_billing_cycle, 'active',
    p_provider_reference, p_period_start, p_period_end
  );

  update public.businesses
  set subscription_enforced = true
  where id = p_business_id;

  delete from public.subscription_notifications
  where business_id = p_business_id
    and notification_type in ('payment_due_7d', 'payment_expired');

  insert into public.subscription_notifications (
    business_id, notification_type, recipient_email, status
  )
  values (p_business_id, 'payment_reactivated', '', 'pending')
  on conflict (business_id, notification_type) do update set
    status = 'pending',
    error_message = null,
    sent_at = null;
end;
$$;

create or replace function public.suspend_business_subscription(p_business_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Solo el backend puede suspender una suscripción';
  end if;

  update public.subscriptions
  set status = 'past_due'
  where business_id = p_business_id
    and status = 'active';

  update public.businesses
  set subscription_enforced = true
  where id = p_business_id;

  update public.subscription_notifications
  set status = 'pending', error_message = null, sent_at = null
  where business_id = p_business_id
    and notification_type = 'payment_expired';
end;
$$;

revoke all on function public.activate_business_subscription(uuid, text, text, text, text, timestamptz, timestamptz) from public;
revoke all on function public.suspend_business_subscription(uuid) from public;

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

  for record_row in
    select b.id as business_id, s.billing_period_end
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
      where business_id = record_row.business_id
        and status = 'active';
      queued := queued + 1;
    end if;
  end loop;

  for record_row in
    select b.id as business_id
    from public.businesses b
    join public.subscriptions s on s.business_id = b.id
    where b.subscription_enforced
      and s.status in ('past_due', 'cancelled')
  loop
    insert into public.subscription_notifications (
      business_id, notification_type, recipient_email, status
    )
    values (record_row.business_id, 'payment_expired', '', 'pending')
    on conflict (business_id, notification_type) do nothing;

    if found then queued := queued + 1; end if;
  end loop;

  return queued;
end;
$$;

create or replace function public.get_pending_subscription_notifications()
returns table (
  notification_id uuid,
  business_id uuid,
  owner_id uuid,
  notification_type text
)
language sql
security definer
set search_path = ''
as $$
  select n.id, n.business_id, b.owner_id, n.notification_type
  from public.subscription_notifications n
  join public.businesses b on b.id = n.business_id
  where n.status = 'pending'
  order by n.created_at
  limit 100;
$$;

revoke all on function public.queue_subscription_notifications() from public;
revoke all on function public.get_pending_subscription_notifications() from public;
