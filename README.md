# PassCore

PassCore es una aplicación web de fidelización para negocios locales. Permite configurar un programa de sellos, compartir pases digitales con clientes y registrar visitas o canjes desde un teléfono.

## Objetivo y usuarios

PassCore busca que un negocio pueda lanzar una tarjeta de fidelidad sin desarrollar su propia app, y que el personal pueda registrar una visita con pocos pasos durante el servicio.

- **Dueño del negocio:** crea su cuenta, configura la recompensa y personaliza la tarjeta.
- **Personal:** escanea el QR o busca el pase para agregar un sello o canjear una recompensa.
- **Cliente:** abre un pase público desde su enlace o QR y consulta sus sellos y recompensas.

El producto está planteado como un servicio comercial para negocios, pero el código actual es una base inicial en desarrollo, no una plataforma lista para producción.

## Estado del producto

La aplicación incluye registro e inicio de sesión con Supabase, configuración del negocio y del programa, selección y administración de sucursales según el plan, escaneo de pases, registro de sellos y canjes mediante funciones de base de datos, informes mensuales por sucursal descargables como Excel con gráficos y filtros, campañas visibles en el pase web y un flujo de inscripción web-first.

Los límites se aplican también en la base de datos: Emprendedor permite una sucursal, Crecimiento hasta tres y Multi-sucursal no tiene un límite fijo. Las promociones están disponibles en los tres planes. Los precios mensuales son $350, $900 y $1,100 MXN, respectivamente, con IVA incluido. El plan anual da 12 meses de servicio por el precio de 10 mensualidades. Si un negocio queda por encima del límite de sucursales tras cambiar de plan, conserva los datos, pero solo las sucursales activas más antiguas dentro del cupo pueden operar.

Todavía no están implementados:

- La emisión de pases reales para **Apple Wallet**. La interfaz deja preparada una opción desactivada para activarla cuando se cuente con Apple Developer.
- La activación y prueba final de pases reales para **Google Wallet** en el proyecto y cuenta de Google del usuario; el repositorio ya incluye la Edge Function y la sincronización al sumar sellos o canjear.
- Las credenciales y la configuración externa de las pasarelas. El repositorio incluye checkout y webhooks para Mercado Pago y PayPal, pero no se pueden probar cobros reales hasta configurar cuentas, secretos y webhooks.
- La recuperación de contraseña ya está preparada en la interfaz; debe configurarse el template y la URL de redirección en Supabase Auth.
- Los textos legales definitivos; los documentos actuales son borradores.

Antes de ofrecerlo comercialmente, hay que completar la configuración externa indicada abajo, probar los flujos y permisos en un proyecto Supabase de producción, configurar el envío de correo para usuarios reales y revisar los documentos legales.

## Tecnologías

- React, TypeScript y Vite para la aplicación web.
- Supabase Auth y PostgreSQL para autenticación y almacenamiento.
- Row Level Security (RLS) y funciones SQL para restringir operaciones sobre los datos.
- ZXing para leer códigos QR desde el navegador.
- Una base PWA para instalar la interfaz y conservar el shell; las operaciones de negocio requieren conexión.

## Requisitos

- Node.js compatible con la versión de Vite del proyecto.
- Un proyecto Supabase para registro, acceso y almacenamiento.

## Configuración local

