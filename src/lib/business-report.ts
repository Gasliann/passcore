import { requireSupabase } from './supabase';

export interface BusinessBranchActivity {
  branchId: string;
  branchName: string;
  stampsThisMonth: number;
  rewardsThisMonth: number;
}

export async function loadBusinessBranchActivity(
  businessId: string,
): Promise<BusinessBranchActivity[]> {
  const client = requireSupabase();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
  const { data: branches, error: branchesError } = await client
    .from('branches')
    .select('id, name')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .order('created_at', { ascending: true });

  if (branchesError) throw branchesError;

  const activity = new Map(
    (branches ?? []).map((branch) => [
      branch.id,
      {
        branchId: branch.id,
        branchName: branch.name,
        stampsThisMonth: 0,
        rewardsThisMonth: 0,
      },
    ]),
  );
  const branchIds = [...activity.keys()];
  if (branchIds.length === 0) return [];

  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data: events, error: eventsError } = await client
      .from('stamp_events')
      .select('branch_id, event_type')
      .in('branch_id', branchIds)
      .gte('created_at', monthStart)
      .lt('created_at', nextMonthStart)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (eventsError) throw eventsError;

    for (const event of events ?? []) {
      const branch = activity.get(event.branch_id);
      if (!branch) continue;

      if (event.event_type === 'stamp') branch.stampsThisMonth += 1;
      if (event.event_type === 'redeem') branch.rewardsThisMonth += 1;
    }

    if ((events ?? []).length < pageSize) break;
  }

  return [...activity.values()];
}
