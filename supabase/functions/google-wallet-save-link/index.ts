function getCorsHeaders(request: Request) {
  const appUrl = Deno.env.get('GOOGLE_WALLET_APP_URL')?.trim();
  let allowedOrigin = '';
  if (appUrl) {
    try {
      allowedOrigin = new URL(appUrl).origin;
    } catch {
      allowedOrigin = '';
    }
  }
  const origin = request.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Origin':
      allowedOrigin && origin === allowedOrigin ? allowedOrigin : 'null',
  };
}

function jsonWithHeaders(data: unknown, status = 200, corsHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...(corsHeaders ?? {}), 'Content-Type': 'application/json' },
  });
}

function base64Url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function textBase64Url(text: string) {
  return base64Url(new TextEncoder().encode(text));
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function walletHexColor(value: unknown, fallback: string) {
  return typeof value === 'string' && /^#[\da-f]{6}$/iu.test(value)
    ? value.toUpperCase()
    : fallback;
}

let cachedAccessToken: {
  cacheKey: string;
  token: string;
  expiresAt: number;
} | null = null;

async function signJwt(payload: Record<string, unknown>, privateKey: string, keyId?: string) {
  const normalizedKey = privateKey.replace(/\\n/g, '\n');
  const pem = normalizedKey
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s/g, '');
  const der = Uint8Array.from(atob(pem), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const header: Record<string, string> = { alg: 'RS256', typ: 'JWT' };
  if (keyId) header.kid = keyId;
  const encodedHeader = textBase64Url(JSON.stringify(header));
  const encodedPayload = textBase64Url(JSON.stringify(payload));
  const unsigned = `${encodedHeader}.${encodedPayload}`;
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
}

async function googleAccessToken(serviceAccount: {
  client_email: string;
  private_key: string;
  private_key_id?: string;
}) {
  const cacheKey = `${serviceAccount.client_email}:${serviceAccount.private_key_id ?? await sha256Hex(serviceAccount.private_key)}`;
  if (
    cachedAccessToken?.cacheKey === cacheKey &&
    cachedAccessToken.expiresAt > Date.now() + 60_000
  ) {
    return cachedAccessToken.token;
  }

  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/wallet_object.issuer',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }, serviceAccount.private_key, serviceAccount.private_key_id);

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!response.ok) {
    throw new Error(`Google OAuth falló (${response.status}).`);
  }
  const result = await response.json();
  if (typeof result.access_token !== 'string' || !result.access_token) {
    throw new Error('Google no devolvió un token de acceso.');
  }
  const expiresIn = Number(result.expires_in);
  if (Number.isFinite(expiresIn) && expiresIn > 60) {
    cachedAccessToken = {
      cacheKey,
      token: result.access_token,
      expiresAt: Date.now() + (expiresIn - 60) * 1000,
    };
  }
  return result.access_token as string;
}

async function upsertWalletResource(
  accessToken: string,
  kind: 'loyaltyClass' | 'loyaltyObject',
  id: string,
  resource: Record<string, unknown>,
) {
  const baseUrl = 'https://walletobjects.googleapis.com/walletobjects/v1';
  const collection = kind === 'loyaltyClass' ? 'loyaltyClass' : 'loyaltyObject';
  const create = await fetch(`${baseUrl}/${collection}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(resource),
  });
  if (create.ok) return;

  if (create.status === 409) {
    const update = await fetch(`${baseUrl}/${collection}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resource),
    });
    if (update.ok) return;
    throw new Error(`Google ${collection} PATCH falló (${update.status}).`);
  }

  throw new Error(`Google ${collection} POST falló (${create.status}).`);
}

