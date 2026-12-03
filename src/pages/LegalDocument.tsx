import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

type LegalDocumentType = 'terms' | 'privacy';

const documents = {
  terms: {
    title: 'Términos y condiciones',
    description: 'Reglas de uso de PassCore para negocios y sus clientes.',
    sections: [
      {
        title: '1. Sobre PassCore',
        body: 'PassCore ofrece herramientas para que un negocio configure tarjetas digitales de fidelidad, registre sellos y muestre el progreso de sus clientes. La disponibilidad de cada función puede cambiar mientras el servicio está en desarrollo.',
      },
      {
        title: '2. Cuenta del negocio',
        body: 'La persona responsable debe proporcionar información correcta y cuidar sus credenciales. El titular de la cuenta es responsable de las acciones realizadas desde ella y de configurar el programa de fidelidad de su negocio.',
      },
      {
        title: '3. Sellos y recompensas',
        body: 'El negocio define las condiciones, cantidad de sellos y recompensas que ofrece. Debe comunicar esas condiciones a sus clientes y resolver las consultas relacionadas con su programa. PassCore proporciona la herramienta digital y no vende ni entrega las recompensas.',
      },
      {
        title: '4. Uso permitido',
        body: 'No uses PassCore para actividades ilegales, engañosas, para acceder a cuentas o datos ajenos, ni para interferir con el funcionamiento del servicio. El acceso a las funciones de negocio requiere iniciar sesión y tener autorización sobre ese negocio.',
      },
      {
        title: '5. Planes y pagos',
        body: 'Por ahora, la pantalla de planes es informativa. No procesa pagos ni activa suscripciones; elegir un plan no genera un cobro ni habilita servicios de pago.',
      },
      {
        title: '6. Disponibilidad y cambios',
        body: 'El servicio requiere conexión a internet para iniciar sesión, consultar pases y registrar sellos o canjes. Las funciones pueden actualizarse; los cambios a este documento deben publicarse con su fecha de vigencia antes de solicitar una nueva aceptación.',
      },
      {
        title: '7. Responsable y contacto',
        body: 'Antes de publicar estos términos, completa aquí el nombre legal del responsable de PassCore, domicilio, jurisdicción aplicable y un medio de contacto para dudas o reclamaciones.',
      },
    ],
  },
  privacy: {
    title: 'Aviso de privacidad',
    description: 'Qué información utiliza PassCore para operar las tarjetas de fidelidad.',
    sections: [
      {
        title: '1. Responsable de los datos',
        body: 'El nombre legal, domicilio y datos de contacto de la persona o empresa responsable deben completarse antes de publicar este aviso. No habilites el registro público hasta que esta información haya sido revisada y añadida.',
      },
      {
        title: '2. Información que puede registrarse',
        body: 'La cuenta del negocio incluye nombre, correo, teléfono y datos del negocio. En la inscripción pública se solicita y verifica el correo o teléfono de la persona cliente para limitar a un pase por identidad y negocio. El personal también puede crear pases con nombre opcional. En ambos casos se guarda el código del pase, su progreso de sellos y sus canjes.',
      },
      {
        title: '3. Para qué se utiliza',
        body: 'La información se utiliza para autenticar a la persona responsable, verificar la identidad de quien se inscribe públicamente, guardar la configuración del programa y la tarjeta, consultar el progreso del pase y registrar sellos o canjes solicitados por el negocio.',
      },
      {
        title: '4. Enlace público del pase',
        body: 'Quien tenga el enlace o código del pase puede consultar el nombre del negocio, la recompensa y el progreso de ese pase. El enlace no muestra el nombre opcional del cliente. Compártelo solo con la persona a quien corresponde.',
      },
      {
        title: '5. Almacenamiento y proveedores',
        body: 'La aplicación utiliza Supabase como servicio de autenticación y almacenamiento, según el proyecto que configure el operador. La ubicación y condiciones de almacenamiento dependen de la configuración de ese proyecto y deben indicarse en la versión publicada de este aviso.',
      },
      {
        title: '6. Conservación y solicitudes',
        body: 'Antes de publicar este aviso, define los plazos de conservación, el procedimiento para corregir o eliminar información y el canal de contacto para que las personas puedan presentar solicitudes relacionadas con sus datos.',
      },
      {
        title: '7. Pagos',
        body: 'PassCore todavía no procesa pagos ni comparte datos con Mercado Pago o PayPal para cobrar suscripciones.',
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
            Versión preliminar. Completa los datos del responsable y revisa este
            documento con asesoría legal antes de abrir el registro al público.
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
