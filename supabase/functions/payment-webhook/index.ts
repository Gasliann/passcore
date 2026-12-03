type Provider = 'mercadopago' | 'paypal';

const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

function serviceHeaders(serviceRoleKey: string) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function serviceRequest(
  supabaseUrl: string,
  serviceRoleKey: string,
  path: string,
  init: RequestInit = {},
) {
  return fetch(`${supabaseUrl}${path}`, {
    ...init,
    headers: { ...serviceHeaders(serviceRoleKey), ...(init.headers ?? {}) },
  });
}

async function getPayPalAccessToken(baseUrl: string, clientId: string, clientSecret: string) {
  const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenResponse.ok) throw new Error(`PayPal OAuth respondió ${tokenResponse.status}.`);
  const data = await tokenResponse.json();
  if (typeof data.access_token !== 'string') throw new Error('PayPal no devolvió un token.');
  return data.access_token as string;
}

async function loadCheckoutSession(
  supabaseUrl: string,
  serviceRoleKey: string,
  provider: Provider,
  sessionId: string,
) {
  if (!/^[\da-f-]{36}$/iu.test(sessionId)) return null;
  const result = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    `/rest/v1/payment_checkout_sessions?id=eq.${encodeURIComponent(sessionId)}&provider=eq.${provider}&select=id,business_id,provider,plan_id,billing_cycle,status,provider_reference`,
  );
  if (!result.ok) throw new Error('No se pudo consultar la sesión de pago.');
  const rows = await result.json();
  return rows[0] ?? null;
}

async function writePaymentEvent(
  supabaseUrl: string,
  serviceRoleKey: string,
  provider: Provider,
  eventId: string,
  eventType: string,
  payload: string,
) {
  const payloadHash = await sha256(payload);
  const insertResponse = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    '/rest/v1/payment_events?on_conflict=provider,provider_event_id',
    {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify({
        provider,
        provider_event_id: eventId,
        event_type: eventType,
        payload_hash: payloadHash,
      }),
    },
  );
  if (!insertResponse.ok) throw new Error('No se pudo registrar el evento de pago.');
  const inserted = await insertResponse.json();
  if (Array.isArray(inserted) && inserted.length > 0) return true;

  const existingResponse = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    `/rest/v1/payment_events?provider=eq.${provider}&provider_event_id=eq.${encodeURIComponent(eventId)}&select=processed`,
  );
  if (!existingResponse.ok) throw new Error('No se pudo revisar el evento de pago.');
  const existing = await existingResponse.json();
  return existing[0]?.processed !== true;
}

