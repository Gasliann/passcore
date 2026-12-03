# Auditoría UX/UI de PassCore

## Alcance y método

Se revisó el código actual y se ejecutó Vite localmente. La LandingPage se capturó en escritorio (tema claro y oscuro) y móvil de 375 px (tema claro). También se inspeccionaron los árboles de accesibilidad y el desbordamiento horizontal de las pantallas públicas en 375 y 1280 px. No hay dependencias ni scripts de axe, Lighthouse o pruebas de interfaz en `package.json`; por ello, no se afirma una certificación WCAG.

Dashboard y ScannerPWA requieren una sesión: al abrir sus rutas sin autenticar, PassCore redirige a OwnerLogin. CustomerPassInstall y CustomerEnrollment cargan datos reales del backend; la URL de prueba con un identificador ficticio produjo un error de UUID, así que sus estados con datos se evaluaron solo en código. No se guardaron capturas como archivos del repositorio.

## Pantallas y componentes encontrados

| Ruta/pantalla | Implementación | Observación de inspección |
|---|---|---|
| `/` — LandingPage | `src/pages/LandingPage.tsx` | Renderizada; capturas de escritorio claro/oscuro y móvil claro. |
| `/registro` — BusinessOnboarding | `src/pages/BusinessOnboarding.tsx` | Renderizada a 375/1280; un formulario largo. |
| `/login` — OwnerLogin | `src/pages/OwnerLogin.tsx` | Renderizada a 375/1280; campos etiquetados. |
| `/dashboard` — OwnerDashboard | `src/pages/OwnerDashboard.tsx` | Solo código: requiere sesión. |
| `/disenador` — CardDesigner | `src/pages/CardDesigner.tsx` | Renderizada a 375/1280; sin desbordamiento horizontal. |
| `/planes` — BillingCheckout | `src/pages/BillingCheckout.tsx` | Renderizada a 375/1280; checkout sujeto a configuración. |
| `/pase/:passCode` — CustomerPassInstall | `src/pages/CustomerPassInstall.tsx` | Solo código para pase válido; el código ficticio no existe. |
| `/scanner` — ScannerPWA | `src/pages/ScannerPWA.tsx` | Solo código: requiere sesión. |
| `/negocio/:businessId` — CustomerEnrollment | `src/pages/CustomerEnrollment.tsx` | Solo código para programa válido; el UUID ficticio fue rechazado. |
| `/recuperar` — PasswordRecovery | `src/pages/PasswordRecovery.tsx` | Pantalla adicional existente; renderizada a 375/1280. |
| `/terminos`, `/privacidad` — LegalDocument | `src/pages/LegalDocument.tsx` | Pantallas adicionales existentes; renderizadas a 375/1280. |

Componentes y estilos compartidos identificados: `PassCoreShell`, `PassCoreLogo`, `LegalFooter`, `CardCustomizerControls`, `WalletCardPreview`, `StampIcon`, `PaymentGatewaySelector` y `BusinessInsights`; estilos globales en `src/index.css`. El inventario refleja el código del workspace, incluidos cambios locales preexistentes.

## Hallazgos

Ordenados por severidad; dentro de cada nivel, primero menor esfuerzo. El estado se actualizará tras los cambios.

