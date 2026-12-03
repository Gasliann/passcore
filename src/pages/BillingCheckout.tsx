import { useState } from 'react';
import { AlertTriangle, Check, ChevronLeft, LoaderCircle, Sparkles } from 'lucide-react';
import { PaymentGatewaySelector, type PaymentMethod } from '../components/PaymentGatewaySelector';
import { featureFlags } from '../lib/features';
import {
  ANNUAL_COVERAGE_MONTHS,
  ANNUAL_PAID_MONTHS,
  getAnnualTotalMxn,
  PLAN_OPTIONS,
  type PlanId,
} from '../lib/plan-pricing';
import { useSearchParams } from 'react-router-dom';

export type { PlanId } from '../lib/plan-pricing';
export type BillingCycle = 'monthly' | 'annual';

interface BillingCheckoutProps {
  businessName: string;
  isRegistered: boolean;
  selectedPlan: PlanId;
  billingCycle: BillingCycle;
  onSelectPlan: (planId: PlanId) => void;
  onChangeBillingCycle: (cycle: BillingCycle) => void;
  onGoToOnboarding: () => void;
  onGoToDashboard: () => void;
  onStartCheckout: (provider: PaymentMethod) => void;
  checkoutBusy: boolean;
  checkoutError: string;
}

export function BillingCheckout({
  businessName,
  isRegistered,
  selectedPlan,
  billingCycle,
  onSelectPlan,
  onChangeBillingCycle,
  onGoToOnboarding,
  onGoToDashboard,
  onStartCheckout,
  checkoutBusy,
  checkoutError,
}: BillingCheckoutProps) {
  const [selectedProvider, setSelectedProvider] = useState<PaymentMethod>('mercadopago');
  const [searchParams] = useSearchParams();
  const checkoutResult = searchParams.get('checkout');
  const selected = PLAN_OPTIONS.find((plan) => plan.id === selectedPlan) ?? PLAN_OPTIONS[1];
  const totalPrice =
    billingCycle === 'annual'
      ? getAnnualTotalMxn(selected.monthlyPriceMxn)
      : selected.monthlyPriceMxn;

  return (
    <section className="screen">
      <button
        type="button"
        className="text-link"
        onClick={() => (isRegistered ? onGoToDashboard() : onGoToOnboarding())}
      >
        <ChevronLeft aria-hidden="true" />
        Volver
      </button>
      <div className="screen-heading">
        <span className="eyebrow">Planes</span>
        <h1>Un plan que se adapta a {businessName || 'tu negocio'}</h1>
        <p>
          {featureFlags.payments
            ? 'Elige tu plan y continúa con Mercado Pago o PayPal.'
            : 'Consulta los planes y precios. El pago todavía no está disponible.'}
        </p>
      </div>
      {checkoutResult === 'returned' && (
        <p className="status-message status-warning" role="status">
          <AlertTriangle aria-hidden="true" />
          La pasarela recibió tu respuesta. La suscripción se activa cuando el backend verifica la notificación de pago.
          Si no aparece activa enseguida, revisa el dashboard en unos momentos.
        </p>
      )}
      {checkoutResult === 'cancelled' && (
        <p className="status-message status-warning" role="status">
          <AlertTriangle aria-hidden="true" />
          Cancelaste el checkout. No se activó ningún cobro desde esta sesión.
        </p>
      )}

      <div className="billing-cycle" role="group" aria-label="Periodo de pago">
        <button
          type="button"
          aria-pressed={billingCycle === 'monthly'}
          onClick={() => onChangeBillingCycle('monthly')}
        >
          Mensual
        </button>
        <button
          type="button"
          aria-pressed={billingCycle === 'annual'}
          onClick={() => onChangeBillingCycle('annual')}
        >
          Anual <span className="discount-tag">2 meses gratis</span>
        </button>
      </div>
      {billingCycle === 'annual' && (
        <p className="muted-copy">
          Paga {ANNUAL_PAID_MONTHS} meses y disfruta {ANNUAL_COVERAGE_MONTHS} meses de servicio.
        </p>
      )}

      <div className="plans-grid">
        {PLAN_OPTIONS.map((plan) => {
          const annualTotal = getAnnualTotalMxn(plan.monthlyPriceMxn);
          const active = selectedPlan === plan.id;
          return (
            <label
              className={`plan-card${active ? ' plan-card-selected' : ''}`}
              key={plan.id}
            >
              <input
                className="plan-radio"
                type="radio"
                name="selected-plan"
                value={plan.id}
                checked={active}
                onChange={() => onSelectPlan(plan.id)}
              />
              <span className="plan-card-top">
                <span>
                  <strong>{plan.name}</strong>
                  {plan.recommended && <span className="recommended"><Sparkles aria-hidden="true" /> Recomendado</span>}
                </span>
                <span className="plan-select-icon" aria-hidden="true">{active && <Check />}</span>
              </span>
              <span className="plan-tagline">{plan.tagline}</span>
              <span className="plan-price">
                ${plan.monthlyPriceMxn.toLocaleString('es-MX')} <span>MXN / mes</span>
              </span>
              {billingCycle === 'annual' && (
                <span className="plan-annual-total">
                  ${annualTotal.toLocaleString('es-MX')} MXN por {ANNUAL_COVERAGE_MONTHS} meses
                </span>
              )}
              <span className="muted-copy">IVA incluido</span>
              <span className="plan-branch-count">{plan.maxBranchesLabel}</span>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}><Check aria-hidden="true" />{feature}</li>
                ))}
              </ul>
            </label>
          );
        })}
      </div>

      <div className="surface plan-summary">
        <div>
          <span className="eyebrow">Plan seleccionado</span>
          <h2>{selected.name}</h2>
          <p>
            ${totalPrice.toLocaleString('es-MX')} MXN
            {billingCycle === 'annual'
              ? ` al año (${ANNUAL_PAID_MONTHS} mensualidades)`
              : ' al mes'}
          </p>
        </div>
        {isRegistered && featureFlags.payments ? (
          <>
            <PaymentGatewaySelector
              selectedMethod={selectedProvider}
              totalCharge={totalPrice}
              planName={selected.name}
              onSelectMethod={setSelectedProvider}
            />
            {checkoutError && (
              <p className="status-message status-error" role="alert">
                <AlertTriangle aria-hidden="true" />{checkoutError}
              </p>
            )}
            <button
              className="primary-button"
              type="button"
              onClick={() => onStartCheckout(selectedProvider)}
              disabled={checkoutBusy}
            >
              {checkoutBusy && <LoaderCircle className="spin" aria-hidden="true" />}
              {checkoutBusy ? 'Preparando el pago…' : `Continuar con ${selectedProvider === 'paypal' ? 'PayPal' : 'Mercado Pago'}`}
            </button>
          </>
        ) : (
          <>
            <p className="status-message status-warning" role="status">
              <AlertTriangle aria-hidden="true" />
              <span>
                {!isRegistered
                  ? featureFlags.payments
                    ? 'Crea tu cuenta e inicia sesión para iniciar el pago. Las credenciales de las pasarelas deben configurarse en Supabase, nunca en el navegador.'
                    : 'Crea tu cuenta para guardar la configuración de tu negocio. El pago todavía no está disponible.'
                  : 'El checkout está preparado, pero sigue desactivado hasta configurar los secretos y desplegar las funciones de pago.'}
              </span>
            </p>
            <button
              className="primary-button"
              type="button"
              onClick={() => (isRegistered ? onGoToDashboard() : onGoToOnboarding())}
            >
              {isRegistered ? 'Volver a mi negocio' : 'Crear mi cuenta'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
