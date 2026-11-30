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
  if coalesce(new.raw_user_meta_data ->> 'accepted_terms', 'false') <> 'true' then
    raise exception 'Se requiere aceptar los términos y la política de privacidad';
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

create or replace function public.save_business_configuration(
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
  if length(trim(p_business_name)) < 2 or length(trim(p_business_name)) > 120
    or length(trim(p_branch_name)) < 2 or length(trim(p_branch_name)) > 120
    or length(trim(p_reward_title)) > 160
    or p_max_stamps not between 4 and 20 then
    raise exception 'Los datos del negocio o del programa no son válidos';
  end if;

  if p_midpoint_reward_enabled
    and (p_midpoint_reward_title is null
      or length(trim(p_midpoint_reward_title)) = 0
      or length(trim(p_midpoint_reward_title)) > 160) then
    raise exception 'Indica una recompensa intermedia válida o desactívala';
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

  update public.businesses set name = trim(p_business_name) where id = p_business_id;
  update public.branches set name = trim(p_branch_name) where id = p_branch_id;

  insert into public.loyalty_programs (
    business_id, max_stamps, reward_title, midpoint_reward_enabled,
    midpoint_reward_title, design, updated_at
  )
  values (
    p_business_id, p_max_stamps, trim(p_reward_title),
    p_midpoint_reward_enabled, nullif(trim(p_midpoint_reward_title), ''),
    coalesce(p_design, '{}'::jsonb), now()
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

revoke all on function public.save_business_configuration(uuid, text, uuid, text, integer, text, boolean, text, jsonb) from public;
grant execute on function public.save_business_configuration(uuid, text, uuid, text, integer, text, boolean, text, jsonb) to authenticated;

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
