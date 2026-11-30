alter table public.subscription_notifications
  drop constraint if exists subscription_notifications_notification_type_check;

alter table public.subscription_notifications
  add constraint subscription_notifications_notification_type_check
  check (
    notification_type in (
      'payment_due_7d',
      'payment_expired',
      'payment_reactivated',
      'subscription_activated'
    )
  );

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
  first_activation boolean;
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

  select not exists (
    select 1 from public.subscriptions s
    where s.business_id = p_business_id
  ) into first_activation;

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

  if first_activation then
    insert into public.subscription_notifications (
      business_id, notification_type, recipient_email, status
    )
    values (p_business_id, 'subscription_activated', '', 'pending')
    on conflict (business_id, notification_type) do update set
      status = 'pending',
      error_message = null,
      sent_at = null;
  else
    insert into public.subscription_notifications (
      business_id, notification_type, recipient_email, status
    )
    values (p_business_id, 'payment_reactivated', '', 'pending')
    on conflict (business_id, notification_type) do update set
      status = 'pending',
      error_message = null,
      sent_at = null;
  end if;
end;
$$;

revoke all on function public.activate_business_subscription(
  uuid, text, text, text, text, timestamptz, timestamptz
) from public;
