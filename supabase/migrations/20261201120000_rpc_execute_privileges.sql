alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated, service_role;

create or replace function public.get_pending_subscription_notifications()
returns table (
  notification_id uuid,
  business_id uuid,
  owner_id uuid,
  notification_type text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Solo el backend puede consultar los avisos';
  end if;

  return query
  select n.id, n.business_id, b.owner_id, n.notification_type
  from public.subscription_notifications n
  join public.businesses b on b.id = n.business_id
  where n.status = 'pending'
  order by n.created_at
  limit 100;
end;
$$;

revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;
revoke all on function public.load_pass_wallet_status(text) from public, anon, authenticated, service_role;
revoke all on function public.require_active_subscription(uuid) from public, anon, authenticated, service_role;
revoke all on function public.is_business_branch_within_plan(uuid, uuid) from public, anon, authenticated, service_role;

revoke all on function public.activate_business_subscription(uuid, text, text, text, text, timestamptz, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.suspend_business_subscription(uuid) from public, anon, authenticated, service_role;
revoke all on function public.cancel_business_subscription(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.queue_subscription_notifications() from public, anon, authenticated, service_role;
revoke all on function public.get_pending_subscription_notifications() from public, anon, authenticated, service_role;
revoke all on function public.create_anonymous_customer_pass_for_business(uuid, text) from public, anon, authenticated, service_role;

revoke all on function public.award_stamp(text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.redeem_reward(text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_customer_pass(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.save_business_configuration(uuid, text, uuid, text, integer, text, boolean, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.is_business_subscription_active(uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_business_plan_entitlements(uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_customer_pass_for_business(uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_business_branch(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.deactivate_business_branch(uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_business_campaign(uuid, uuid, text, text, timestamptz, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.set_business_campaign_status(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.get_business_branch_activity(uuid) from public, anon, authenticated, service_role;

revoke all on function public.get_public_customer_pass(text) from public, anon, authenticated, service_role;
revoke all on function public.get_public_business_enrollment(uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_public_business_campaigns(uuid) from public, anon, authenticated, service_role;

grant execute on function public.activate_business_subscription(uuid, text, text, text, text, timestamptz, timestamptz) to service_role;
grant execute on function public.suspend_business_subscription(uuid) to service_role;
grant execute on function public.cancel_business_subscription(uuid, text, text) to service_role;
grant execute on function public.queue_subscription_notifications() to service_role;
grant execute on function public.get_pending_subscription_notifications() to service_role;
grant execute on function public.create_anonymous_customer_pass_for_business(uuid, text) to service_role;

grant execute on function public.award_stamp(text, uuid) to authenticated;
grant execute on function public.redeem_reward(text, uuid) to authenticated;
grant execute on function public.create_customer_pass(uuid, text) to authenticated;
grant execute on function public.save_business_configuration(uuid, text, uuid, text, integer, text, boolean, text, jsonb) to authenticated;
grant execute on function public.is_business_subscription_active(uuid) to authenticated;
grant execute on function public.get_business_plan_entitlements(uuid) to authenticated;
grant execute on function public.create_customer_pass_for_business(uuid) to authenticated;
grant execute on function public.create_business_branch(uuid, text) to authenticated;
grant execute on function public.deactivate_business_branch(uuid) to authenticated;
grant execute on function public.create_business_campaign(uuid, uuid, text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.set_business_campaign_status(uuid, text) to authenticated;
grant execute on function public.get_business_branch_activity(uuid) to authenticated;

grant execute on function public.get_public_customer_pass(text) to anon, authenticated;
grant execute on function public.get_public_business_enrollment(uuid) to anon, authenticated;
grant execute on function public.get_public_business_campaigns(uuid) to anon, authenticated;
