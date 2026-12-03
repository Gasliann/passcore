const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Origin': '*',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function constantTimeEqual(expected: string, provided: string) {
  const encoder = new TextEncoder();
  const expectedBytes = encoder.encode(expected);
  const providedBytes = encoder.encode(provided);
  if (expectedBytes.length !== providedBytes.length) return false;

  let mismatch = 0;
  for (let i = 0; i < expectedBytes.length; i++) {
    mismatch |= expectedBytes[i] ^ providedBytes[i];
  }
  return mismatch === 0;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function emailLayout({
  title,
  preheader,
  body,
  accent = '#F2541B',
  buttonText,
  buttonUrl,
}: {
  title: string;
  preheader: string;
  body: string;
  accent?: string;
  buttonText?: string;
  buttonUrl?: string;
}) {
  const action = buttonText && buttonUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr><td style="border-radius:10px;background:${accent}"><a href="${escapeHtml(buttonUrl)}" style="display:inline-block;padding:14px 22px;color:#fff;text-decoration:none;font-weight:700;font-size:15px">${escapeHtml(buttonText)}</a></td></tr></table>`
    : '';

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#F4F4F1;font-family:Arial,Helvetica,sans-serif;color:#16181D">
    <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F1;padding:32px 16px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden">
          <tr><td style="background:#16181D;padding:22px 32px;color:#FFFFFF">
            <div style="font-size:24px;font-weight:800;letter-spacing:-0.5px">PassCore</div>
            <div style="margin-top:4px;color:#C9CCD3;font-size:13px">Fidelización digital para tu negocio</div>
          </td></tr>
          <tr><td style="padding:32px">
            <div style="width:48px;height:4px;border-radius:999px;background:${accent};margin-bottom:20px"></div>
            <h1 style="margin:0 0 16px;font-size:24px;line-height:32px;color:#16181D">${escapeHtml(title)}</h1>
            <div style="font-size:16px;line-height:26px;color:#565B66">${body}</div>
            ${action}
          </td></tr>
          <tr><td style="padding:20px 32px;background:#F7F7F5;border-top:1px solid #E6E6E1;font-size:12px;line-height:18px;color:#777D87">
            Este mensaje fue enviado por PassCore por una actualización relacionada con tu suscripción.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

async function serviceRequest(
  supabaseUrl: string,
  serviceRoleKey: string,
  path: string,
  init: RequestInit = {},
) {
  return fetch(`${supabaseUrl}${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const cronSecret = Deno.env.get('SUBSCRIPTION_NOTIFICATIONS_SECRET')?.trim() ?? '';
  if (new TextEncoder().encode(cronSecret).length < 32) {
    return json({ error: 'El servicio de avisos no está configurado.' }, 503);
  }
  if (!constantTimeEqual(cronSecret, request.headers.get('x-cron-secret') ?? '')) {
    return json({ error: 'No autorizado.' }, 401);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const resendFrom = Deno.env.get('RESEND_FROM');
    const appUrl = Deno.env.get('PASSCORE_APP_URL')?.trim();

    if (!supabaseUrl || !serviceRoleKey) {
      return json({ error: 'Configuración interna de Supabase incompleta.' }, 500);
    }
    if (!resendApiKey || !resendFrom) {
      return json({
        error: 'El correo todavía no está configurado.',
        code: 'EMAIL_NOT_CONFIGURED',
      }, 503);
    }

    const queueResponse = await serviceRequest(
      supabaseUrl,
      serviceRoleKey,
      '/rest/v1/rpc/queue_subscription_notifications',
      { method: 'POST', body: '{}' },
    );
    if (!queueResponse.ok) {
      throw new Error(`No se pudo preparar la cola (${queueResponse.status}).`);
    }

    const pendingResponse = await serviceRequest(
      supabaseUrl,
      serviceRoleKey,
      '/rest/v1/rpc/get_pending_subscription_notifications',
      { method: 'POST', body: '{}' },
    );
    if (!pendingResponse.ok) {
      throw new Error(`No se pudo consultar la cola (${pendingResponse.status}).`);
    }

    const notifications = await pendingResponse.json();
    let sent = 0;
    let failed = 0;

    for (const notification of notifications) {
      try {
        const [ownerResponse, businessResponse] = await Promise.all([
          fetch(`${supabaseUrl}/auth/v1/admin/users/${notification.owner_id}`, {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }),
          serviceRequest(
            supabaseUrl,
            serviceRoleKey,
            `/rest/v1/businesses?id=eq.${notification.business_id}&select=name`,
          ),
        ]);

        if (!ownerResponse.ok) throw new Error(`No se pudo consultar el dueño (${ownerResponse.status}).`);
        const owner = await ownerResponse.json();
        const recipientEmail = owner.email?.trim();
        if (!recipientEmail) throw new Error('El dueño no tiene correo.');

        if (!businessResponse.ok) throw new Error('No se pudo consultar el negocio.');
        const businesses = await businessResponse.json();
        const businessName = businesses[0]?.name ?? 'tu negocio';
        const expired = notification.notification_type === 'payment_expired';
        const reactivated = notification.notification_type === 'payment_reactivated';
        const firstActivation = notification.notification_type === 'subscription_activated';

        let title: string;
        let preheader: string;
        let body: string;
        let accent = '#F2541B';

        if (firstActivation) {
          title = 'Tu suscripción está activa';
          preheader = `Bienvenido a PassCore, ${businessName}`;
          body = `
            <p>Hola,</p>
            <p>Tu pago fue confirmado y <strong>${escapeHtml(businessName)}</strong> ya tiene el servicio activo.</p>
            <p>Puedes continuar creando pases, personalizando tu programa y operando desde el panel de administración.</p>
            <p>Gracias por confiar en PassCore.</p>`;
          accent = '#22A06B';
        } else if (reactivated) {
          title = 'Servicio reactivado';
          preheader = `Tu suscripción volvió a estar activa`;
          body = `
            <p>Hola,</p>
            <p>Registramos correctamente el pago de <strong>${escapeHtml(businessName)}</strong>. Tu suscripción volvió a estar activa y ya puedes crear pases, sumar sellos y canjear recompensas.</p>`;
          accent = '#22A06B';
        } else if (expired) {
          title = 'Servicio suspendido';
          preheader = `Acción requerida para reactivar ${businessName}`;
          body = `
            <p>Hola,</p>
            <p>El servicio de <strong>${escapeHtml(businessName)}</strong> fue suspendido porque no recibimos el pago correspondiente.</p>
            <p>Las operaciones del escáner y la creación de nuevos pases están bloqueadas hasta que se regularice la suscripción.</p>`;
        } else {
          title = 'Tu pago vence pronto';
          preheader = `Quedan 7 días para el vencimiento de ${businessName}`;
          body = `
            <p>Hola,</p>
            <p>La mensualidad de <strong>${escapeHtml(businessName)}</strong> vence dentro de 7 días.</p>
            <p>Realiza el pago antes de la fecha indicada para evitar la suspensión temporal del servicio.</p>`;
        }

        const subject = firstActivation
          ? `Bienvenido a PassCore - ${businessName}`
          : reactivated
            ? `Servicio reactivado - ${businessName}`
            : expired
              ? `Servicio suspendido - ${businessName}`
              : `Tu pago vence pronto - ${businessName}`;

        const html = emailLayout({
          title,
          preheader,
          body,
          accent,
          buttonText: expired || !reactivated && !firstActivation ? 'Revisar suscripción' : 'Abrir mi panel',
          buttonUrl: appUrl
            ? expired || !reactivated && !firstActivation
              ? new URL('/planes', appUrl).toString()
              : new URL('/dashboard', appUrl).toString()
            : undefined,
        });

        const sendResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [recipientEmail],
            subject,
            html,
          }),
        });

        if (!sendResponse.ok) {
          throw new Error(`Resend respondió ${sendResponse.status}.`);
        }

        await serviceRequest(
          supabaseUrl,
          serviceRoleKey,
          `/rest/v1/subscription_notifications?id=eq.${notification.notification_id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              recipient_email: recipientEmail,
              status: 'sent',
              sent_at: new Date().toISOString(),
              error_message: null,
            }),
          },
        );
        sent += 1;
      } catch {
        failed += 1;
        await serviceRequest(
          supabaseUrl,
          serviceRoleKey,
          `/rest/v1/subscription_notifications?id=eq.${notification.notification_id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              status: 'failed',
              error_message: 'No se pudo enviar el aviso.',
            }),
          },
        );
      }
    }

    return json({ sent, failed });
  } catch {
    const requestId = crypto.randomUUID();
    console.error(`[subscription-notifications:${requestId}] Notification dispatch failed.`);
    return json({
      error: 'No se pudieron procesar los avisos.',
      requestId,
    }, 500);
  }
});
