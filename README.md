# PassCore

PassCore es una aplicación web de fidelización para negocios locales. Permite configurar un programa de sellos, compartir pases digitales con clientes y registrar visitas o canjes desde un teléfono.

## Objetivo y usuarios

PassCore busca que un negocio pueda lanzar una tarjeta de fidelidad sin desarrollar su propia app, y que el personal pueda registrar una visita con pocos pasos durante el servicio.

- **Dueño del negocio:** crea su cuenta, configura la recompensa y personaliza la tarjeta.
- **Personal:** escanea el QR o busca el pase para agregar un sello o canjear una recompensa.
- **Cliente:** abre un pase público desde su enlace o QR y consulta sus sellos y recompensas.

El producto está planteado como un servicio comercial para negocios, pero el código actual es una base inicial en desarrollo, no una plataforma lista para producción.

## Estado del producto

La aplicación ya incluye registro e inicio de sesión con Supabase, configuración del negocio y del programa, un panel, escaneo de pases, registro de sellos y canjes mediante funciones de base de datos, y una vista pública del pase.

Todavía no están implementados:

- La emisión y actualización de pases reales para **Apple Wallet** y **Google Wallet**.
- Los cobros o la activación automática de suscripciones con Mercado Pago o PayPal.
- La recuperación de contraseña en la interfaz.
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
7. En **Authentication → URL Configuration**, configura el **Site URL** local (`http://localhost:5173`) y agrega las URLs de desarrollo y producción a **Redirect URLs**.
8. Ejecuta `npm run dev`.

`.env.local` está excluido de Git. Nunca pongas una clave `secret` o `service_role` en el frontend ni en una variable `VITE_*`; solo usa la clave pública `publishable` o `anon`. El acceso a los datos se limita mediante RLS y funciones autorizadas en la migración.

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
