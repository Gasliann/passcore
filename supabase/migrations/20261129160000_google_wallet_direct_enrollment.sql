create table public.google_wallet_enrollment_rate_limits (
  business_id uuid not null references public.businesses (id) on delete cascade,
  client_key_hash text not null check (client_key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (business_id, client_key_hash, window_started_at)
);

create index google_wallet_enrollment_rate_limits_window_idx
  on public.google_wallet_enrollment_rate_limits (window_started_at);

alter table public.google_wallet_enrollment_rate_limits enable row level security;

revoke all on public.google_wallet_enrollment_rate_limits from public, anon, authenticated;

create or replace function public.create_anonymous_customer_pass_for_business(
  p_business_id uuid,
  p_client_key_hash text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_customer_id uuid;
  new_pass_code text;
  scan_count integer;
  current_window timestamptz := date_trunc('hour', now());
begin
  if p_business_id is null or p_client_key_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Wallet enrollment request';
  end if;

  if not exists (
    select 1
    from public.businesses b
    join public.branches br on br.business_id = b.id and br.is_active
    join public.loyalty_programs lp on lp.business_id = b.id
    where b.id = p_business_id
  ) then
    raise exception 'No active loyalty program found';
  end if;

  perform public.require_active_subscription(p_business_id);

  delete from public.google_wallet_enrollment_rate_limits
  where window_started_at < current_window - interval '24 hours';

  insert into public.google_wallet_enrollment_rate_limits as limits (
    business_id, client_key_hash, window_started_at, request_count
  )
  values (p_business_id, p_client_key_hash, current_window, 1)
  on conflict (business_id, client_key_hash, window_started_at)
  do update
    set request_count = limits.request_count + 1
  returning request_count into scan_count;

  if scan_count > 30 then
    return null;
  end if;

  insert into public.customers (business_id, display_name)
  values (p_business_id, 'Pase anónimo')
  returning id into selected_customer_id;

  insert into public.customer_passes (business_id, customer_id)
  values (p_business_id, selected_customer_id)
  returning code into new_pass_code;

  return new_pass_code;
end;
$$;

revoke all on function public.create_anonymous_customer_pass_for_business(uuid, text)
  from public, anon, authenticated;
grant execute on function public.create_anonymous_customer_pass_for_business(uuid, text)
  to service_role;