| ID | Pantalla | Problema y evidencia | Severidad | Impacto en el usuario | Corrección propuesta | Esfuerzo | Estado |
|---|---|---|---|---|---|---|---|
| UX-01 | LandingPage y BillingCheckout | La landing no muestra precio (`src/pages/LandingPage.tsx:19-35`). Checkout muestra $299, $599 y $1,199 mensuales, más precios anuales (`src/pages/BillingCheckout.tsx:20-47, 138-170`), en vez del precio solicitado de $350 por sucursal/mes con IVA incluido. | Crítico | El dueño puede tomar una decisión de compra con precios incompatibles con la oferta indicada. | Confirmar y alinear precio, IVA y modelo por sucursal en ambas pantallas y en la fuente real de cobro. No se cambia el cobro desde esta auditoría. | Alto | Pendiente por decisión de negocio |
| UX-02 | CustomerEnrollment y Aviso de privacidad | Se solicita y verifica correo o teléfono (`src/pages/CustomerEnrollment.tsx:267-288`), pero el aviso afirma que no se solicitan esos datos (`src/pages/LegalDocument.tsx:47-52`). El enlace legal solo aparece en el footer compartido, lejos del campo. | Alto | La persona cliente recibe información contradictoria al entregar datos personales. | Corregir el texto del aviso y colocar un enlace al aviso junto al campo de identidad. Mantener el aviso como preliminar hasta completar responsable, conservación y contacto. | Bajo | Pendiente |
| UX-03 | BusinessOnboarding | El registro reúne alrededor de 11 controles y varias tareas en un único formulario (`src/pages/BusinessOnboarding.tsx:121-298`); aun así el encabezado lo llama “sencillo” y “lo esencial” (`:112-116`). | Alto | Un negocio con poco tiempo puede abandonar o no saber qué información necesita antes de empezar. | Evaluar un flujo por pasos Cuenta → Negocio → Recompensa, conservar los datos entre pasos y mostrar progreso; no quitar campos requeridos sin confirmar que dejan de ser necesarios. | Alto | Pendiente de decisión de flujo |
| UX-04 | Aviso de privacidad y Términos | Ambos documentos se identifican como preliminares y contienen datos del responsable, conservación, contacto y jurisdicción por completar (`src/pages/LegalDocument.tsx:30-39, 47-61, 99-108`), mientras registro e inscripción pública siguen disponibles. | Alto | No se puede verificar quién responde por los datos ni cómo ejercer solicitudes; afecta confianza y preparación legal. | Completar y validar el contenido con la persona responsable y asesoría legal antes de abrir el registro al público. No inventar los datos faltantes. | Alto | Pendiente; requiere información legal |
| UX-05 | BillingCheckout y Términos | El encabezado invita a pagar (`src/pages/BillingCheckout.tsx:100-103`), aunque el checkout puede estar desactivado; la versión local lo indica en el resumen. Los términos aún dicen que no se procesa ningún pago (`src/pages/LegalDocument.tsx:24-29`). | Alto | Puede generar una expectativa de cobro disponible o información legal desactualizada según la configuración del despliegue. | Condicionar el microcopy al estado visible del checkout y sincronizar términos antes de habilitar pagos. No cambiar la integración ni el estado de pago. | Bajo | Pendiente |
| UX-06 | OwnerDashboard | En el dashboard aparecen dos acciones con estilo primario: “Descargar QR” y “Guardar cambios” (`src/pages/OwnerDashboard.tsx:321-324, 468-469`; captura no disponible sin sesión). | Medio | Compiten por atención en una pantalla que combina operación, invitación, métricas y edición. | Definir el objetivo dominante y dejar un primario; mostrar las acciones secundarias con estilo secundario. | Bajo | Pendiente |
| UX-07 | LandingPage | “Abrir dashboard” dirige a `/login` cuando no hay sesión (flujo en `src/App.tsx:514-520`), y el beneficio principal no dice explícitamente que el cliente no instala una app (`src/pages/LandingPage.tsx:22-35`). | Medio | El texto de acción no anticipa el destino para visitantes y omite una ventaja clave para el cliente final. | Usar una etiqueta neutral como “Ir a mi cuenta” y aclarar “sin instalar una app”; mantener un único CTA primario. | Bajo | Pendiente |
| UX-08 | LandingPage | “Demo aleatoria” se acompaña de icono y texto verdes (`src/pages/LandingPage.tsx:2, 78-83`), que suelen comunicar éxito, aunque solo identifica un ejemplo. | Bajo | Puede confundirse con un estado de cuenta o de producto real. | Presentar la tarjeta como ejemplo con tratamiento neutral y texto explícito. | Bajo | Pendiente |
| UX-09 | PaymentGatewaySelector | Los iconos de pasarela usan azul fuera de la paleta de interfaz (`src/components/PaymentGatewaySelector.tsx:29-31, 49-51`). | Bajo | Reduce coherencia con el sistema visual solicitado. | Usar color neutro de texto; conservar logos oficiales solo si se incorporan como activos de marca aprobados. | Bajo | Pendiente |
| UX-10 | CardDesigner | La personalización reúne numerosos grupos de opciones, controles y muestras (`src/components/CardCustomizerControls.tsx:220-658`); la vista previa es persistente en escritorio (`src/pages/CardDesigner.tsx:223-265`). | Medio | Para un negocio no técnico hay muchas decisiones de diseño antes de guardar; puede prolongar la activación. | Dejar primero nombre, sellos y recompensa; agrupar acabados y opciones decorativas como ajustes secundarios. Requiere validar qué opciones son esenciales. | Medio | Pendiente |
| UX-11 | ScannerPWA | Tiene apertura de cámara, alta de pase y captura manual (`src/pages/ScannerPWA.tsx:251-303`), pero no muestra un estado específico de pérdida de conexión. | Medio | En servicio, el personal no distingue rápidamente un error de red de un código inválido; el registro requiere conexión según términos (`src/pages/LegalDocument.tsx:34-37`). | Mostrar estado de conexión y explicar si el sello/canje no se registró; no prometer operación offline sin soporte. | Medio | Pendiente; requiere estado de red |
| UX-12 | CustomerPassInstall | La acción principal comparte el enlace; Google Wallet es una opción separada y Apple Wallet se declara próximamente si no está habilitado (`src/pages/CustomerPassInstall.tsx:217-243`). | Medio | El cliente puede no entender cuál opción guarda el pase en su dispositivo; la disponibilidad depende de configuración/plataforma. | Priorizar la opción de wallet disponible en ese dispositivo y distinguir “guardar” de “compartir”; no inventar soporte de Apple Wallet. | Medio/alto | Pendiente; depende de soporte de wallet |

## Accesibilidad, consistencia y estados observados

- En las ocho rutas públicas revisadas, el navegador no encontró desbordamiento horizontal a 375 ni a 1280 px, campos sin nombre accesible ni botones/enlaces con rol de botón menores de 44 px. Los estilos globales fijan foco visible, botones de al menos 44 px e inputs de 48 px (`src/index.css:72-90, 237-253`).
- Registro, acceso, edición, pago y escáner usan etiquetas asociadas y mensajes con `role="alert"`/`role="status"` en los estados presentes. Esto no sustituye pruebas con teclado/lector de pantalla ni medición WCAG automatizada.
- Hay estados de carga, error y éxito en las operaciones observables; no se encontró un estado offline específico del escáner.
- La vista previa del pase usa los colores personalizados del negocio, conforme al alcance indicado. La interfaz fuera de esa vista conserva la paleta base; los iconos azules de pasarela son la excepción registrada en UX-09.
- Modo oscuro y claro están implementados por tema global. El contraste de componentes dinámicos, colores de marca personalizados y navegación completa por teclado no se certificaron con axe/Lighthouse.
- No se capturaron imágenes antes/después como archivos. Las capturas visuales de LandingPage se consultaron en el navegador integrado durante la auditoría.

## Recomendaciones siguientes

1. Resolver UX-01 y actualizar juntos LandingPage, BillingCheckout y la fuente de precio autorizada.
2. Corregir UX-02 y completar/validar legalmente UX-04 antes de ampliar la captación pública.
3. Decidir si onboarding y diseñador se convierten en flujos progresivos, y validar la reducción de abandono con personas dueñas de negocios.
