import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Building2, LoaderCircle, Mail, Moon, Phone, ShieldCheck, Sun } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LegalFooter } from '../components/LegalFooter';
import { PassCoreLogo } from '../components/PassCoreLogo';
import { getUserFacingError } from '../lib/errors';
import { isAppleMobileDevice } from '../lib/device';
import {
  createCustomerPassForBusiness,
  loadPublicBusinessEnrollment,
  requireSupabase,
  type PublicBusinessEnrollment as PublicBusinessEnrollmentData,
} from '../lib/supabase';

interface CustomerEnrollmentProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

function getIdentity(value: string) {
  const clean = value.trim();
  if (clean.includes('@')) {
    const email = clean.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
      throw new Error('Escribe un correo electrónico válido.');
    }
    return { type: 'email' as const, value: email };
  }

  const phone = clean.replace(/[\s()-]/gu, '');
  if (!/^\+[1-9]\d{7,14}$/u.test(phone)) {
    throw new Error('Escribe tu correo o teléfono en formato internacional, por ejemplo +521234567890.');
  }
  return { type: 'phone' as const, value: phone };
}

function getEnrollmentError(reason: unknown, action: string) {
  const message = reason instanceof Error ? reason.message : '';
  const normalized = message.toLowerCase();
  if (message.startsWith('Escribe ')) return message;
  if (normalized.includes('suscripción vencida')) {
    return 'Este programa está suspendido y no puede emitir pases nuevos por el momento.';
  }
  if (normalized.includes('verifica tu correo o teléfono')) {
    return 'Verifica primero tu correo o teléfono con el código que te enviamos.';
  }
  if (normalized.includes('programa de lealtad activo')) {
    return 'No encontramos un programa de lealtad activo para este negocio.';
  }
  return getUserFacingError(reason, action);
}

