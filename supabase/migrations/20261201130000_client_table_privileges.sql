alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;

revoke all privileges on all tables in schema public
  from public, anon, authenticated;

grant select on table
  public.businesses,
  public.branches,
  public.loyalty_programs,
  public.campaigns,
  public.customer_passes,
  public.stamp_events
to authenticated;

drop policy if exists "Owners can manage their loyalty program"
  on public.loyalty_programs;
create policy "Owners can read their loyalty program"
  on public.loyalty_programs for select to authenticated
  using (exists (
    select 1
    from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));
