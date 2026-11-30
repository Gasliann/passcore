import { createClient } from '@supabase/supabase-js';
import type {
  CardFinish,
  CardFrame,
  CardPattern,
  EmptyStampStyle,
  StampIconKey,
  StampShape,
} from '../components/WalletCardPreview';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function getSupabaseConfigurationError() {
  if (!supabaseUrl && !supabaseAnonKey) return null;
  if (!supabaseUrl) return 'Falta VITE_SUPABASE_URL en .env.local.';
  if (!supabaseAnonKey) return 'Falta VITE_SUPABASE_ANON_KEY en .env.local.';

  let url: URL;
  try {
    url = new URL(supabaseUrl);
  } catch {
    return 'VITE_SUPABASE_URL no es una URL válida. Cópiala desde Project Settings > API en Supabase.';
  }

  const isLocalUrl = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(isLocalUrl && url.protocol === 'http:')) {
    return 'VITE_SUPABASE_URL debe usar HTTPS; HTTP solo se permite para Supabase local.';
  }
  return null;
}

const supabaseConfigurationError = getSupabaseConfigurationError();

export const supabase =
  !supabaseConfigurationError && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export function getGoogleWalletEnrollmentUrl(businessId: string) {
  if (!supabaseUrl || !businessId) {
    throw new Error('No pudimos preparar el enlace de Google Wallet.');
  }
  const url = new URL('/functions/v1/google-wallet-save-link', supabaseUrl);
  url.searchParams.set('businessId', businessId);
  return url.toString();
}

export interface BusinessWorkspace {
  businessId: string;
  businessName: string;
  businessCategory: string;
  cityState: string;
  branchId: string;
  branchName: string;
  maxStamps: number;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  subscriptionBlocked: boolean;
  design: {
    bgColor?: string;
    accentColor?: string;
    badgeText?: string;
    finish?: CardFinish;
    frame?: CardFrame;
    pattern?: CardPattern;
    stampIcon?: StampIconKey;
    stampShape?: StampShape;
    emptyStampStyle?: EmptyStampStyle;
    emptyBorderDashed?: boolean;
    showQr?: boolean;
  };
}

export interface CustomerPass {
  code: string;
  stamps: number;
  completedCycles: number;
}

export interface BusinessDashboardMetrics {
  activePasses: number;
  newPassesThisMonth: number;
  stampsAwardedThisMonth: number;
  rewardsRedeemedThisMonth: number;
  latestPass: CustomerPass | null;
}

export interface PublicCustomerPass extends CustomerPass {
  businessName: string;
  branchName: string;
  maxStamps: number;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  subscriptionBlocked: boolean;
  design: BusinessWorkspace['design'];
}

export interface PublicBusinessEnrollment {
  businessName: string;
  branchName: string;
  maxStamps: number;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  design: BusinessWorkspace['design'];
  subscriptionBlocked: boolean;
}

export function requireSupabase() {
  if (supabaseConfigurationError) {
    if (import.meta.env.DEV) {
      console.error('[PassCore] Configuración de Supabase inválida:', supabaseConfigurationError);
    }
    throw new Error('No pudimos conectar con PassCore. Inténtalo de nuevo más tarde.');
  }
  if (!supabase) {
    if (import.meta.env.DEV) {
      console.error('[PassCore] Falta configurar la conexión de Supabase.');
    }
    throw new Error('No pudimos conectar con PassCore. Inténtalo de nuevo más tarde.');
  }
  return supabase;
}

export async function loadBusinessWorkspace(
  userId: string
): Promise<BusinessWorkspace | null> {
  const client = requireSupabase();
  const { data: business, error: businessError } = await client
    .from('businesses')
    .select('id, name, category, city_state')
    .eq('owner_id', userId)
    .maybeSingle();

  if (businessError) throw businessError;
  if (!business) return null;

  const [
    { data: branch, error: branchError },
    { data: program, error: programError },
    { data: subscriptionState, error: subscriptionStateError },
  ] =
    await Promise.all([
      client
        .from('branches')
        .select('id, name')
        .eq('business_id', business.id)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle(),
      client
        .from('loyalty_programs')
        .select(
          'max_stamps, reward_title, midpoint_reward_enabled, midpoint_reward_title, design'
        )
        .eq('business_id', business.id)
        .maybeSingle(),
      client.rpc('is_business_subscription_active', {
        p_business_id: business.id,
      }),
    ]);

  if (branchError) throw branchError;
  if (programError) throw programError;
  if (subscriptionStateError) throw subscriptionStateError;
  if (!branch || !program) return null;

  return {
    businessId: business.id,
    businessName: business.name,
    businessCategory: business.category ?? '',
    cityState: business.city_state ?? '',
    branchId: branch.id,
    branchName: branch.name,
    maxStamps: program.max_stamps,
    rewardTitle: program.reward_title,
    midpointRewardEnabled: program.midpoint_reward_enabled,
    midpointRewardTitle: program.midpoint_reward_title ?? '',
    subscriptionBlocked: subscriptionState === false,
    design: program.design ?? {},
  };
}

