const planCatalog = [
  { id: 'starter', name: 'Emprendedor', monthly: 299, annual: 239 },
  { id: 'growth', name: 'Crecimiento', monthly: 599, annual: 479 },
  { id: 'pro', name: 'Multi-sucursal', monthly: 1199, annual: 959 },
];

const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
const environment = process.env.PAYPAL_ENV?.trim() || 'sandbox';
if (!clientId || !clientSecret) {
  throw new Error('Define PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en el entorno.');
}
if (!['sandbox', 'live'].includes(environment)) {
  throw new Error('PAYPAL_ENV debe ser sandbox o live.');
}

const baseUrl = environment === 'live'
  ? 'https://api-m.paypal.com'
  : 'https://api-m.sandbox.paypal.com';

async function paypalRequest(path, token, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(`PayPal ${path} respondió ${response.status}: ${JSON.stringify(result)}`);
  }
  return result;
}

const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
  method: 'POST',
  headers: {
    Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: 'grant_type=client_credentials',
});
const tokenData = await tokenResponse.json();
if (!tokenResponse.ok || typeof tokenData.access_token !== 'string') {
  throw new Error(`PayPal OAuth respondió ${tokenResponse.status}.`);
}

const product = await paypalRequest('/v1/catalogs/products', tokenData.access_token, {
  name: 'PassCore',
  description: 'Suscripciones de PassCore para negocios',
  type: 'SERVICE',
  category: 'SOFTWARE',
});

const planIds = {};
for (const plan of planCatalog) {
  for (const cycle of ['monthly', 'annual']) {
    const annual = cycle === 'annual';
    const monthlyPrice = annual ? plan.annual : plan.monthly;
    const planResponse = await paypalRequest('/v1/billing/plans', tokenData.access_token, {
      product_id: product.id,
      name: `${plan.name} - ${annual ? 'Anual' : 'Mensual'}`,
      description: `Suscripción ${cycle} a PassCore ${plan.id}`,
      billing_cycles: [{
        frequency: {
          interval_unit: 'MONTH',
          interval_count: annual ? 12 : 1,
        },
        tenure_type: 'REGULAR',
        sequence: 1,
        total_cycles: 0,
        pricing_scheme: {
          fixed_price: {
            value: String(annual ? monthlyPrice * 12 : monthlyPrice),
            currency_code: 'MXN',
          },
        },
      }],
      payment_preferences: {
        auto_bill_outstanding: true,
        setup_fee_failure_action: 'CONTINUE',
        payment_failure_threshold: 1,
      },
    });
    planIds[`${plan.id}_${cycle}`] = planResponse.id;
  }
}

console.log(`PayPal ${environment} product: ${product.id}`);
console.log('Guarda este JSON como el secreto PAYPAL_PLAN_IDS_JSON en Supabase:');
console.log(JSON.stringify(planIds, null, 2));
console.log('La ejecución creó 6 planes recurrentes. No la repitas salvo que quieras duplicarlos.');
