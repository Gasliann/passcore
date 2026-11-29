import { createClient } from '@supabase/supabase-js';
import type {
  CardFinish,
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
  design: {
    bgColor?: string;
    accentColor?: string;
    badgeText?: string;
    finish?: CardFinish;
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

export interface PublicCustomerPass extends CustomerPass {
  businessName: string;
  branchName: string;
  maxStamps: number;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  design: BusinessWorkspace['design'];
}

export function requireSupabase() {
  if (supabaseConfigurationError) {
    throw new Error(supabaseConfigurationError);
  }
  if (!supabase) {
    throw new Error(
      'Falta configurar Supabase. Completa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local con la URL del proyecto y su clave pública (anon o publishable). Reinicia npm run dev después de guardarlas.'
    );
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

  const [{ data: branch, error: branchError }, { data: program, error: programError }] =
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
    ]);

  if (branchError) throw branchError;
  if (programError) throw programError;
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

export async function createCustomerPass(branchId: string, customerName = '') {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_customer_pass', {
    p_branch_id: branchId,
    p_customer_name: customerName,
  });
  if (error) throw error;
  return data as string;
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
    design: record.design ?? {},
    stamps: record.stamps,
    completedCycles: record.completed_cycles,
  };
}
