import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Building2, CircleCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getUserFacingError } from '../lib/errors';

export interface OnboardingPayload {
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerPassword: string;
  businessName: string;
  businessCategory: string;
  branchName: string;
  cityState: string;
  maxStamps: number;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  acceptedTerms: boolean;
}

interface BusinessOnboardingProps {
  onComplete: (data: OnboardingPayload) => Promise<void>;
  onBackToLanding: () => void;
  initialValues?: Pick<
    OnboardingPayload,
    | 'businessName'
    | 'branchName'
    | 'maxStamps'
    | 'rewardTitle'
    | 'midpointRewardEnabled'
    | 'midpointRewardTitle'
  >;
}

export function BusinessOnboarding({
  onComplete,
  onBackToLanding,
  initialValues,
}: BusinessOnboardingProps) {
  const [values, setValues] = useState({
    ownerName: '',
    ownerEmail: '',
    ownerPhone: '',
    ownerPassword: '',
    confirmPassword: '',
    businessName: initialValues?.businessName ?? '',
    businessCategory: 'Cafetería',
    branchName: initialValues?.branchName ?? '',
    cityState: '',
    maxStamps: initialValues?.maxStamps ?? 10,
    rewardTitle: initialValues?.rewardTitle ?? '',
    midpointRewardEnabled: initialValues?.midpointRewardEnabled ?? false,
    midpointRewardTitle: initialValues?.midpointRewardTitle ?? '',
    acceptedTerms: false,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousStepRef = useRef(step);

  useEffect(() => {
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;
    stepHeadingRef.current?.focus();
  }, [step]);

  const update = <Key extends keyof typeof values>(
    key: Key,
    value: (typeof values)[Key]
  ) => setValues((current) => ({ ...current, [key]: value }));

  const advanceStep = () => {
    setError('');
    if (!formRef.current?.reportValidity()) return;
    if (step === 0 && values.ownerPassword !== values.confirmPassword) {
      setError('Las contraseñas no coinciden. Revísalas e inténtalo de nuevo.');
      return;
    }
    setStep((current) => Math.min(current + 1, 2));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (step < 2) {
      advanceStep();
      return;
    }

    if (values.ownerName.trim().length < 2 || values.businessName.trim().length < 2) {
      setError('Completa tu nombre y el nombre del negocio para continuar.');
      return;
    }
    if (values.ownerPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (values.ownerPassword !== values.confirmPassword) {
      setError('Las contraseñas no coinciden. Revísalas e inténtalo de nuevo.');
      return;
    }
    if (!values.acceptedTerms) {
      setError('Acepta los términos y la política de privacidad para crear la cuenta.');
      return;
    }

    setBusy(true);
    try {
      await onComplete({
        ...values,
        ownerName: values.ownerName.trim(),
        ownerEmail: values.ownerEmail.trim().toLowerCase(),
        ownerPhone: values.ownerPhone.trim(),
        businessName: values.businessName.trim(),
        branchName: values.branchName.trim(),
        cityState: values.cityState.trim(),
        rewardTitle: values.rewardTitle.trim() || '1 producto gratis',
        midpointRewardTitle: values.midpointRewardTitle.trim(),
      });
    } catch (reason) {
      setError(getUserFacingError(reason, 'crear tu cuenta'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="screen">
      <button type="button" className="text-link" onClick={onBackToLanding}>
        <ArrowLeft aria-hidden="true" />
        Volver
      </button>
      <div className="screen-heading">
        <span className="eyebrow">Registro del negocio</span>
        <h1>Crea tu cuenta y tu primera tarjeta</h1>
        <p>Te guiaremos por los datos de tu cuenta, negocio y recompensa.</p>
      </div>

      <form ref={formRef} className="surface form-stack" onSubmit={handleSubmit}>
        <p className="form-footnote" aria-live="polite">
          Paso {step + 1} de 3
        </p>
        <ol className="grid grid-cols-3 gap-2" aria-label="Progreso del registro">
          {['Tu cuenta', 'Tu negocio', 'Tu recompensa'].map((label, index) => (
            <li
              key={label}
              aria-current={step === index ? 'step' : undefined}
              className={`rounded-[8px] border p-3 text-center text-sm font-semibold ${
                step === index
                  ? 'border-[#16181D] bg-[#16181D] text-white'
                  : 'border-[#DEDDD8] bg-white text-[#565B66]'
              }`}
            >
              <span className="sr-only">Paso {index + 1}: </span>{label}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <div className="section-title">
              <UserRound aria-hidden="true" />
              <h2 ref={stepHeadingRef} tabIndex={-1}>Tu cuenta</h2>
            </div>
            <div className="form-grid">
              <label className="form-field">
                <span>Nombre de la persona responsable</span>
                <input
                  autoComplete="name"
                  required
                  value={values.ownerName}
                  onChange={(event) => update('ownerName', event.target.value)}
                  placeholder="Ej. Ana López"
                />
              </label>
              <label className="form-field">
                <span>Correo electrónico</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={values.ownerEmail}
                  onChange={(event) => update('ownerEmail', event.target.value)}
                  placeholder="ana@tunegocio.com"
                />
              </label>
              <label className="form-field">
                <span>Teléfono</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  required
                  value={values.ownerPhone}
                  onChange={(event) => update('ownerPhone', event.target.value)}
                  placeholder="Tu teléfono de contacto"
                />
              </label>
              <label className="form-field">
                <span>Contraseña (mínimo 8 caracteres)</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={values.ownerPassword}
                  onChange={(event) => update('ownerPassword', event.target.value)}
                />
              </label>
              <label className="form-field">
                <span>Confirma la contraseña</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={values.confirmPassword}
                  onChange={(event) => update('confirmPassword', event.target.value)}
                />
              </label>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="section-title">
              <Building2 aria-hidden="true" />
              <h2 ref={stepHeadingRef} tabIndex={-1}>Tu negocio</h2>
            </div>
            <div className="form-grid">
              <label className="form-field">
                <span>Nombre del negocio</span>
                <input
                  required
                  autoComplete="organization"
                  value={values.businessName}
                  onChange={(event) => update('businessName', event.target.value)}
                  placeholder="Ej. Café del Centro"
                />
              </label>
              <label className="form-field">
                <span>Tipo de negocio</span>
                <select
                  value={values.businessCategory}
                  onChange={(event) => update('businessCategory', event.target.value)}
                >
                  <option>Cafetería</option>
                  <option>Panadería o repostería</option>
                  <option>Restaurante o comida</option>
                  <option>Tienda o comercio</option>
                  <option>Otro</option>
                </select>
              </label>
              <label className="form-field">
                <span>Nombre de la primera sucursal</span>
                <input
                  required
                  value={values.branchName}
                  onChange={(event) => update('branchName', event.target.value)}
                  placeholder="Ej. Sucursal Centro"
                />
              </label>
              <label className="form-field">
                <span>Ciudad y estado</span>
                <input
                  required
                  autoComplete="address-level2"
                  value={values.cityState}
                  onChange={(event) => update('cityState', event.target.value)}
                  placeholder="Ej. Guasave, Sinaloa"
                />
              </label>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="section-title">
              <CircleCheck aria-hidden="true" />
              <h2 ref={stepHeadingRef} tabIndex={-1}>Tu primera recompensa</h2>
            </div>
            <div className="form-grid">
              <label className="form-field">
                <span>Sellos para completar la tarjeta</span>
                <select
                  value={values.maxStamps}
                  onChange={(event) => update('maxStamps', Number(event.target.value))}
                >
                  {[5, 6, 8, 10, 12, 15].map((count) => (
                    <option key={count} value={count}>{count} sellos</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>Recompensa final (opcional)</span>
                <input
                  value={values.rewardTitle}
                  onChange={(event) => update('rewardTitle', event.target.value)}
                  placeholder="Ej. Una bebida gratis"
                />
              </label>
            </div>
            <label className="check-field">
              <input
                type="checkbox"
                checked={values.midpointRewardEnabled}
                onChange={(event) => update('midpointRewardEnabled', event.target.checked)}
              />
              <span>También quiero ofrecer una recompensa intermedia</span>
            </label>
            {values.midpointRewardEnabled && (
              <label className="form-field">
                <span>Recompensa intermedia</span>
                <input
                  required
                  value={values.midpointRewardTitle}
                  onChange={(event) => update('midpointRewardTitle', event.target.value)}
                  placeholder="Ej. Un extra sin costo"
                />
              </label>
            )}
            <label className="check-field">
              <input
                type="checkbox"
                checked={values.acceptedTerms}
                onChange={(event) => update('acceptedTerms', event.target.checked)}
              />
              <span>Acepto los términos y el aviso de privacidad de PassCore.</span>
            </label>
            <p className="form-footnote legal-consent-links">
              Lee los documentos antes de aceptar:
              {' '}
              <Link to="/terminos" target="_blank" rel="noopener noreferrer">
                Términos y condiciones
              </Link>
              <span aria-hidden="true"> · </span>
              <Link to="/privacidad" target="_blank" rel="noopener noreferrer">
                Aviso de privacidad
              </Link>
            </p>
          </>
        )}
        {error && (
          <p className="status-message status-error" role="alert">
            <AlertCircle aria-hidden="true" />{error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {step > 0 && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setError('');
                setStep((current) => Math.max(current - 1, 0));
              }}
            >
              <ArrowLeft aria-hidden="true" /> Anterior
            </button>
          )}
          {step < 2 ? (
            <button className="primary-button" type="button" onClick={advanceStep}>
              Continuar <ArrowRight aria-hidden="true" />
            </button>
          ) : (
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? 'Creando tu cuenta…' : 'Crear cuenta y diseñar tarjeta'}
              {!busy && <ArrowRight aria-hidden="true" />}
            </button>
          )}
        </div>
        {step === 0 && (
          <p className="form-footnote">
            ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
          </p>
        )}
      </form>
    </section>
  );
}