export function CustomerEnrollment({ theme, onToggleTheme }: CustomerEnrollmentProps) {
  const { businessId = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const addToGoogleWallet = searchParams.get('wallet') === 'google';
  const appleMobile = isAppleMobileDevice();
  const [business, setBusiness] = useState<PublicBusinessEnrollmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionAvailable, setSessionAvailable] = useState(false);
  const [identity, setIdentity] = useState('');
  const [pendingIdentity, setPendingIdentity] = useState('');
  const [verificationType, setVerificationType] = useState<'email' | 'phone' | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadEnrollment = async () => {
      try {
        const client = requireSupabase();
        const [enrollment, sessionResult] = await Promise.all([
          loadPublicBusinessEnrollment(businessId),
          client.auth.getSession(),
        ]);
        if (sessionResult.error) throw sessionResult.error;
        if (!active) return;
        setBusiness(enrollment);
        setSessionAvailable(Boolean(sessionResult.data.session));
        if (!enrollment) setError('No encontramos un programa de lealtad activo para este negocio.');
      } catch (reason) {
        if (active) setError(getEnrollmentError(reason, 'abrir el programa de lealtad'));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadEnrollment();
    return () => { active = false; };
  }, [businessId]);

  const createPass = async () => {
    const code = await createCustomerPassForBusiness(businessId);
    const passUrl = `/pase/${encodeURIComponent(code)}`;
    navigate(addToGoogleWallet ? `${passUrl}?wallet=google` : passUrl, { replace: true });
  };

  const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const selectedIdentity = getIdentity(identity);
      const client = requireSupabase();
      const options = {
        shouldCreateUser: true,
        data: { passcore_account_type: 'customer' },
      };
      const result = selectedIdentity.type === 'email'
        ? await client.auth.signInWithOtp({ email: selectedIdentity.value, options })
        : await client.auth.signInWithOtp({ phone: selectedIdentity.value, options });
      if (result.error) throw result.error;
      setPendingIdentity(selectedIdentity.value);
      setVerificationType(selectedIdentity.type);
    } catch (reason) {
      setError(getEnrollmentError(reason, 'enviar el código de verificación'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!verificationType || !pendingIdentity) return;
    setBusy(true);
    setError('');
    try {
      const client = requireSupabase();
      const result = verificationType === 'email'
        ? await client.auth.verifyOtp({
            email: pendingIdentity,
            token: verificationCode.trim(),
            type: 'email',
          })
        : await client.auth.verifyOtp({
            phone: pendingIdentity,
            token: verificationCode.trim(),
            type: 'sms',
          });
      if (result.error) throw result.error;
      setSessionAvailable(Boolean(result.data.session));
      await createPass();
    } catch (reason) {
      setError(getEnrollmentError(reason, 'verificar tu identidad y crear el pase'));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateForSignedInCustomer = async () => {
    setBusy(true);
    setError('');
    try {
      await createPass();
    } catch (reason) {
      setError(getEnrollmentError(reason, 'crear o recuperar tu pase'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <main className="customer-pass-page">
        <header className="customer-pass-header">
          <PassCoreLogo />
          <button
            type="button"
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={`Cambiar a modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
          >
            {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
        </header>
        <section className="customer-pass-content">
          <div className="screen-heading">
            <span className="eyebrow">Programa de lealtad</span>
            <h1>{business?.businessName ?? 'Obtén tu pase'}</h1>
            <p>
              {business
                ? `Crea tu pase para ${business.businessName} y acumula ${business.maxStamps} sellos para obtener ${business.rewardTitle}.`
                : 'Verifica tu correo o teléfono para obtener tu pase.'}
            </p>
          </div>

          {appleMobile && (
            <p className="customer-enrollment-note">
              Estás en un dispositivo Apple. Tu pase se abrirá en el navegador y no necesitas Apple Wallet.
            </p>
          )}

          {loading && (
            <p className="status-message status-warning" role="status">
              <LoaderCircle className="spin" aria-hidden="true" />Cargando programa…
            </p>
          )}

          {business && (
            <div className="surface customer-enrollment-card">
              <div className="customer-enrollment-business">
                <span className="business-enrollment-icon"><Building2 aria-hidden="true" /></span>
                <div>
                  <strong>{business.businessName}</strong>
                  <span>{business.branchName}</span>
                </div>
              </div>
              {business.subscriptionBlocked ? (
                <p className="status-message status-error" role="alert">
                  <AlertCircle aria-hidden="true" />
                  Este programa está temporalmente suspendido y no puede emitir pases nuevos.
                </p>
              ) : sessionAvailable ? (
                <>
                  <p className="customer-enrollment-note">
                    Tu identidad está verificada. Se creará o recuperará tu pase único para este negocio.
                  </p>
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => void handleCreateForSignedInCustomer()}
                    disabled={busy}
                  >
                    {busy
                      ? <LoaderCircle className="spin" aria-hidden="true" />
                      : <ShieldCheck aria-hidden="true" />}
                    {busy ? 'Preparando tu pase…' : 'Crear o abrir mi pase'}
                  </button>
                </>
              ) : verificationType ? (
                <form className="customer-enrollment-form" onSubmit={(event) => void handleVerifyCode(event)}>
                  <p className="customer-enrollment-note">
                    Enviamos un código de verificación a <strong>{pendingIdentity}</strong>.
                  </p>
                  <label className="form-field">
                    <span>Código de verificación</span>
                    <input
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={12}
                      required
                      value={verificationCode}
                      onChange={(event) => setVerificationCode(event.target.value)}
                      placeholder="Escribe el código recibido"
                    />
                  </label>
                  <button className="primary-button" type="submit" disabled={busy || !verificationCode.trim()}>
                    {busy
                      ? <LoaderCircle className="spin" aria-hidden="true" />
                      : <ShieldCheck aria-hidden="true" />}
                    {busy ? 'Verificando…' : 'Verificar y crear pase'}
                  </button>
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => {
                      setVerificationType(null);
                      setVerificationCode('');
                    }}
                  >
                    Usar otro correo o teléfono
                  </button>
                </form>
              ) : (
                <form className="customer-enrollment-form" onSubmit={(event) => void handleSendCode(event)}>
                  <label className="form-field">
                    <span>Tu correo o teléfono</span>
                    <div className="customer-enrollment-input">
                      {identity.includes('@')
                        ? <Mail aria-hidden="true" />
                        : <Phone aria-hidden="true" />}
                      <input
                        autoComplete={identity.includes('@') ? 'email' : 'tel'}
                        type="text"
                        required
                        value={identity}
                        onChange={(event) => setIdentity(event.target.value)}
                        placeholder="correo@ejemplo.com o +521234567890"
                      />
                    </div>
                  </label>
                  <p className="customer-enrollment-note">
                    Verificaremos tu correo o teléfono y limitaremos a un pase por identidad y negocio.
                  </p>
                  <p className="customer-enrollment-note">
                    Consulta cómo usamos estos datos en el{' '}
                    <a
                      className="font-semibold text-[#C2410C] underline"
                      href="/privacidad"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Aviso de privacidad
                    </a>.
                  </p>
                  <button className="primary-button" type="submit" disabled={busy}>
                    {busy
                      ? <LoaderCircle className="spin" aria-hidden="true" />
                      : <ShieldCheck aria-hidden="true" />}
                    {busy ? 'Enviando código…' : 'Verificar y obtener mi pase'}
                  </button>
                </form>
              )}
            </div>
          )}

          {error && (
            <p className="status-message status-error" role="alert">
              <AlertCircle aria-hidden="true" />{error}
            </p>
          )}
        </section>
      </main>
      <LegalFooter />
    </>
  );
}
