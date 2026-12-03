import { AlertTriangle, Check, ChevronLeft, Sparkles } from 'lucide-react';
import { featureFlags } from '../lib/features';

export type PlanId = 'starter' | 'growth' | 'pro';
export type BillingCycle = 'monthly' | 'annual';

export interface PlanOption {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyPriceMxn: number;
  annualMonthlyPriceMxn: number;
  maxBranchesLabel: string;
  features: string[];
  recommended?: boolean;
}

const PLANS: PlanOption[] = [
  {
    id: 'starter',
    name: 'Emprendedor',
    tagline: 'Para empezar con una sucursal.',
    monthlyPriceMxn: 299,
    annualMonthlyPriceMxn: 239,
    maxBranchesLabel: '1 sucursal',
    features: ['Tarjeta personalizable', 'Sellos y recompensas', 'Panel del negocio'],
  },
  {
    id: 'growth',
    name: 'Crecimiento',
    tagline: 'Para negocios con más visitas y sucursales.',
    monthlyPriceMxn: 599,
    annualMonthlyPriceMxn: 479,
    maxBranchesLabel: 'Hasta 3 sucursales',
    features: ['Todo lo de Emprendedor', 'Sucursales sincronizadas', 'Métricas de fidelidad'],
    recommended: true,
  },
  {
    id: 'pro',
    name: 'Multi-sucursal',
    tagline: 'Para marcas que están creciendo.',
    monthlyPriceMxn: 1199,
    annualMonthlyPriceMxn: 959,
    maxBranchesLabel: 'Sucursales ilimitadas',
    features: ['Todo lo de Crecimiento', 'Campañas ilimitadas', 'Reportes de operación'],
  },
];

interface BillingCheckoutProps {
  businessName: string;
  isRegistered: boolean;
  selectedPlan: PlanId;
  billingCycle: BillingCycle;
  onSelectPlan: (planId: PlanId) => void;
  onChangeBillingCycle: (cycle: BillingCycle) => void;
  onGoToOnboarding: () => void;
  onGoToDashboard: () => void;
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
}: BillingCheckoutProps) {
  const selected = PLANS.find((plan) => plan.id === selectedPlan) ?? PLANS[1];
  const monthlyPrice =
    billingCycle === 'annual'
      ? selected.annualMonthlyPriceMxn
      : selected.monthlyPriceMxn;
  const totalPrice =
    billingCycle === 'annual' ? monthlyPrice * 12 : monthlyPrice;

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
          Anual <span className="discount-tag">Ahorra 20%</span>
        </button>
      </div>

      <div className="plans-grid">
        {PLANS.map((plan) => {
          const price =
            billingCycle === 'annual'
              ? plan.annualMonthlyPriceMxn
              : plan.monthlyPriceMxn;
          const annualTotal = price * 12;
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
                ${price.toLocaleString('es-MX')} <span>MXN / mes</span>
              </span>
              {billingCycle === 'annual' && (
                <span className="plan-annual-total">
                  ${annualTotal.toLocaleString('es-MX')} MXN al año
                </span>
              )}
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
            {billingCycle === 'annual' ? ' al año' : ' al mes'}
          </p>
        </div>
        <p className="status-message status-warning" role="status">
          <AlertTriangle aria-hidden="true" />
          <span>
            {featureFlags.payments
              ? 'La pasarela está habilitada, pero no se ha iniciado un cobro desde esta pantalla.'
              : 'El cobro con Mercado Pago o PayPal aún no está conectado. No ingreses datos de pago: este plan seguirá pendiente.'}
          </span>
        </p>
        <button
          className="primary-button"
          type="button"
          onClick={() => (isRegistered ? onGoToDashboard() : onGoToOnboarding())}
        >
          {isRegistered ? 'Volver a mi negocio' : 'Crear mi cuenta'}
        </button>
      </div>
    </section>
  );
}