1. Crea un proyecto en Supabase e instala dependencias con `npm install`.
2. Abre `.env.local` en la raíz del proyecto. Ya incluye las dos variables necesarias; si no existe, copia `.env.example`.
3. En Supabase, abre **Project Settings → API** y copia el **Project URL** a `VITE_SUPABASE_URL`.
4. Copia la **publishable key** (o la clave heredada `anon`) a `VITE_SUPABASE_ANON_KEY`.
5. Guarda `.env.local` y reinicia `npm run dev`; Vite solo carga estas variables al iniciar.
6. Aplica `supabase/migrations/20261128000000_initial_schema.sql` desde **SQL Editor** en Supabase.
7. Aplica después, en orden: `20261129000000_google_wallet_support.sql`, `20261129100000_production_hardening.sql`, `20261129110000_provider_readiness.sql`, `20261129120000_subscription_enforcement.sql`, `20261129130000_subscription_email_templates.sql`, `20261129140000_repair_public_pass_function.sql`, `20261129150000_public_business_enrollment.sql`, `20261129160000_google_wallet_direct_enrollment.sql`, `20261201000000_business_features_and_payment_sessions.sql`, `20261201120000_rpc_execute_privileges.sql`, `20261201130000_client_table_privileges.sql`, `20261201140000_owner_subscription_status.sql` y `20261202000000_payment_idempotency_and_all_plan_campaigns.sql`.
8. En **Authentication → URL Configuration**, configura el **Site URL** local (`http://localhost:5173`) y agrega las URLs de desarrollo y producción a **Redirect URLs**.
9. Agrega `${ORIGIN}/recuperar` como URL permitida y configura el template de recuperación de contraseña.
10. Ejecuta `npm run dev`.

`.env.local` está excluido de Git. Nunca pongas una clave `secret` o `service_role` en el frontend ni en una variable `VITE_*`; solo usa la clave pública `publishable` o `anon`. El acceso a los datos se limita mediante RLS y funciones autorizadas en la migración.

Activa Google Wallet solo después de configurar y desplegar el backend:

```text
VITE_GOOGLE_WALLET_ENABLED=true
```

## Google Wallet

La aplicación incluye una Supabase Edge Function para emitir y actualizar pases de fidelidad en Google Wallet:

1. Crea una cuenta de servicio en Google Cloud y permite al proyecto usar **Google Wallet API**.
2. Registra el emisor en Google Wallet y obtiene el **Issuer ID**.
3. Instala Supabase CLI, inicia sesión y vincula este proyecto:
   `supabase link --project-ref TU_PROJECT_REF`
4. Guarda los secretos sin incluirlos en el frontend:
   `supabase secrets set GOOGLE_WALLET_ISSUER_ID=TU_ISSUER_ID GOOGLE_WALLET_APP_URL=https://tu-dominio.com GOOGLE_WALLET_SERVICE_ACCOUNT_JSON='{"client_email":"...","private_key":"...","private_key_id":"..."}'`
5. Despliega la función:
   `supabase functions deploy google-wallet-save-link --no-verify-jwt`
6. Google debe aprobar el emisor y el tipo de pase antes de lanzar a clientes reales.

La función usa una cuenta de servicio para crear o actualizar el objeto de Google Wallet y firma el enlace “Agregar a Google Wallet”. Al sumar sellos o canjear una recompensa desde el escáner, se solicita una actualización del objeto.

El pase transmite el color de fondo, el nombre del negocio/sucursal, los sellos, el progreso, la recompensa y el distintivo configurado. Google Wallet renderiza la tarjeta con su propia plantilla; los acabados, texturas, marcos, patrones y formas/iconos del diseñador web no se reproducen allí.

## QR de inscripción web

El QR del dashboard abre `/negocio/{businessId}` en PassCore. El cliente verifica su correo o teléfono y después crea o recupera un pase vinculado a su cuenta. El pase se puede abrir desde el navegador en iPhone y Android; no requiere una membresía de Apple Developer ni Apple Wallet.

Si Google Wallet está configurado y habilitado, el pase web ofrece esa opción. En iPhone, el pase permanece disponible en el navegador y se puede añadir a la pantalla de inicio. La detección del dispositivo solo adapta las instrucciones; el pase web funciona en ambos tipos de teléfono.

Configura `VITE_APP_URL` con el dominio público de PassCore para que los QR descargados fuera del entorno local apunten al sitio correcto. Los QR nuevos llevan al flujo web; los QR impresos anteriormente que apuntan directamente a la Edge Function de Google Wallet deben reemplazarse.

## Prueba local del enlace de Google Wallet

