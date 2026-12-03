const planPrices = {
  starter: { monthly: 299, annual: 239 },
  growth: { monthly: 599, annual: 479 },
  pro: { monthly: 1199, annual: 959 },
} as const;

type Provider = 'mercadopago' | 'paypal';
type PlanId = keyof typeof planPrices;
type BillingCycle = 'monthly' | 'annual';

function response(data: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Origin': origin,
      'Content-Type': 'application/json',
      'Vary': 'Origin',
    },
  });
}

function serviceHeaders(serviceRoleKey: string) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };
}

async function getPayPalAccessToken(
  baseUrl: string,
  clientId: string,
  clientSecret: string,
) {
  const credentials = btoa(`${clientId}:${clientSecret}`);
  const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenResponse.ok) {
    throw new Error(`PayPal OAuth respondió ${tokenResponse.status}.`);
  }
  const token = await tokenResponse.json();
  if (typeof token.access_token !== 'string') {
    throw new Error('PayPal no devolvió un token de acceso.');
  }
  return token.access_token as string;
}

Deno.serve(async (request) => {
  const appUrl = Deno.env.get('PASSCORE_APP_URL')?.trim() ?? '';
  const allowedOrigin = (() => {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') return 'null';
      return parsed.origin;
    } catch {
      return 'null';
    }
  })();
  const origin = request.headers.get('origin') ?? '';
  const isLocalOrigin = ['http://localhost:5173', 'http://127.0.0.1:5173'].includes(origin);
  const allowLocalhost = Deno.env.get('PAYMENT_ALLOW_LOCALHOST')?.trim() === 'true';
  const corsOrigin = origin === allowedOrigin || (allowLocalhost && isLocalOrigin)
    ? origin
    : 'null';

  if (request.method === 'OPTIONS') return response({}, 200, corsOrigin);
  if (request.method !== 'POST') {
    return response({ error: 'Método no permitido.' }, 405, corsOrigin);
  }
  if (!appUrl || corsOrigin === 'null') {
    return response({ error: 'Origen de la aplicación no autorizado.' }, 403, corsOrigin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response({ error: 'Configuración interna incompleta.' }, 500, corsOrigin);
  }

  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return response({ error: 'Inicia sesión para continuar al pago.' }, 401, corsOrigin);
  }

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: authorization },
    });
    if (!userResponse.ok) {
      return response({ error: 'La sesión expiró. Inicia sesión de nuevo.' }, 401, corsOrigin);
    }
    const user = await userResponse.json();
    if (
      typeof user.id !== 'string' ||
      typeof user.email !== 'string' ||
      user.user_metadata?.passcore_account_type === 'customer'
    ) {
      return response({ error: 'Se requiere una cuenta de negocio con correo verificado.' }, 403, corsOrigin);
    }
    if (!user.email_confirmed_at) {
      return response({ error: 'Confirma tu correo antes de iniciar el pago.' }, 403, corsOrigin);
    }

    const input = await request.json();
    const provider = input.provider as Provider;
    const planId = input.planId as PlanId;
    const billingCycle = input.billingCycle as BillingCycle;
    if (
      !['mercadopago', 'paypal'].includes(provider) ||
      !Object.prototype.hasOwnProperty.call(planPrices, planId) ||
      !['monthly', 'annual'].includes(billingCycle)
    ) {
      return response({ error: 'El plan o la pasarela seleccionados no son válidos.' }, 400, corsOrigin);
    }

    const businessResponse = await fetch(
      `${supabaseUrl}/rest/v1/businesses?owner_id=eq.${encodeURIComponent(user.id)}&select=id`,
      { headers: serviceHeaders(serviceRoleKey) },
    );
    if (!businessResponse.ok) throw new Error('No se pudo validar el negocio de la cuenta.');
    const businesses = await businessResponse.json();
    const businessId = businesses[0]?.id;
    if (!businessId) {
      return response({ error: 'No encontramos un negocio vinculado a esta cuenta.' }, 404, corsOrigin);
    }

    const activeSubscriptionResponse = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?business_id=eq.${encodeURIComponent(businessId)}&status=in.(active,cancelled)&billing_period_end=gt.${encodeURIComponent(new Date().toISOString())}&select=id&limit=1`,
      { headers: serviceHeaders(serviceRoleKey) },
    );
    if (!activeSubscriptionResponse.ok) {
      throw new Error('No se pudo revisar el estado de la suscripción actual.');
    }
    if ((await activeSubscriptionResponse.json()).length > 0) {
      return response({ error: 'Tu negocio ya tiene una suscripción activa.' }, 409, corsOrigin);
    }

    const sessionId = crypto.randomUUID();
    const createSession = await fetch(`${supabaseUrl}/rest/v1/payment_checkout_sessions`, {
      method: 'POST',
      headers: {
        ...serviceHeaders(serviceRoleKey),
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        id: sessionId,
        business_id: businessId,
        provider,
        plan_id: planId,
        billing_cycle: billingCycle,
      }),
    });
    if (!createSession.ok) {
      throw new Error(`No se pudo iniciar el registro del pago (${createSession.status}).`);
    }

    try {
      const monthlyPrice = planPrices[planId][billingCycle];
      const charge = billingCycle === 'annual' ? monthlyPrice * 12 : monthlyPrice;
      const returnUrl = new URL('/planes?checkout=returned', appUrl).toString();
      const webhookUrl = `${supabaseUrl}/functions/v1/payment-webhook`;
      let checkoutUrl: string;
      let providerReference: string;

      if (provider === 'mercadopago') {
        const accessToken = Deno.env.get('MP_ACCESS_TOKEN')?.trim();
        if (!accessToken) throw new Error('Falta configurar MP_ACCESS_TOKEN en Supabase.');
        const preferenceResponse = await fetch('https://api.mercadopago.com/preapproval', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            reason: `PassCore ${planId} (${billingCycle})`,
            external_reference: sessionId,
            payer_email: user.email,
            auto_recurring: {
              frequency: billingCycle === 'annual' ? 12 : 1,
              frequency_type: 'months',
              transaction_amount: charge,
              currency_id: 'MXN',
            },
            back_url: returnUrl,
            notification_url: `${webhookUrl}?provider=mercadopago`,
          }),
        });
        const preference = await preferenceResponse.json();
        if (!preferenceResponse.ok) {
          throw new Error(`Mercado Pago no pudo crear la suscripción (${preferenceResponse.status}).`);
        }
        checkoutUrl = preference.init_point;
        providerReference = String(preference.id ?? '');
      } else {
        const clientId = Deno.env.get('PAYPAL_CLIENT_ID')?.trim();
        const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET')?.trim();
        const planIdsRaw = Deno.env.get('PAYPAL_PLAN_IDS_JSON')?.trim();
        if (!clientId || !clientSecret || !planIdsRaw) {
          throw new Error('Faltan PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET o PAYPAL_PLAN_IDS_JSON.');
        }
        const planIds = JSON.parse(planIdsRaw) as Record<string, string>;
        const paypalPlanId = planIds[`${planId}_${billingCycle}`];
        if (!paypalPlanId) {
          throw new Error(`Falta el identificador de PayPal para ${planId}_${billingCycle}.`);
        }
        const paypalEnvironment = Deno.env.get('PAYPAL_ENV')?.trim() ?? 'sandbox';
        if (!['sandbox', 'live'].includes(paypalEnvironment)) {
          throw new Error('PAYPAL_ENV debe ser sandbox o live.');
        }
        const paypalBaseUrl = paypalEnvironment === 'live'
          ? 'https://api-m.paypal.com'
          : 'https://api-m.sandbox.paypal.com';
        const accessToken = await getPayPalAccessToken(paypalBaseUrl, clientId, clientSecret);
        const subscriptionResponse = await fetch(`${paypalBaseUrl}/v1/billing/subscriptions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'PayPal-Request-Id': sessionId,
          },
          body: JSON.stringify({
            plan_id: paypalPlanId,
            custom_id: sessionId,
            subscriber: { email_address: user.email },
            application_context: {
              brand_name: 'PassCore',
              user_action: 'SUBSCRIBE_NOW',
              return_url: returnUrl,
              cancel_url: new URL('/planes?checkout=cancelled', appUrl).toString(),
            },
          }),
        });
        const subscription = await subscriptionResponse.json();
        if (!subscriptionResponse.ok) {
          throw new Error(`PayPal no pudo crear la suscripción (${subscriptionResponse.status}).`);
        }
        checkoutUrl = subscription.links?.find((link: { rel: string }) => link.rel === 'approve')?.href;
        providerReference = subscription.id;
      }

      if (!checkoutUrl || !providerReference) {
        throw new Error('La pasarela no devolvió un enlace de aprobación válido.');
      }

      const updateSession = await fetch(
        `${supabaseUrl}/rest/v1/payment_checkout_sessions?id=eq.${sessionId}`,
        {
          method: 'PATCH',
          headers: serviceHeaders(serviceRoleKey),
          body: JSON.stringify({
            provider_reference: providerReference,
            checkout_url: checkoutUrl,
            status: 'pending',
            updated_at: new Date().toISOString(),
          }),
        },
      );
      if (!updateSession.ok) throw new Error('No se pudo guardar la sesión de pago.');

      return response({ checkoutUrl }, 200, corsOrigin);
    } catch (error) {
      await fetch(`${supabaseUrl}/rest/v1/payment_checkout_sessions?id=eq.${sessionId}`, {
        method: 'PATCH',
        headers: serviceHeaders(serviceRoleKey),
        body: JSON.stringify({
          status: 'failed',
          updated_at: new Date().toISOString(),
        }),
      });
      throw error;
    }
  } catch (error) {
    console.error('[create-payment-checkout]', error);
    return response({
      error: error instanceof Error ? error.message : 'No se pudo iniciar el pago.',
    }, 500, corsOrigin);
  }
});
