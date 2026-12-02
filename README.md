# PassCore

PassCore es una aplicación web de fidelización para negocios locales. Permite configurar un programa de sellos, compartir pases digitales con clientes y registrar visitas o canjes desde un teléfono.

## Objetivo y usuarios

PassCore busca que un negocio pueda lanzar una tarjeta de fidelidad sin desarrollar su propia app, y que el personal pueda registrar una visita con pocos pasos durante el servicio.

- **Dueño del negocio:** crea su cuenta, configura la recompensa y personaliza la tarjeta.
- **Personal:** escanea el QR o busca el pase para agregar un sello o canjear una recompensa.
- **Cliente:** abre un pase público desde su enlace o QR y consulta sus sellos y recompensas.

El producto está planteado como un servicio comercial para negocios, pero el código actual es una base inicial en desarrollo, no una plataforma lista para producción.

## Estado del producto

La aplicación ya incluye registro e inicio de sesión con Supabase, configuración del negocio y del programa, un panel con métricas mensuales por sucursal y exportación interactiva a Excel, escaneo de pases, registro de sellos y canjes mediante funciones de base de datos, y una vista pública del pase.

Todavía no están implementados:

- La emisión de pases reales para **Apple Wallet**. La interfaz deja preparada una opción desactivada para activarla cuando se cuente con Apple Developer.
- La activación y prueba final de pases reales para **Google Wallet** en el proyecto y cuenta de Google del usuario; el repositorio ya incluye la Edge Function y la sincronización al sumar sellos o canjear.
- Los cobros o la activación automática de suscripciones con Mercado Pago o PayPal.
- La recuperación de contraseña ya está preparada en la interfaz; debe configurarse el template y la URL de redirección en Supabase Auth.
- Los textos legales definitivos; los documentos actuales son borradores.

Antes de ofrecerlo comercialmente, hay que completar esas integraciones según el alcance elegido, probar los flujos y permisos en un proyecto Supabase de producción, configurar el envío de correo para usuarios reales y revisar los documentos legales.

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
7. Aplica después, en orden: `20261129000000_google_wallet_support.sql`, `20261129100000_production_hardening.sql`, `20261129110000_provider_readiness.sql`, `20261129120000_subscription_enforcement.sql`, `20261129130000_subscription_email_templates.sql`, `20261129140000_repair_public_pass_function.sql` y `20261129150000_public_business_enrollment.sql`.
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

## QR directo a Google Wallet

El QR del dashboard apunta a `google-wallet-save-link`, no al sitio web. Al escanearlo, la Edge Function crea un pase anónimo único para el negocio, firma el enlace de Google Wallet y redirige directamente a la pantalla de guardado.

Cada escaneo crea un pase distinto. Los pases no quedan asociados a correo o teléfono y no se pueden recuperar si se pierde el acceso a Google Wallet. La creación está limitada a 30 pases por hora desde una misma dirección de red y solo está disponible para negocios con suscripción activa.

Para activar el flujo:

1. Aplica las migraciones, incluida `20261129160000_google_wallet_direct_enrollment.sql`.
2. Configura los secretos de Google Wallet indicados arriba.
3. Despliega la función con `supabase functions deploy google-wallet-save-link --no-verify-jwt`.
4. Descarga un QR nuevo desde el dashboard; los QR descargados antes de este cambio conservan el enlace anterior.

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

No pongas claves privadas ni secretos de pasarela en variables `VITE_*`. Las credenciales privadas deben vivir como secretos en Supabase o en el proveedor correspondiente.

Para producción, configura primero:

1. Las tres migraciones de Supabase en orden cronológico.
2. **Authentication → URL Configuration** con el dominio real y `/recuperar`.
3. SMTP propio para correos de confirmación y recuperación.
4. Variables públicas del proyecto para el build de frontend.
5. Headers de seguridad y rewrites desde `vercel.json` o `public/_headers`.
6. Facturación, webhooks y secretos privados de Mercado Pago o PayPal.
7. Secreto `GOOGLE_WALLET_APP_URL`, Issuer ID y cuenta de servicio de Google.
8. Certificados, identificador de entidad, claves y certificados Apple cuando se contrate Apple Developer.

La tabla `subscriptions` contiene estados de suscripción sin activar servicios por sí sola. La tabla `payment_events` guarda eventos recibidos para que una implementación futura pueda deduplicarlos y registrarlos de forma auditable.

La tabla `wallet_passes` registra estado, identificadores externos y errores por proveedor sin almacenar claves privadas.

## Suspensión por falta de pago

El backend controla el estado de suscripción. El bloqueo comienza únicamente cuando `subscription_enforced` queda en `true` para el negocio. Mientras esté desactivado, se puede probar PassCore sin cobros reales.

La pasarela futura debe usar una Edge Function o webhook autorizado para llamar `activate_business_subscription()` y `suspend_business_subscription()`. Estas funciones solo admiten el rol `service_role`.

Cuando la suscripción vence o pasa a `past_due/cancelled`, el negocio queda bloqueado para:

- Abrir el escáner.
- Crear pases.
- Sumar sellos.
- Canjear recompensas.
- Mostrar acciones de compartir o agregar el pase a Wallet.

El pase público continúa siendo accesible, pero indica que el servicio está suspendido hasta que se regularice el pago.

## Avisos por correo

La Edge Function `subscription-notifications` prepara y envía avisos mediante Resend, sin configurar SMTP:

```powershell
supabase secrets set RESEND_API_KEY=TU_CLAVE RESEND_FROM="PassCore <avisos@tudominio.com>"
supabase functions deploy subscription-notifications --no-verify-jwt
```

Programa su ejecución una vez al día desde un proveedor externo o Supabase Cron. La función:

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
- `/planes`: selección informativa de plan.
- `/login`: acceso del responsable.
- `/dashboard`: datos y configuración del negocio.
- `/scanner`: escaneo de QR o búsqueda manual; registrar sellos y canjear recompensas.
- `/pase/:codigo`: vista del pase del cliente, su QR y opción de compartirlo.
- `/terminos` y `/privacidad`: documentos públicos enlazados desde el registro y las pantallas.

La app también incluye modo oscuro, navegación móvil y una configuración instalable básica. El escáner requiere permiso de cámara y una conexión HTTPS (localhost también es válido para desarrollo).

## Despliegue y modo sin conexión

- Configura el alojamiento para responder con `index.html` en las rutas de la aplicación, como `/dashboard`, `/scanner` y `/pase/:codigo`.
- El service worker conserva el shell y los recursos que ya se cargaron. El inicio de sesión, la consulta del pase, los sellos y los canjes requieren conexión; no se guardan ni reintentan acciones sin conexión.
- Las páginas legales incluidas son borradores. Completa los datos del responsable y consigue revisión legal antes de abrir el registro al público.

## Estado de pagos

Mercado Pago y PayPal todavía no están integrados. La pantalla de planes no cobra, crea una suscripción activa ni habilita servicios. La tabla de suscripciones guarda estados para una futura integración; cualquier cambio a `active` debe venir de una confirmación verificada desde el backend o webhook de la pasarela.

## Comandos

- `npm run dev`: servidor local.
- `npm run build`: verificación TypeScript y compilación de producción.
- `npm run lint`: ESLint.
