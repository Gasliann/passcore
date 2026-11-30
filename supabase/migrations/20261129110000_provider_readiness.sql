create table if not exists public.wallet_passes (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null unique references public.customer_passes (id) on delete cascade,
  provider text not null check (provider in ('google', 'apple')),
  external_object_id text,
  external_class_id text,
  status text not null default 'pending'
    check (status in ('pending', 'issued', 'updated', 'suspended', 'revoked', 'error')),
  last_error text,
  issued_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('mercadopago', 'paypal')),
  provider_event_id text not null,
  event_type text not null,
  payload_hash text not null,
  processed boolean not null default false,
  processing_error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, provider_event_id)
);

create index if not exists wallet_passes_pass_provider_idx
  on public.wallet_passes (pass_id, provider);
create index if not exists payment_events_pending_idx
  on public.payment_events (provider, received_at)
  where not processed;

alter table public.wallet_passes enable row level security;
alter table public.payment_events enable row level security;

create policy "Owners can read their wallet pass state"
  on public.wallet_passes for select to authenticated
  using (exists (
    select 1
    from public.customer_passes p
    join public.businesses b on b.id = p.business_id
    where p.id = pass_id and b.owner_id = auth.uid()
  ));

create policy "Owners can read their subscription events"
  on public.payment_events for select to authenticated
  using (false);

create or replace function public.load_pass_wallet_status(p_pass_code text)
returns table (
  provider text,
  status text,
  external_object_id text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.provider, w.status, w.external_object_id, w.updated_at
  from public.wallet_passes w
  join public.customer_passes p on p.id = w.pass_id
  where p.code = p_pass_code
  order by w.updated_at desc;
$$;

revoke all on function public.load_pass_wallet_status(text) from public;
grant execute on function public.load_pass_wallet_status(text) to anon, authenticated;