export async function saveBusinessWorkspace(workspace: BusinessWorkspace) {
  const client = requireSupabase();
  const { error } = await client.rpc('save_business_configuration', {
    p_business_id: workspace.businessId,
    p_business_name: workspace.businessName,
    p_branch_id: workspace.branchId,
    p_branch_name: workspace.branchName,
    p_max_stamps: workspace.maxStamps,
    p_reward_title: workspace.rewardTitle,
    p_midpoint_reward_enabled: workspace.midpointRewardEnabled,
    p_midpoint_reward_title: workspace.midpointRewardTitle,
    p_design: workspace.design,
  });
  if (error) throw error;
}

export async function awardStamp(passCode: string, branchId: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('award_stamp', {
    p_pass_code: passCode,
    p_branch_id: branchId,
  });
  if (error) throw error;
  return data as number;
}

export async function redeemReward(passCode: string, branchId: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('redeem_reward', {
    p_pass_code: passCode,
    p_branch_id: branchId,
  });
  if (error) throw error;
  return data as number;
}

export async function loadCustomerPass(
  passCode: string,
  businessId: string
): Promise<CustomerPass | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('customer_passes')
    .select('code, stamps, completed_cycles')
    .eq('code', passCode)
    .eq('business_id', businessId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    code: data.code,
    stamps: data.stamps,
    completedCycles: data.completed_cycles,
  };
}

export async function loadBusinessDashboardMetrics(
  businessId: string
): Promise<BusinessDashboardMetrics> {
  const client = requireSupabase();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const [passesResult, newPassesResult, stampsResult, rewardsResult] = await Promise.all([
    client
      .from('customer_passes')
      .select('code, stamps, completed_cycles', { count: 'exact' })
      .eq('business_id', businessId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1),
    client
      .from('customer_passes')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .gte('created_at', monthStart),
    client
      .from('stamp_events')
      .select('id, customer_passes!inner(business_id)', { count: 'exact', head: true })
      .eq('customer_passes.business_id', businessId)
      .eq('event_type', 'stamp')
      .gte('created_at', monthStart),
    client
      .from('stamp_events')
      .select('id, customer_passes!inner(business_id)', { count: 'exact', head: true })
      .eq('customer_passes.business_id', businessId)
      .eq('event_type', 'redeem')
      .gte('created_at', monthStart),
  ]);

  if (passesResult.error) throw passesResult.error;
  if (newPassesResult.error) throw newPassesResult.error;
  if (stampsResult.error) throw stampsResult.error;
  if (rewardsResult.error) throw rewardsResult.error;

  const latestPass = passesResult.data?.[0];
  return {
    activePasses: passesResult.count ?? 0,
    newPassesThisMonth: newPassesResult.count ?? 0,
    stampsAwardedThisMonth: stampsResult.count ?? 0,
    rewardsRedeemedThisMonth: rewardsResult.count ?? 0,
    latestPass: latestPass
      ? {
          code: latestPass.code,
          stamps: latestPass.stamps,
          completedCycles: latestPass.completed_cycles,
        }
      : null,
  };
}

export async function createCustomerPass(branchId: string, customerName = '') {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_customer_pass', {
    p_branch_id: branchId,
    p_customer_name: customerName,
  });
  if (error) throw error;
  return data as string;
}

export async function loadPublicBusinessEnrollment(
  businessId: string
): Promise<PublicBusinessEnrollment | null> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_public_business_enrollment', {
    p_business_id: businessId,
  });
  if (error) throw error;
  const record = Array.isArray(data) ? data[0] : null;
  if (!record) return null;
  return {
    businessName: record.business_name,
    branchName: record.branch_name,
    maxStamps: record.max_stamps,
    rewardTitle: record.reward_title,
    midpointRewardEnabled: record.midpoint_reward_enabled,
    midpointRewardTitle: record.midpoint_reward_title ?? '',
    design: record.design ?? {},
    subscriptionBlocked: record.subscription_blocked === true,
  };
}

export async function createCustomerPassForBusiness(businessId: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_customer_pass_for_business', {
    p_business_id: businessId,
  });
  if (error) throw error;
  if (typeof data !== 'string' || !data) {
    throw new Error('No pudimos recuperar o crear tu pase para este negocio.');
  }
  return data;
}

export async function loadPublicCustomerPass(
  passCode: string
): Promise<PublicCustomerPass | null> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_public_customer_pass', {
    p_pass_code: passCode,
  });
  if (error) throw error;
  const record = Array.isArray(data) ? data[0] : null;
  if (!record) return null;
  return {
    code: record.code,
    businessName: record.business_name,
    branchName: record.branch_name,
    maxStamps: record.max_stamps,
    rewardTitle: record.reward_title,
    midpointRewardEnabled: record.midpoint_reward_enabled,
    midpointRewardTitle: record.midpoint_reward_title ?? '',
    subscriptionBlocked: record.subscription_blocked === true,
    design: record.design ?? {},
    stamps: record.stamps,
    completedCycles: record.completed_cycles,
  };
}

export async function createGoogleWalletSaveLink(passCode: string) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('google-wallet-save-link', {
    body: { passCode },
  });
  if (error) throw error;
  if (!data?.saveUrl) {
    throw new Error(data?.error ?? 'Google Wallet no devolvió un enlace de guardado.');
  }
  return data.saveUrl as string;
}

export async function syncGoogleWalletPass(passCode: string) {
  const client = requireSupabase();
  const { error } = await client.functions.invoke('google-wallet-save-link', {
    body: { passCode },
  });
  if (error) throw error;
}