Este repositorio incluye un generador local que firma todo el pase dentro del JWT. No despliega recursos ni realiza llamadas a APIs externas de Google.

Configura estas variables en `.env` o `.env.local`:

```text
WALLET_ISSUER_ID=
WALLET_SERVICE_ACCOUNT_EMAIL=
WALLET_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
WALLET_CLASS_SUFFIX=passcore_loyalty_demo
WALLET_OBJECT_SUFFIX=passcore_demo_customer
WALLET_LOGO_URL=https://placehold.co/400x400/png?text=PassCore
WALLET_HERO_URL=https://placehold.co/1032x336/png?text=PassCore+Loyalty
```

La cuenta de servicio debe tener acceso al proyecto de Wallet y el correo debe aparecer en la lista de pruebas de Wallet Console.

Las URLs incluidas son marcadores PNG públicos; reemplázalas por imágenes HTTPS públicas propias. Google Wallet no puede descargar imágenes desde `localhost` ni `data:image/...`; el script también rechaza hosts locales y direcciones IP privadas. `WALLET_OBJECT_SUFFIX` funciona como prefijo: se agrega un UUID nuevo en cada ejecución para no reutilizar el ID del objeto. La clase mantiene un ID estable a partir de `WALLET_CLASS_SUFFIX`.

`WALLET_PRIVATE_KEY` es una credencial privada usada únicamente por el generador local `npm run wallet:demo`; mantenla en `.env.local`, que está excluido de Git, y nunca le agregues el prefijo `VITE_`. Para la Edge Function desplegada, configura `GOOGLE_WALLET_SERVICE_ACCOUNT_JSON`, `GOOGLE_WALLET_ISSUER_ID` y `GOOGLE_WALLET_APP_URL` como secretos de Supabase; no copies la clave privada al frontend ni a archivos versionados. Si la clave se compartió fuera de tu equipo, revócala y genera una nueva en Google Cloud.

Ejecuta:

```powershell
npm run wallet:demo
```

El script imprime la URL:

```text
https://pay.google.com/gp/v/save/<JWT>
```

## Preparación de pagos y pases

Las integraciones externas se mantienen desactivadas mediante banderas:

- `VITE_PAYMENT_ENABLED=false`
- `VITE_GOOGLE_WALLET_ENABLED=false`
- `VITE_APPLE_WALLET_ENABLED=false`

No pongas claves privadas ni secretos de pasarela en variables `VITE_*`. Las credenciales privadas deben vivir como secretos en Supabase.

### Mercado Pago y PayPal

El checkout crea suscripciones recurrentes en el proveedor. El navegador solo recibe la URL de aprobación; el plan se activa mediante notificaciones verificadas por `payment-webhook`.

1. En Mercado Pago, crea o usa una aplicación de vendedor y guarda su **Access Token** y el **secret de firma de Webhooks**.
2. En PayPal Developer, crea una aplicación REST. En PowerShell configura las credenciales de sandbox y genera los seis planes recurrentes:

   ```powershell
   $env:PAYPAL_CLIENT_ID = "TU_CLIENT_ID"
   $env:PAYPAL_CLIENT_SECRET = "TU_CLIENT_SECRET"
   $env:PAYPAL_ENV = "sandbox"
   npm run payments:setup-paypal
   ```

   El comando crea un producto y los planes Emprendedor/Crecimiento/Multi-sucursal mensuales/anuales; el plan anual cobra 10 mensualidades por 12 meses de servicio. Imprime el JSON que se guarda como `PAYPAL_PLAN_IDS_JSON`. No lo ejecutes repetidamente, pues crearía planes duplicados. Para producción, repite el proceso con credenciales live y `PAYPAL_ENV=live`.
