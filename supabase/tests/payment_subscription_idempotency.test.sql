begin;

select plan(9);

set local request.jwt.claim.role = 'service_role';

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
)
values
  (
    '00000000-0000-4000-8000-000000000101',
    'authenticated',
    'authenticated',
    'payment-owner-one@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Payment test one","phone":"+5215550000001","business_name":"Payment test one","branch_name":"Branch one"}'
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'authenticated',
    'authenticated',
    'payment-owner-two@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Payment test two","phone":"+5215550000002","business_name":"Payment test two","branch_name":"Branch two"}'
  );

create temporary table payment_test_businesses as
select owner_id, id as business_id
from public.businesses
where owner_id in (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000102'
);

do $$
begin
  perform public.activate_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'starter',
    'monthly',
    'mp-subscription-1',
    'mp-payment-1'
  );
end;
$$;

create temporary table payment_period_snapshot as
select billing_period_end
from public.subscriptions
where provider = 'mercadopago'
  and provider_reference = 'mp-subscription-1'
  and business_id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101');

do $$
begin
  perform public.activate_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'starter',
    'monthly',
    'mp-subscription-1',
    'mp-payment-1'
  );
end;
$$;

select is(
  (
    select billing_period_end
    from public.subscriptions
    where provider = 'mercadopago'
      and provider_reference = 'mp-subscription-1'
      and business_id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101')
  ),
  (select billing_period_end from payment_period_snapshot),
  'the same payment cannot extend the billing period twice'
);

do $$
begin
  perform public.activate_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'starter',
    'monthly',
    'mp-subscription-1',
    'mp-payment-2'
  );
end;
$$;

select ok(
  (
    select billing_period_end > payment_period_snapshot.billing_period_end
    from public.subscriptions, payment_period_snapshot
    where provider = 'mercadopago'
      and provider_reference = 'mp-subscription-1'
      and business_id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101')
  ),
  'a distinct successful payment extends the billing period'
);

select throws_ok(
  $$select public.activate_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'starter',
    'monthly',
    'different-subscription',
    'mp-payment-1'
  )$$,
  'P0001',
  'La transacción ya está vinculada a otra suscripción',
  'a payment reference cannot be reused for another subscription'
);

select lives_ok(
  $$select public.cancel_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000102'),
    'mercadopago',
    'mp-subscription-not-created'
  )$$,
  'cancellation before first payment is idempotent'
);

select is(
  (
    select subscription_enforced
    from public.businesses
    where id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000102')
  ),
  false,
  'cancelling an unactivated checkout does not suspend the business'
);

do $$
begin
  perform public.activate_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000102'),
    'mercadopago',
    'starter',
    'monthly',
    'mp-subscription-not-created',
    'mp-payment-after-pre-cancel'
  );
end;
$$;

select is(
  (
    select status
    from public.subscriptions
    where provider = 'mercadopago'
      and provider_reference = 'mp-subscription-not-created'
      and business_id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000102')
  ),
  'cancelled',
  'a cancellation received before the first payment prevents late activation'
);

do $$
begin
  perform public.cancel_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'mp-subscription-1'
  );
end;
$$;

select is(
  (
    select status
    from public.subscriptions
    where provider = 'mercadopago'
      and provider_reference = 'mp-subscription-1'
      and business_id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101')
  ),
  'cancelled',
  'the provider cancellation is persisted'
);

select lives_ok(
  $$select public.cancel_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'mp-subscription-1'
  )$$,
  'repeated cancellation notifications are idempotent'
);

do $$
begin
  perform public.activate_business_subscription(
    (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101'),
    'mercadopago',
    'starter',
    'monthly',
    'mp-subscription-1',
    'mp-payment-after-cancel'
  );
end;
$$;

select is(
  (
    select status
    from public.subscriptions
    where provider = 'mercadopago'
      and provider_reference = 'mp-subscription-1'
      and business_id = (select business_id from payment_test_businesses where owner_id = '00000000-0000-4000-8000-000000000101')
  ),
  'cancelled',
  'a delayed payment event cannot undo a recorded cancellation'
);

select * from finish();
rollback;
