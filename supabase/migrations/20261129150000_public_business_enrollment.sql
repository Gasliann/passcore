alter table public.customers
  add column if not exists auth_user_id uuid references auth.users (id) on delete cascade;

create unique index if not exists customers_business_auth_user_idx
  on public.customers (business_id, auth_user_id);

create unique index if not exists customer_passes_one_active_per_customer_idx
  on public.customer_passes (customer_id)
  where is_active;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_business_id uuid;
  owner_name text;
  business_name text;
  branch_name text;
  program_max_stamps integer;
begin
  if new.raw_user_meta_data ->> 'passcore_account_type' = 'customer' then
    return new;
  end if;

  owner_name := left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120);
  business_name := left(trim(coalesce(new.raw_user_meta_data ->> 'business_name', 'Mi Negocio')), 120);
  branch_name := left(trim(coalesce(new.raw_user_meta_data ->> 'branch_name', 'Sucursal principal')), 120);

  if length(owner_name) < 2 then raise exception 'El nombre del responsable no es válido'; end if;
  if length(business_name) < 2 then raise exception 'El nombre del negocio no es válido'; end if;
  if length(branch_name) < 2 then raise exception 'El nombre de la sucursal no es válido'; end if;

  program_max_stamps := coalesce((new.raw_user_meta_data ->> 'max_stamps')::integer, 10);
  if program_max_stamps not between 4 and 20 then
    raise exception 'La cantidad de sellos no es válida';
  end if;

  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    owner_name,
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 40)
  );

  insert into public.businesses (owner_id, name, category, city_state)
  values (
    new.id,
    business_name,
    left(coalesce(new.raw_user_meta_data ->> 'business_category', ''), 80),
    left(coalesce(new.raw_user_meta_data ->> 'city_state', ''), 120)
  )
  returning id into new_business_id;

  insert into public.branches (business_id, name)
  values (new_business_id, branch_name);

  insert into public.loyalty_programs (
    business_id, max_stamps, reward_title, midpoint_reward_enabled, midpoint_reward_title
  )
  values (
    new_business_id,
    program_max_stamps,
    left(coalesce(new.raw_user_meta_data ->> 'reward_title', '1 producto gratis'), 160),
    coalesce((new.raw_user_meta_data ->> 'midpoint_reward_enabled')::boolean, false),
    nullif(left(coalesce(new.raw_user_meta_data ->> 'midpoint_reward_title', ''), 160), '')
  );

  return new;
end;
$$;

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
    not public.is_business_subscription_active(b.id)
  from public.businesses b
  join public.branches br on br.business_id = b.id and br.is_active
  join public.loyalty_programs lp on lp.business_id = b.id
  where b.id = p_business_id
  order by br.created_at
  limit 1;
$$;

create or replace function public.create_customer_pass_for_business(p_business_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_customer_id uuid;
  new_pass_code text;
begin
  if auth.uid() is null then
    raise exception 'Verifica tu correo o teléfono antes de crear un pase';
  end if;

  if not exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and (
        (u.email is not null and u.email_confirmed_at is not null)
        or (u.phone is not null and u.phone_confirmed_at is not null)
      )
  ) then
    raise exception 'Verifica tu correo o teléfono antes de crear un pase';
  end if;

  if not exists (
    select 1
    from public.businesses b
    join public.branches br on br.business_id = b.id and br.is_active
    join public.loyalty_programs lp on lp.business_id = b.id
    where b.id = p_business_id
  ) then
    raise exception 'No encontramos un programa de lealtad activo para este negocio';
  end if;

  perform public.require_active_subscription(p_business_id);

  insert into public.customers (business_id, auth_user_id)
  values (p_business_id, auth.uid())
  on conflict (business_id, auth_user_id) do nothing;

  select c.id into selected_customer_id
  from public.customers c
  where c.business_id = p_business_id
    and c.auth_user_id = auth.uid()
  for update;

  insert into public.customer_passes (business_id, customer_id)
  values (p_business_id, selected_customer_id)
  on conflict (customer_id) where is_active do nothing
  returning code into new_pass_code;

  if new_pass_code is null then
    select p.code into new_pass_code
    from public.customer_passes p
    where p.business_id = p_business_id
      and p.customer_id = selected_customer_id
      and p.is_active;
  end if;

  return new_pass_code;
end;
$$;

revoke all on function public.get_public_business_enrollment(uuid) from public;
revoke all on function public.create_customer_pass_for_business(uuid) from public;
grant execute on function public.get_public_business_enrollment(uuid) to anon, authenticated;
grant execute on function public.create_customer_pass_for_business(uuid) to authenticated;
