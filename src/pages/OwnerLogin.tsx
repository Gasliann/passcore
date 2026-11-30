import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, LockKeyhole } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { getUserFacingError } from '../lib/errors';

interface OwnerLoginProps {
  onSuccess: (email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
}

export function OwnerLogin({ onSuccess, onResetPassword }: OwnerLoginProps) {
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetNotice, setResetNotice] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSuccess(email.trim().toLowerCase(), password);
    } catch (reason) {
      setError(getUserFacingError(reason, 'iniciar sesión'));
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setResetNotice('');
    if (!email.trim()) {
      setError('Escribe tu correo antes de solicitar el restablecimiento.');
      return;
    }
    setResetBusy(true);
    try {
      await onResetPassword(email.trim().toLowerCase());
      setResetNotice('Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña.');
    } catch (reason) {
      setError(getUserFacingError(reason, 'enviar el enlace de recuperación'));
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <section className="screen auth-screen">
      <div className="screen-heading">
        <span className="eyebrow">Acceso a tu negocio</span>
        <h1>Qué bueno verte</h1>
        <p>Inicia sesión para administrar tu tarjeta y atender a tus clientes.</p>
      </div>
      <form className="surface form-stack auth-form" onSubmit={handleSubmit}>
        <div className="auth-icon"><LockKeyhole aria-hidden="true" /></div>
        {notice && (
          <p className="status-message status-success" role="status">
            <CheckCircle2 aria-hidden="true" />{notice}
          </p>
        )}
        <label className="form-field">
          <span>Correo electrónico</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="form-field">
          <span>Contraseña</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p className="status-message status-error" role="alert">
            <AlertCircle aria-hidden="true" />{error}
          </p>
        )}
        {resetNotice && (
          <p className="status-message status-success" role="status">
            <CheckCircle2 aria-hidden="true" />{resetNotice}
          </p>
        )}
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? 'Entrando…' : 'Iniciar sesión'}
          {!busy && <ArrowRight aria-hidden="true" />}
        </button>
        <button
          className="text-link"
          type="button"
          onClick={() => void handleResetPassword()}
          disabled={busy || resetBusy}
        >
          {resetBusy ? 'Enviando enlace…' : 'Olvidé mi contraseña'}
        </button>
        <p className="form-footnote">
          ¿Aún no tienes cuenta? <Link to="/registro">Crea tu cuenta</Link>
        </p>
      </form>
    </section>
  );
}
