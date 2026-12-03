import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

type LegalDocumentType = 'terms' | 'privacy';

const documents = {
  terms: {
    title: 'Términos y condiciones',
    description: 'Borrador de condiciones de uso para negocios y sus clientes.',
    sections: [
      {
        title: '1. Sobre PassCore',
        body: 'PassCore ofrece herramientas para que un negocio configure tarjetas digitales de fidelidad, publique promociones y registre sellos y canjes. La entidad que presta el servicio debe identificarse antes de publicar: [NOMBRE LEGAL Y TIPO DE PERSONA], con domicilio en [DOMICILIO COMPLETO], México.',
      },
      {
        title: '2. Cuenta del negocio',
        body: 'La persona responsable debe proporcionar información correcta, mantener sus credenciales seguras y avisar si sospecha que alguien más accedió a su cuenta. El negocio es responsable de las acciones de su personal y de configurar su programa de fidelidad.',
      },
      {
        title: '3. Sellos, recompensas y promociones',
        body: 'El negocio define, comunica y respeta las condiciones, vigencia, restricciones y disponibilidad de sus sellos, recompensas y promociones. También atiende las dudas o reclamaciones de sus clientes sobre esas ofertas. PassCore proporciona la herramienta digital y no vende ni entrega los productos o recompensas del negocio.',
      },
      {
        title: '4. Uso permitido y disponibilidad',
        body: 'No uses PassCore para actividades ilegales o engañosas, para acceder a cuentas o datos ajenos ni para interferir con el servicio. El acceso a las funciones de negocio requiere iniciar sesión y tener autorización sobre ese negocio. El servicio depende de conexión a internet y puede tener interrupciones por mantenimiento, fallas de red o de proveedores.',
      },
      {
        title: '5. Planes, precios y pagos',
        body: 'Los precios mensuales publicados son $350 MXN para Emprendedor (1 sucursal), $900 MXN para Crecimiento (hasta 3 sucursales) y $1,100 MXN para Multi-sucursal (sucursales ilimitadas); se muestran con IVA incluido. En el plan anual se cobran 10 mensualidades y se dan 12 meses de servicio. Los pagos recurrentes, renovaciones, cancelaciones, reembolsos, impuestos y cualquier condición comercial definitiva deben confirmarse con asesoría legal y mostrarse antes de habilitar los cobros. Cuando el checkout está desactivado, elegir un plan no genera un cargo.',
      },
      {
        title: '6. Suspensión y terminación',
        body: 'Las condiciones para suspender o terminar una cuenta, atender incumplimientos y conservar o eliminar información deben definirse antes de publicar este documento: [DESCRIBIR PROCESO Y PLAZOS]. No incluyas una limitación de responsabilidad ni una renuncia de derechos sin aprobación legal.',
      },
      {
        title: '7. Cambios y contacto',
        body: 'Indica cómo y con cuánto tiempo se avisarán cambios sustanciales, la fecha de entrada en vigor y cómo una persona puede cerrar su cuenta. Para soporte, reclamaciones y dudas: [CORREO DE CONTACTO], [DOMICILIO] y [JURISDICCIÓN APLICABLE], sujetos a revisión legal.',
      },
      {
        title: '8. Vigencia del borrador',
        body: 'Este texto es un borrador de trabajo, no una versión contractual vigente. Fecha de última revisión: [FECHA]. Debe revisarse con asesoría legal en México y completarse con los datos reales del proveedor antes de solicitar aceptación.',
      },
    ],
  },
  privacy: {
    title: 'Aviso de privacidad',
    description: 'Borrador sobre el uso de datos personales en PassCore.',
    sections: [
      {
        title: '1. Responsable de los datos',
        body: 'Responsable: [NOMBRE LEGAL Y TIPO DE PERSONA], con domicilio en [DOMICILIO COMPLETO], México. Contacto de privacidad: [CORREO Y/O MEDIO DE CONTACTO]. Estos datos deben completarse y validarse antes de publicar el aviso.',
      },
      {
        title: '2. Datos que se pueden tratar',
        body: 'Según la función utilizada, pueden tratarse datos de cuenta (nombre, correo y teléfono), datos del negocio (nombre, giro, ciudad y sucursales), identificadores de cliente (correo o teléfono verificado y nombre opcional), código y progreso del pase, sellos, canjes y promociones. Para limitar la creación anónima de pases se procesa una huella criptográfica derivada de la dirección IP; el plazo para conservarla debe definirse. Si se usan Wallets o pagos, también pueden tratarse identificadores del pase, referencias y estado de la suscripción. PassCore no solicita los datos completos de la tarjeta bancaria en su interfaz; el proveedor de pago procesa el cobro.',
      },
      {
        title: '3. Finalidades',
        body: 'Los datos se usan para crear y proteger cuentas, configurar el programa de fidelidad, verificar inscripciones, emitir y mostrar pases, registrar sellos y canjes, administrar promociones, sincronizar una Wallet cuando la persona lo solicita, cobrar y administrar una suscripción cuando los pagos estén habilitados, prevenir abuso y atender solicitudes de soporte. Las finalidades secundarias, si las hubiera, y el mecanismo para rechazarlas deben especificarse aquí antes de publicar.',
      },
      {
        title: '4. Proveedores y transferencias',
        body: 'La operación puede involucrar a Supabase (autenticación y almacenamiento), Google Wallet (pases), Mercado Pago o PayPal (cobros cuando se habiliten) y Resend (avisos por correo). Deben confirmarse los nombres legales, ubicaciones, condiciones y transferencias internacionales aplicables a cada proveedor antes de publicar. No se deben enviar datos de pago a estos servicios hasta habilitar el checkout.',
      },
      {
        title: '5. Consulta pública del pase',
        body: 'Quien tenga el enlace o código del pase puede consultar datos del negocio, la recompensa y el progreso asociado a ese pase. La vista pública no muestra el nombre opcional del cliente. La persona cliente debe cuidar el enlace y compartirlo solo con quien corresponda.',
      },
      {
        title: '6. Conservación y seguridad',
        body: 'Define cuánto tiempo se conservará cada categoría de datos, qué ocurre al cerrar una cuenta y cuándo se eliminan o anonimizan: [PLAZOS Y PROCESO]. Se aplican controles técnicos y de acceso para proteger la información; el responsable debe documentar sus medidas, gestión de incidentes y canales de aviso con asesoría especializada.',
      },
      {
        title: '7. Derechos y solicitudes',
        body: 'Indica el procedimiento para que las personas ejerzan los derechos de acceso, rectificación, cancelación y oposición (ARCO), retiren su consentimiento cuando corresponda o presenten una queja. Canal: [CORREO DE PRIVACIDAD]. Completa los requisitos, plazos y autoridad competente con asesoría legal antes de publicar.',
      },
      {
        title: '8. Cambios y vigencia',
        body: 'Los cambios al aviso se publicarán con su fecha de actualización y el mecanismo para informar a las personas afectadas. Fecha de última revisión: [FECHA]. Este borrador no sustituye la revisión jurídica ni debe considerarse un aviso definitivo.',
      },
    ],
  },
} satisfies Record<LegalDocumentType, {
  title: string;
  description: string;
  sections: { title: string; body: string }[];
}>;

interface LegalDocumentProps {
  type: LegalDocumentType;
}

export function LegalDocument({ type }: LegalDocumentProps) {
  const document = documents[type];

  return (
    <section className="screen legal-screen">
      <Link className="text-link" to="/">
        <ArrowLeft aria-hidden="true" />
        Volver al inicio
      </Link>
      <div className="screen-heading">
        <span className="eyebrow">Información legal</span>
        <h1>{document.title}</h1>
        <p>{document.description}</p>
      </div>
      <div className="surface legal-document">
        <p className="status-message status-warning" role="note">
          <AlertTriangle aria-hidden="true" />
          <span>
            Borrador no vigente para revisión legal. Sustituye todos los campos entre corchetes
            y valida el contenido antes de abrir el registro al público.
          </span>
        </p>
        {document.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
        <Link className="secondary-button" to="/registro">
          Crear cuenta
        </Link>
      </div>
    </section>
  );
}