3. Configura los secretos de Supabase:

   ```powershell
   supabase secrets set PASSCORE_APP_URL=https://tu-dominio.com MP_ACCESS_TOKEN=TU_ACCESS_TOKEN MP_WEBHOOK_SECRET=TU_WEBHOOK_SECRET PAYPAL_CLIENT_ID=TU_CLIENT_ID PAYPAL_CLIENT_SECRET=TU_CLIENT_SECRET PAYPAL_WEBHOOK_ID=TU_WEBHOOK_ID PAYPAL_PLAN_IDS_JSON='{"starter_monthly":"...","starter_annual":"...","growth_monthly":"...","growth_annual":"...","pro_monthly":"...","pro_annual":"..."}' PAYPAL_ENV=sandbox
   ```

   `PAYPAL_WEBHOOK_ID` se obtiene después de crear el webhook en PayPal. Para probar checkout desde Vite local, opcionalmente agrega `PAYMENT_ALLOW_LOCALHOST=true` como secreto.
4. Despliega las funciones:

   ```powershell
   supabase functions deploy create-payment-checkout
   supabase functions deploy payment-webhook --no-verify-jwt
   ```

5. Registra en ambos proveedores la URL `https://TU-PROYECTO.supabase.co/functions/v1/payment-webhook`, agregando `?provider=mercadopago` para Mercado Pago y `?provider=paypal` para PayPal. En Mercado Pago habilita notificaciones de pagos y suscripciones; en PayPal habilita eventos de suscripción y `PAYMENT.SALE.COMPLETED`. El endpoint verifica las firmas antes de cambiar el estado.
6. Cuando secretos, planes y webhooks estén configurados, cambia `VITE_PAYMENT_ENABLED=true` en el entorno de build del frontend y vuelve a desplegar. La clave `service_role`, tokens y client secrets nunca deben entrar en variables `VITE_*`.

Para producción, configura primero:

1. Todas las migraciones de Supabase en orden cronológico.
2. **Authentication → URL Configuration** con el dominio real y `/recuperar`.
3. En Supabase Auth, habilita la protección de contraseñas filtradas (el advisor de producción la reporta desactivada) y exige MFA para cuentas propietarias donde esté disponible.
4. SMTP propio para correos de confirmación y recuperación.
5. Variables públicas del proyecto para el build de frontend.
6. Headers de seguridad y rewrites desde `vercel.json` o `public/_headers`.
7. Cuentas, planes y webhooks de Mercado Pago/PayPal según las instrucciones anteriores. Los planes se cobran por mes; el anual cubre 12 meses y cobra 10 mensualidades.
8. Secreto `GOOGLE_WALLET_APP_URL`, Issuer ID y cuenta de servicio de Google.
9. Certificados, identificador de entidad, claves y certificados Apple cuando se contrate Apple Developer.

La tabla `subscriptions` guarda el periodo y plan confirmados. `payment_checkout_sessions` conserva la relación entre el negocio y el checkout externo. `payment_events` deduplica las notificaciones recibidas; `subscription_payment_events` evita aplicar dos veces una misma transacción y `subscription_cancellation_events` conserva cancelaciones aunque lleguen antes del primer pago. Las funciones SQL serializan los cambios por suscripción. Las Edge Functions validan las firmas y consultan el estado vigente con cada proveedor.

La tabla `wallet_passes` registra estado, identificadores externos y errores por proveedor sin almacenar claves privadas.

## Suspensión por falta de pago

El backend controla el estado de suscripción. El bloqueo comienza únicamente cuando `subscription_enforced` queda en `true` para el negocio. Mientras esté desactivado, se puede probar PassCore sin cobros reales.

Los webhooks verificados llaman `activate_business_subscription()`, `suspend_business_subscription()` o `cancel_business_subscription()`. Estas funciones solo admiten el rol `service_role`; una respuesta de retorno del navegador no activa un plan.

Una cancelación voluntaria conserva el acceso hasta `billing_period_end` y evita la siguiente renovación. Una suspensión o un impago bloquea el negocio de inmediato; al vencer el periodo, la suscripción activa pasa a `past_due` y también se bloquea.

El negocio bloqueado no puede:

