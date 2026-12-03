export const ANNUAL_PAID_MONTHS = 10;
export const ANNUAL_COVERAGE_MONTHS = 12;

export const PLAN_OPTIONS = [
  {
    id: 'starter',
    name: 'Emprendedor',
    tagline: 'Para empezar con una sucursal.',
    monthlyPriceMxn: 350,
    maxBranchesLabel: '1 sucursal',
    features: ['Tarjeta personalizable', 'Sellos y recompensas', 'Promociones para tus clientes', 'Panel del negocio'],
    recommended: false,
  },
  {
    id: 'growth',
    name: 'Crecimiento',
    tagline: 'Para negocios con más visitas y sucursales.',
    monthlyPriceMxn: 900,
    maxBranchesLabel: 'Hasta 3 sucursales',
    features: ['Todo lo de Emprendedor', 'Sucursales sincronizadas', 'Métricas de fidelidad', 'Promociones para tus clientes'],
    recommended: true,
  },
  {
    id: 'pro',
    name: 'Multi-sucursal',
    tagline: 'Para marcas que están creciendo.',
    monthlyPriceMxn: 1100,
    maxBranchesLabel: 'Sucursales ilimitadas',
    features: ['Todo lo de Crecimiento', 'Reportes de operación', 'Promociones para tus clientes'],
    recommended: false,
  },
] as const;

export type PlanId = (typeof PLAN_OPTIONS)[number]['id'];

export function getAnnualTotalMxn(monthlyPriceMxn: number) {
  return monthlyPriceMxn * ANNUAL_PAID_MONTHS;
}
