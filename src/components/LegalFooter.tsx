import { Link } from 'react-router-dom';

export function LegalFooter() {
  return (
    <footer className="legal-footer" aria-label="Información legal">
      <Link to="/terminos">Términos y condiciones</Link>
      <Link to="/privacidad">Aviso de privacidad</Link>
    </footer>
  );
}