Deno.serve(async (request) => {
  const corsHeaders = getCorsHeaders(request);
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST' && request.method !== 'GET') {
    return jsonWithHeaders({ error: 'Método no permitido.' }, 405, corsHeaders);
  }

  try {
    const issuerId = Deno.env.get('GOOGLE_WALLET_ISSUER_ID')?.trim();
    const credentialsRaw = Deno.env.get('GOOGLE_WALLET_SERVICE_ACCOUNT_JSON')?.trim();
    if (!issuerId || !credentialsRaw) {
      console.error('[google-wallet-save-link] Required Google Wallet secrets are missing.');
      return jsonWithHeaders({
        error: 'No pudimos preparar el pase para Google Wallet. Inténtalo de nuevo más tarde.',
        code: 'GOOGLE_WALLET_UNAVAILABLE',
      }, 503, corsHeaders);
    }

    if (request.method === 'GET') {
      const requestUrl = new URL(request.url);
      const businessId = requestUrl.searchParams.get('businessId')?.trim() ?? '';
      if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu.test(businessId)) {
        return jsonWithHeaders({
          error: 'No pudimos validar el programa de lealtad.',
          code: 'GOOGLE_WALLET_INVALID_REQUEST',
        }, 400, corsHeaders);
      }

      const clientIp =
        request.headers.get('cf-connecting-ip')?.trim() ||
        request.headers.get('x-real-ip')?.trim() ||
        request.headers.get('x-forwarded-for')?.split(',')[0].trim();
      if (!clientIp) {
        console.error('[google-wallet-save-link] Could not identify the enrollment request source.');
        return jsonWithHeaders({
          error: 'No pudimos preparar el pase. Inténtalo de nuevo más tarde.',
          code: 'GOOGLE_WALLET_UNAVAILABLE',
        }, 503, corsHeaders);
      }

      const appUrl = Deno.env.get('GOOGLE_WALLET_APP_URL')?.trim();
      if (!appUrl) {
        console.error('[google-wallet-save-link] GOOGLE_WALLET_APP_URL is missing.');
        return jsonWithHeaders({
          error: 'No pudimos preparar el pase para Google Wallet. Inténtalo de nuevo más tarde.',
          code: 'GOOGLE_WALLET_UNAVAILABLE',
        }, 503, corsHeaders);
      }
      try {
        const app = new URL(appUrl);
        if (app.protocol !== 'https:' && app.hostname !== 'localhost') {
          throw new Error('GOOGLE_WALLET_APP_URL debe usar HTTPS.');
        }
      } catch (error) {
        const requestId = crypto.randomUUID();
        console.error(`[google-wallet-save-link:${requestId}] Invalid application URL.`, error);
        return jsonWithHeaders({
          error: 'No pudimos preparar el pase para Google Wallet. Inténtalo de nuevo más tarde.',
          code: 'GOOGLE_WALLET_SAVE_FAILED',
          requestId,
        }, 500, corsHeaders);
      }

      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const clientKeyHash = await sha256Hex(`${serviceRoleKey}:${businessId}:${clientIp}`);
      const passResponse = await fetch(
        `${supabaseUrl}/rest/v1/rpc/create_anonymous_customer_pass_for_business`,
        {
          method: 'POST',
          headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            p_business_id: businessId,
            p_client_key_hash: clientKeyHash,
          }),
        },
      );
      if (!passResponse.ok) {
        throw new Error(`No se pudo crear el pase anónimo (${passResponse.status}).`);
      }
      const passCode = await passResponse.json();
      if (typeof passCode !== 'string' || !passCode) {
        return jsonWithHeaders({
          error: 'Se alcanzó el límite temporal de creación de pases. Inténtalo más tarde.',
          code: 'GOOGLE_WALLET_RATE_LIMITED',
        }, 429, corsHeaders);
      }

      const saveResponse = await fetch(request.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passCode }),
      });
      const saveResult = await saveResponse.json();
      if (!saveResponse.ok || typeof saveResult.saveUrl !== 'string') {
        throw new Error('No se pudo preparar el enlace para Google Wallet.');
      }

      return new Response(null, {
        status: 303,
        headers: {
          Location: saveResult.saveUrl,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        },
      });
    }

    const body = await request.json();
    const passCode = String(body.passCode ?? '').trim();
    if (!passCode) {
      return jsonWithHeaders({
        error: 'No pudimos validar el pase. Inténtalo de nuevo.',
        code: 'GOOGLE_WALLET_INVALID_REQUEST',
      }, 400, corsHeaders);
    }

    const appUrl = Deno.env.get('GOOGLE_WALLET_APP_URL')?.trim();
    if (!appUrl) {
      console.error('[google-wallet-save-link] GOOGLE_WALLET_APP_URL is missing.');
      return jsonWithHeaders({
        error: 'No pudimos preparar el pase para Google Wallet. Inténtalo de nuevo más tarde.',
        code: 'GOOGLE_WALLET_UNAVAILABLE',
      }, 503, corsHeaders);
    }
    let passUrl: string;
    try {
      const app = new URL(appUrl);
      if (app.protocol !== 'https:' && app.hostname !== 'localhost') {
        throw new Error('GOOGLE_WALLET_APP_URL debe usar HTTPS.');
      }
      passUrl = new URL(`/pase/${encodeURIComponent(passCode)}`, app.origin).toString();
    } catch (error) {
      const requestId = crypto.randomUUID();
      console.error(`[google-wallet-save-link:${requestId}] Invalid application URL.`, error);
      return jsonWithHeaders({
        error: 'No pudimos preparar el pase para Google Wallet. Inténtalo de nuevo más tarde.',
        code: 'GOOGLE_WALLET_SAVE_FAILED',
        requestId,
      }, 500, corsHeaders);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const passResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/get_public_customer_pass`,
      {
        method: 'POST',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_pass_code: passCode }),
      },
    );
    if (!passResponse.ok) {
      throw new Error(`No se pudo consultar el pase (${passResponse.status}).`);
    }
    const passRows = await passResponse.json();
    const pass = Array.isArray(passRows) ? passRows[0] : null;
    if (!pass) return jsonWithHeaders({ error: 'Pase no encontrado.' }, 404, corsHeaders);

    const credentials = JSON.parse(credentialsRaw);
    if (!credentials.client_email || !credentials.private_key) {
      throw new Error('La cuenta de servicio de Google Wallet está incompleta.');
    }

    const suffix = (await sha256Hex(passCode)).slice(0, 24);
    const businessSuffix = (await sha256Hex(String(pass.business_id))).slice(0, 16);
    const classId = `${issuerId}.loyalty_${businessSuffix}`;
    const objectId = `${issuerId}.${suffix}`;
    const design = pass.design && typeof pass.design === 'object' ? pass.design : {};
    const background = walletHexColor(design.bgColor, '#16181D');
    const stamps = Number.isInteger(pass.stamps) ? pass.stamps : 0;
    const maxStamps = Number.isInteger(pass.max_stamps) ? pass.max_stamps : 10;
    const badgeText = typeof design.badgeText === 'string' ? design.badgeText.trim().slice(0, 80) : '';

    const loyaltyClass = {
      id: classId,
      issuerName: 'PassCore',
      reviewStatus: 'UNDER_REVIEW',
      programName: pass.business_name,
      accountNameLabel: 'Sucursal',
      accountIdLabel: 'Código',
      programLogo: {
        sourceUri: { uri: `${new URL(passUrl).origin}/favicon.svg` },
        contentDescription: { defaultValue: { language: 'es-MX', value: 'PassCore' } },
      },
      hexBackgroundColor: background,
      classTemplateInfo: {
        cardTemplateOverride: {
          cardRowTemplateInfos: [
            {
              twoItems: {
                startItem: {
                  firstValue: {
                    fields: [{ fieldPath: 'object.loyaltyPoints.balance' }],
                  },
                },
                endItem: {
                  firstValue: {
                    fields: [{ fieldPath: 'object.accountName' }],
                  },
                },
              },
            },
            {
              oneItem: {
                item: {
                  firstValue: {
                    fields: [{ fieldPath: 'object.textModulesData[1].body' }],
                  },
                },
              },
            },
            {
              oneItem: {
                item: {
                  firstValue: {
                    fields: [{ fieldPath: 'object.textModulesData[0].body' }],
                  },
                },
              },
            },
            ...(badgeText
              ? [{
                  oneItem: {
                    item: {
                      firstValue: {
                        fields: [{ fieldPath: 'object.textModulesData[2].body' }],
                      },
                    },
                  },
                }]
              : []),
          ],
        },
      },
    };

    const rewardTitle = pass.midpoint_reward_enabled && stamps >= Math.ceil(maxStamps / 2)
      ? pass.midpoint_reward_title || pass.reward_title
      : pass.reward_title;

    const loyaltyObject = {
      id: objectId,
      classId,
      state: 'ACTIVE',
      accountId: passCode,
      accountName: pass.branch_name,
      loyaltyPoints: {
        label: 'Sellos',
        balance: { int: String(stamps) },
      },
      textModulesData: [
        {
          header: 'Recompensa',
          body: rewardTitle || 'Completa tus sellos',
          id: 'reward',
        },
        {
          header: 'Progreso',
          body: `${stamps} de ${maxStamps} sellos`,
          id: 'progress',
        },
        ...(badgeText
          ? [{ header: 'Distintivo', body: badgeText, id: 'badge' }]
          : []),
      ],
      barcode: {
        type: 'QR_CODE',
        value: passUrl,
        alternateText: passCode,
      },
    };

    const accessToken = await googleAccessToken(credentials);
    await upsertWalletResource(accessToken, 'loyaltyClass', classId, loyaltyClass);
    await upsertWalletResource(accessToken, 'loyaltyObject', objectId, loyaltyObject);

    const now = Math.floor(Date.now() / 1000);
    const saveJwt = await signJwt({
      iss: credentials.client_email,
      aud: 'google',
      typ: 'savetowallet',
      iat: now,
      exp: now + 3600,
      origins: [new URL(passUrl).origin],
      payload: { loyaltyObjects: [loyaltyObject] },
    }, credentials.private_key, credentials.private_key_id);

    return jsonWithHeaders({
      saveUrl: `https://pay.google.com/gp/v/save/${saveJwt}`,
      objectId,
    }, 200, corsHeaders);
  } catch (error) {
    const requestId = crypto.randomUUID();
    console.error(`[google-wallet-save-link:${requestId}]`, error);
    return jsonWithHeaders({
      error: 'No pudimos preparar el pase para Google Wallet. Inténtalo de nuevo más tarde.',
      code: 'GOOGLE_WALLET_SAVE_FAILED',
      requestId,
    }, 500, corsHeaders);
  }
});
