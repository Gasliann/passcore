create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text not null,
  terms_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  name text not null,
  category text not null default '',
  city_state text not null default '',
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.loyalty_programs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses (id) on delete cascade,
  max_stamps integer not null default 10 check (max_stamps between 4 and 20),
  reward_title text not null default '1 producto gratis',
  midpoint_reward_enabled boolean not null default false,
  midpoint_reward_title text,
  design jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  check (
    not midpoint_reward_enabled
    or nullif(trim(midpoint_reward_title), '') is not null
  )
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  unique (id, business_id)
);

create table public.customer_passes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null,
  code text not null unique default upper(
    'PC-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 24)
  ),
  stamps integer not null default 0 check (stamps >= 0),
  completed_cycles integer not null default 0 check (completed_cycles >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (customer_id, business_id)
    references public.customers (id, business_id) on delete cascade
);

create table public.stamp_events (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null references public.customer_passes (id) on delete cascade,
  branch_id uuid not null references public.branches (id),
  actor_user_id uuid not null references public.profiles (id),
  event_type text not null check (event_type in ('stamp', 'redeem')),
  stamp_delta integer not null,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  provider text not null check (provider in ('mercadopago', 'paypal')),
  plan_id text not null check (plan_id in ('starter', 'growth', 'pro')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'past_due', 'cancelled')),
  provider_reference text,
  created_at timestamptz not null default now()
);

create index customer_passes_business_idx on public.customer_passes (business_id);
create index stamp_events_pass_created_idx on public.stamp_events (pass_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.branches enable row level security;
alter table public.loyalty_programs enable row level security;
alter table public.customers enable row level security;
alter table public.customer_passes enable row level security;
alter table public.stamp_events enable row level security;
alter table public.subscriptions enable row level security;

create policy "Owners can read their profile"
  on public.profiles for select to authenticated using (id = auth.uid());

create policy "Owners can read their businesses"
  on public.businesses for select to authenticated using (owner_id = auth.uid());
create policy "Owners can update their businesses"
  on public.businesses for update to authenticated using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "Owners can manage their branches"
  on public.branches for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

create policy "Owners can manage their loyalty program"
  on public.loyalty_programs for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

create policy "Owners can read their customers"
  on public.customers for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));
create policy "Owners can read their customer passes"
  on public.customer_passes for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));
create policy "Owners can read their stamp events"
  on public.stamp_events for select to authenticated
  using (exists (
    select 1
    from public.customer_passes p
    join public.businesses b on b.id = p.business_id
    where p.id = pass_id and b.owner_id = auth.uid()
  ));
create policy "Owners can read their subscriptions"
  on public.subscriptions for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_business_id uuid;