- Abrir el escáner.
- Crear pases.
- Sumar sellos.
- Canjear recompensas.
- Mostrar acciones de compartir o agregar el pase a Wallet.

El pase público continúa siendo accesible, pero indica que el servicio está suspendido hasta que se regularice el pago.

## Avisos por correo

La Edge Function `subscription-notifications` prepara y envía avisos mediante Resend, sin configurar SMTP:

```powershell
supabase secrets set RESEND_API_KEY=TU_CLAVE RESEND_FROM="PassCore <avisos@tudominio.com>" SUBSCRIPTION_NOTIFICATIONS_SECRET=TU_SECRETO_ALEATORIO_DE_32_CARACTERES_O_MAS
supabase functions deploy subscription-notifications --no-verify-jwt
```

La función rechaza las llamadas sin el encabezado `x-cron-secret` con el mismo valor configurado en `SUBSCRIPTION_NOTIFICATIONS_SECRET`. Guarda ese secreto también en el proveedor del cron; no lo pongas en el frontend ni en variables `VITE_*`. Programa su ejecución una vez al día desde un proveedor externo o Supabase Cron. La función:

- Envía aviso 7 días antes del vencimiento.
- Envía aviso cuando el negocio queda suspendido.
- Envía aviso de reactivación después de registrar un pago.
- Envía un correo de bienvenida profesional después de activar la suscripción por primera vez.
- Registra enviados y errores sin exponer las credenciales al frontend.

## Repositorio y licencia

PassCore está pensado como producto comercial. Para un producto propietario, lo recomendable es mantener el repositorio **privado** mientras se desarrolla y se prepara el lanzamiento. Hacerlo público solo conviene si se decide compartir el código intencionalmente y se revisan antes los secretos, el historial y la licencia. La publicación del repositorio por sí sola no concede una licencia para reutilizar el código.

## Pantallas

- `/`: inicio y muestra de tarjeta.
- `/registro`: creación de cuenta y configuración inicial del negocio.
- `/disenador`: personalización y guardado de la tarjeta.
- `/planes`: selección de plan y checkout externo cuando pagos esté habilitado.
- `/login`: acceso del responsable.
- `/dashboard`: datos y configuración del negocio.
- El dashboard también administra sucursales, promociones disponibles en todos los planes e informes mensuales de actividad por sucursal.
- `/scanner`: escaneo de QR o búsqueda manual; registrar sellos y canjear recompensas.
- `/negocio/:businessId`: inscripción web del cliente.
- `/pase/:codigo`: vista del pase del cliente, su QR y opción de compartirlo.
- `/terminos` y `/privacidad`: documentos públicos enlazados desde el registro y las pantallas.

La app también incluye modo oscuro, navegación móvil y una configuración instalable básica. El escáner requiere permiso de cámara y una conexión HTTPS (localhost también es válido para desarrollo).

## Despliegue y modo sin conexión

- Configura el alojamiento para responder con `index.html` en las rutas de la aplicación, como `/dashboard`, `/scanner` y `/pase/:codigo`.
- El service worker conserva el shell y los recursos que ya se cargaron. El inicio de sesión, la consulta del pase, los sellos y los canjes requieren conexión; no se guardan ni reintentan acciones sin conexión.
- Las páginas legales incluidas son borradores sujetos a revisión legal. Completa los datos del responsable, proveedores, conservación y derechos de las personas antes de abrir el registro al público.

## Estado de pagos

El código de checkout y la verificación de webhooks de Mercado Pago y PayPal están preparados, pero los cobros permanecen apagados hasta configurar las credenciales, crear los planes de PayPal, registrar los webhooks y desplegar las Edge Functions. Cualquier activación viene de una confirmación verificada desde el backend, nunca de la URL de retorno del navegador.

## Comandos

- `npm run dev`: servidor local.
- `npm run build`: verificación TypeScript y compilación de producción.
- `npm run lint`: ESLint.
- `npm run payments:setup-paypal`: crea el producto y los seis planes recurrentes de PayPal con credenciales en variables de entorno.
