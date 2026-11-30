import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PassCoreLogo } from '../components/PassCoreLogo';
import { getUserFacingError } from '../lib/errors';

interface PasswordRecoveryProps {
  onUpdatePassword: (password: string) => Promise<void>;
}

export function PasswordRecovery({ onUpdatePassword }: PasswordRecoveryProps) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setBusy(true);
    try {
      await onUpdatePassword(password);
      setSuccess(true);
    } catch (reason) {
      setError(getUserFacingError(reason, 'actualizar tu contraseña'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="screen auth-screen">
      <div className="screen-heading">
        <PassCoreLogo />
        <span className="eyebrow">Recuperar cuenta</span>
        <h1>Crear una contraseña nueva</h1>
      </div>
      {success ? (
        <div className="surface form-stack auth-form">
          <p className="status-message status-success" role="status">
            <CheckCircle2 aria-hidden="true" />Contraseña actualizada correctamente.
          </p>
          <Link className="primary-button" to="/login">Iniciar sesión</Link>
        </div>
      ) : (
        <form className="surface form-stack auth-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>Contraseña nueva</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Confirmar contraseña</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </label>
          {error && (
            <p className="status-message status-error" role="alert">
              <AlertCircle aria-hidden="true" />{error}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? <LoaderCircle className="spin" aria-hidden="true" /> : null}
            {busy ? 'Actualizando…' : 'Guardar contraseña'}
          </button>
        </form>
      )}
    </section>
  );
}