begin
  if coalesce(new.raw_user_meta_data ->> 'accepted_terms', 'false') <> 'true' then
    raise exception 'Se requiere aceptar los términos y la política de privacidad';
  end if;

  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  );

  insert into public.businesses (owner_id, name, category, city_state)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'business_name', 'Mi Negocio'),
    coalesce(new.raw_user_meta_data ->> 'business_category', ''),
    coalesce(new.raw_user_meta_data ->> 'city_state', '')
  )
  returning id into new_business_id;

  insert into public.branches (business_id, name)
  values (
    new_business_id,
    coalesce(new.raw_user_meta_data ->> 'branch_name', 'Sucursal principal')
  );

  insert into public.loyalty_programs (
    business_id, max_stamps, reward_title, midpoint_reward_enabled, midpoint_reward_title
  )
  values (
    new_business_id,
    coalesce((new.raw_user_meta_data ->> 'max_stamps')::integer, 10),
    coalesce(new.raw_user_meta_data ->> 'reward_title', '1 producto gratis'),
    coalesce((new.raw_user_meta_data ->> 'midpoint_reward_enabled')::boolean, false),
    nullif(new.raw_user_meta_data ->> 'midpoint_reward_title', '')
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create function public.award_stamp(p_pass_code text, p_branch_id uuid)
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

create function public.redeem_reward(p_pass_code text, p_branch_id uuid)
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

revoke all on function public.award_stamp(text, uuid) from public;
revoke all on function public.redeem_reward(text, uuid) from public;
grant execute on function public.award_stamp(text, uuid) to authenticated;
grant execute on function public.redeem_reward(text, uuid) to authenticated;

create function public.create_customer_pass(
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
begin
  select b.id into selected_business_id
  from public.branches br
  join public.businesses b on b.id = br.business_id
  where br.id = p_branch_id
    and br.is_active
    and b.owner_id = auth.uid();

  if selected_business_id is null then
    raise exception 'Sucursal no encontrada o no autorizada';
  end if;

  insert into public.customers (business_id, display_name)
  values (selected_business_id, coalesce(nullif(trim(p_customer_name), ''), ''))
  returning id into selected_customer_id;

  insert into public.customer_passes (business_id, customer_id)
  values (selected_business_id, selected_customer_id)
  returning code into new_pass_code;

  return new_pass_code;
end;
$$;

create function public.get_public_customer_pass(p_pass_code text)
returns table (
  code text,
  business_name text,
  branch_name text,
  max_stamps integer,
  reward_title text,
  midpoint_reward_enabled boolean,
  midpoint_reward_title text,
  design jsonb,
  stamps integer,
  completed_cycles integer
)
language sql
security definer
set search_path = ''
as $$
  select
    p.code,
    b.name,
    br.name,
    lp.max_stamps,
    lp.reward_title,
    lp.midpoint_reward_enabled,
    lp.midpoint_reward_title,
    lp.design,
    p.stamps,
    p.completed_cycles
  from public.customer_passes p
  join public.businesses b on b.id = p.business_id
  join public.branches br on br.business_id = b.id and br.is_active
  join public.loyalty_programs lp on lp.business_id = b.id
  where p.code = p_pass_code
    and p.is_active
  order by br.created_at
  limit 1;
$$;

create function public.save_business_configuration(
  p_business_id uuid,
  p_business_name text,
  p_branch_id uuid,
  p_branch_name text,
  p_max_stamps integer,
  p_reward_title text,
  p_midpoint_reward_enabled boolean,
  p_midpoint_reward_title text,
  p_design jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_midpoint_reward_enabled
    and nullif(trim(p_midpoint_reward_title), '') is null then
    raise exception 'Indica la recompensa intermedia o desactívala';
  end if;

  if not exists (
    select 1 from public.businesses b
    where b.id = p_business_id and b.owner_id = auth.uid()
  ) or not exists (
    select 1 from public.branches br
    where br.id = p_branch_id and br.business_id = p_business_id
  ) then
    raise exception 'Negocio o sucursal no autorizados';
  end if;

  update public.businesses
  set name = nullif(trim(p_business_name), '')
  where id = p_business_id;

  update public.branches
  set name = nullif(trim(p_branch_name), '')
  where id = p_branch_id;

  insert into public.loyalty_programs (
    business_id, max_stamps, reward_title, midpoint_reward_enabled,
    midpoint_reward_title, design, updated_at
  )
  values (
    p_business_id,
    p_max_stamps,
    nullif(trim(p_reward_title), ''),
    p_midpoint_reward_enabled,
    nullif(trim(p_midpoint_reward_title), ''),
    coalesce(p_design, '{}'::jsonb),
    now()
  )
  on conflict (business_id) do update set
    max_stamps = excluded.max_stamps,
    reward_title = excluded.reward_title,
    midpoint_reward_enabled = excluded.midpoint_reward_enabled,
    midpoint_reward_title = excluded.midpoint_reward_title,
    design = excluded.design,
    updated_at = now();
end;
$$;

revoke all on function public.create_customer_pass(uuid, text) from public;
revoke all on function public.get_public_customer_pass(text) from public;
revoke all on function public.save_business_configuration(uuid, text, uuid, text, integer, text, boolean, text, jsonb) from public;
grant execute on function public.create_customer_pass(uuid, text) to authenticated;
grant execute on function public.get_public_customer_pass(text) to anon, authenticated;
grant execute on function public.save_business_configuration(uuid, text, uuid, text, integer, text, boolean, text, jsonb) to authenticated;