async function markPaymentEvent(
  supabaseUrl: string,
  serviceRoleKey: string,
  provider: Provider,
  eventId: string,
  processed: boolean,
  error?: string,
) {
  const result = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    `/rest/v1/payment_events?provider=eq.${provider}&provider_event_id=eq.${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        processed,
        processed_at: processed ? new Date().toISOString() : null,
        processing_error: error ?? null,
      }),
    },
  );
  if (!result.ok) throw new Error('No se pudo guardar el resultado del evento.');
}

async function activateSession(
  supabaseUrl: string,
  serviceRoleKey: string,
  session: {
    id: string;
    business_id: string;
    provider: Provider;
    plan_id: string;
    billing_cycle: string;
    provider_reference: string;
  },
  transactionReference: string,
) {
  const now = new Date();
  const activationResponse = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    '/rest/v1/rpc/activate_business_subscription',
    {
      method: 'POST',
      body: JSON.stringify({
        p_business_id: session.business_id,
        p_provider: session.provider,
        p_plan_id: session.plan_id,
        p_billing_cycle: session.billing_cycle,
        p_provider_reference: session.provider_reference,
        p_transaction_reference: transactionReference,
      }),
    },
  );
  if (!activationResponse.ok) {
    throw new Error(`No se pudo activar la suscripción (${activationResponse.status}).`);
  }

  const updateResponse = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    `/rest/v1/payment_checkout_sessions?id=eq.${session.id}&status=neq.cancelled`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status: 'active', updated_at: now.toISOString() }),
    },
  );
  if (!updateResponse.ok) throw new Error('No se pudo actualizar la sesión de pago.');
}

async function suspendBusiness(supabaseUrl: string, serviceRoleKey: string, businessId: string) {
  const result = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    '/rest/v1/rpc/suspend_business_subscription',
    { method: 'POST', body: JSON.stringify({ p_business_id: businessId }) },
  );
  if (!result.ok) throw new Error(`No se pudo suspender el servicio (${result.status}).`);
}

async function cancelSubscription(
  supabaseUrl: string,
  serviceRoleKey: string,
  session: { business_id: string; provider: Provider; provider_reference: string },
) {
  const result = await serviceRequest(
    supabaseUrl,
    serviceRoleKey,
    '/rest/v1/rpc/cancel_business_subscription',
    {
      method: 'POST',
      body: JSON.stringify({
        p_business_id: session.business_id,
        p_provider: session.provider,
        p_provider_reference: session.provider_reference,
      }),
    },
  );
  if (!result.ok) throw new Error(`No se pudo cancelar la renovación (${result.status}).`);
}

async function verifyMercadoPago(
  request: Request,
  body: Record<string, unknown>,
  secret: string,
) {
  const signature = request.headers.get('x-signature') ?? '';
  const requestId = request.headers.get('x-request-id') ?? '';
  const parts = Object.fromEntries(
    signature.split(',').map((part) => {
      const [key, value] = part.trim().split('=');
      return [key, value];
    }),
  );
  const timestamp = parts.ts;
  const received = parts.v1;
  const timestampValue = Number(timestamp);
  const timestampMs = timestampValue > 1_000_000_000_000
    ? timestampValue
    : timestampValue * 1000;
  const dataId = String(
    (body.data as Record<string, unknown> | undefined)?.id ??
      new URL(request.url).searchParams.get('data.id') ??
      '',
  ).toLowerCase();
  if (
    !timestamp ||
    !Number.isFinite(timestampValue) ||
    Math.abs(Date.now() - timestampMs) > 5 * 60 * 1000 ||
    !received ||
    !requestId ||
    !dataId
  ) return false;
  const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
  const expected = await hmacSha256(secret, manifest);
  return constantTimeEqual(expected, received.toLowerCase());
}

async function verifyPayPal(
  request: Request,
  event: Record<string, unknown>,
  baseUrl: string,
  clientId: string,
  clientSecret: string,
  webhookId: string,
) {
  const accessToken = await getPayPalAccessToken(baseUrl, clientId, clientSecret);
  const verification = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      auth_algo: request.headers.get('paypal-auth-algo'),
      cert_url: request.headers.get('paypal-cert-url'),
      transmission_id: request.headers.get('paypal-transmission-id'),
      transmission_sig: request.headers.get('paypal-transmission-sig'),
      transmission_time: request.headers.get('paypal-transmission-time'),
      webhook_id: webhookId,
      webhook_event: event,
    }),
  });
  if (!verification.ok) throw new Error(`PayPal no pudo verificar la firma (${verification.status}).`);
  const result = await verification.json();
  return result.verification_status === 'SUCCESS';
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return response({ error: 'Método no permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return response({ error: 'Configuración interna incompleta.' }, 500);
  }

  const provider = new URL(request.url).searchParams.get('provider');
  if (provider !== 'mercadopago' && provider !== 'paypal') {
    return response({ error: 'Proveedor no válido.' }, 400);
  }

  let rawBody: string;
  let eventId: string;
  try {
    rawBody = await request.text();
    const event = JSON.parse(rawBody) as Record<string, unknown>;
    const eventType = String(event.type ?? event.event_type ?? event.action ?? '');
    if (!eventType) return response({ error: 'Evento sin tipo.' }, 400);

    if (provider === 'mercadopago') {
      const webhookSecret = Deno.env.get('MP_WEBHOOK_SECRET')?.trim();
      if (!webhookSecret) return response({ error: 'Webhook no configurado.' }, 503);
      if (!(await verifyMercadoPago(request, event, webhookSecret))) {
        return response({ error: 'Firma inválida.' }, 401);
      }

      const dataId = String(
        (event.data as Record<string, unknown> | undefined)?.id ??
          new URL(request.url).searchParams.get('data.id') ??
          '',
      );
      eventId = `${eventType}:${dataId}:${String(event.action ?? '')}`;
    } else {
      const clientId = Deno.env.get('PAYPAL_CLIENT_ID')?.trim();
      const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET')?.trim();
      const webhookId = Deno.env.get('PAYPAL_WEBHOOK_ID')?.trim();
      const environment = Deno.env.get('PAYPAL_ENV')?.trim() ?? 'sandbox';
      if (!clientId || !clientSecret || !webhookId) {
        return response({ error: 'Webhook no configurado.' }, 503);
      }
      if (!['sandbox', 'live'].includes(environment)) {
        return response({ error: 'PAYPAL_ENV debe ser sandbox o live.' }, 500);
      }
      const baseUrl = environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';
      if (!(await verifyPayPal(request, event, baseUrl, clientId, clientSecret, webhookId))) {
        return response({ error: 'Firma inválida.' }, 401);
      }
      eventId = String(event.id ?? '');
      if (!eventId) return response({ error: 'Evento sin identificador.' }, 400);
    }

    const canProcess = await writePaymentEvent(
      supabaseUrl,
      serviceRoleKey,
      provider,
      eventId,
      String(event.type ?? event.event_type ?? event.action ?? ''),
      rawBody,
    );
    if (!canProcess) return response({ received: true, duplicate: true });

    try {
      const event = JSON.parse(rawBody) as Record<string, unknown>;
      const eventType = String(event.type ?? event.event_type ?? event.action ?? '').toLowerCase();
      let session = null;
      let shouldActivate = false;
      let shouldSuspend = false;
      let shouldCancel = false;
      let paymentTransactionReference: string | null = null;

      if (provider === 'mercadopago') {
        const accessToken = Deno.env.get('MP_ACCESS_TOKEN')?.trim();
        if (!accessToken) throw new Error('Falta configurar MP_ACCESS_TOKEN.');
        const dataId = String(
          (event.data as Record<string, unknown> | undefined)?.id ??
            new URL(request.url).searchParams.get('data.id') ??
            '',
        );
        if (eventType.includes('payment')) {
          const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (!paymentResponse.ok) throw new Error('No se pudo verificar el pago en Mercado Pago.');
          const payment = await paymentResponse.json();
          if (payment.status === 'approved' && payment.preapproval_id) {
            const subscriptionResponse = await fetch(
              `https://api.mercadopago.com/preapproval/${encodeURIComponent(String(payment.preapproval_id))}`,
              { headers: { Authorization: `Bearer ${accessToken}` } },
            );
            if (!subscriptionResponse.ok) throw new Error('No se pudo consultar la suscripción en Mercado Pago.');
            const subscription = await subscriptionResponse.json();
            session = await loadCheckoutSession(
              supabaseUrl,
              serviceRoleKey,
              provider,
              String(subscription.external_reference ?? ''),
            );
            shouldActivate =
              Boolean(session) &&
              String(session.provider_reference) === String(subscription.id) &&
              subscription.status === 'authorized' &&
              Boolean(payment.id);
            if (shouldActivate) paymentTransactionReference = String(payment.id);
          }
        } else if (eventType.includes('preapproval')) {
          const subscriptionResponse = await fetch(
            `https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`,
            { headers: { Authorization: `Bearer ${accessToken}` } },
          );
          if (!subscriptionResponse.ok) throw new Error('No se pudo consultar la suscripción en Mercado Pago.');
          const subscription = await subscriptionResponse.json();
          session = await loadCheckoutSession(
            supabaseUrl,
            serviceRoleKey,
            provider,
            String(subscription.external_reference ?? ''),
          );
          if (String(session?.provider_reference) === String(subscription.id)) {
            shouldCancel = subscription.status === 'cancelled';
            shouldSuspend = subscription.status === 'paused';
          }
        }
      } else {
        const clientId = Deno.env.get('PAYPAL_CLIENT_ID')!.trim();
        const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET')!.trim();
        const environment = Deno.env.get('PAYPAL_ENV')?.trim() ?? 'sandbox';
        const baseUrl = environment === 'live'
          ? 'https://api-m.paypal.com'
          : 'https://api-m.sandbox.paypal.com';
        const accessToken = await getPayPalAccessToken(baseUrl, clientId, clientSecret);
        const resource = event.resource as Record<string, unknown> | undefined;
        const subscriptionId = String(
          resource?.billing_agreement_id ?? resource?.id ?? '',
        );
        const subscriptionResponse = subscriptionId
          ? await fetch(`${baseUrl}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
          : null;
        const subscription = subscriptionResponse?.ok ? await subscriptionResponse.json() : null;
        if (subscriptionResponse && !subscriptionResponse.ok) {
          throw new Error('No se pudo verificar la suscripción en PayPal.');
        }
        const sessionId = String(subscription?.custom_id ?? '');
        session = await loadCheckoutSession(supabaseUrl, serviceRoleKey, provider, sessionId);
        const matchesProviderSubscription =
          Boolean(session) && String(session.provider_reference) === String(subscription?.id);
        shouldActivate =
          eventType === 'payment.sale.completed' &&
          matchesProviderSubscription &&
          subscription?.status === 'ACTIVE';
        if (shouldActivate) {
          paymentTransactionReference = String(resource?.id ?? event.id ?? '');
        }
        shouldSuspend =
          ['billing.subscription.suspended', 'billing.subscription.expired']
            .includes(eventType) &&
          matchesProviderSubscription;
        shouldCancel =
          eventType === 'billing.subscription.cancelled' && matchesProviderSubscription;
      }

      if (session && !session.provider_reference) {
        throw new Error('La referencia de pago aún se está guardando; solicita el reintento del webhook.');
      }

      if (session?.provider_reference && shouldSuspend) {
        await suspendBusiness(supabaseUrl, serviceRoleKey, session.business_id);
        const cancelResponse = await serviceRequest(
          supabaseUrl,
          serviceRoleKey,
          `/rest/v1/payment_checkout_sessions?id=eq.${session.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status: 'cancelled', updated_at: new Date().toISOString() }),
          },
        );
        if (!cancelResponse.ok) throw new Error('No se pudo actualizar el estado de pago.');
      } else if (session?.provider_reference && shouldCancel) {
        await cancelSubscription(supabaseUrl, serviceRoleKey, session);
        const cancelResponse = await serviceRequest(
          supabaseUrl,
          serviceRoleKey,
          `/rest/v1/payment_checkout_sessions?id=eq.${session.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status: 'cancelled', updated_at: new Date().toISOString() }),
          },
        );
        if (!cancelResponse.ok) throw new Error('No se pudo actualizar el estado de pago.');
      } else if (session?.provider_reference && shouldActivate) {
        if (!paymentTransactionReference) {
          throw new Error('El proveedor no devolvió el identificador de la transacción.');
        }
        await activateSession(
          supabaseUrl,
          serviceRoleKey,
          session,
          paymentTransactionReference,
        );
      }

      await markPaymentEvent(supabaseUrl, serviceRoleKey, provider, eventId, true);
      return response({ received: true });
    } catch (error) {
      await markPaymentEvent(
        supabaseUrl,
        serviceRoleKey,
        provider,
        eventId,
        false,
        error instanceof Error ? error.message : 'Error desconocido.',
      );
      throw error;
    }
  } catch (error) {
    console.error(`[payment-webhook:${provider}]`, error);
    return response({ error: 'No se pudo procesar la notificación de pago.' }, 500);
  }
});
