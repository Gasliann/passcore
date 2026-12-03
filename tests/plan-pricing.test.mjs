import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANNUAL_COVERAGE_MONTHS,
  ANNUAL_PAID_MONTHS,
  getAnnualTotalMxn,
  PLAN_OPTIONS,
} from '../src/lib/plan-pricing.ts';

test('plan prices and branch limits match the published tiers', () => {
  assert.deepEqual(
    PLAN_OPTIONS.map(({ id, monthlyPriceMxn, maxBranchesLabel }) => ({
      id,
      monthlyPriceMxn,
      maxBranchesLabel,
    })),
    [
      { id: 'starter', monthlyPriceMxn: 350, maxBranchesLabel: '1 sucursal' },
      { id: 'growth', monthlyPriceMxn: 900, maxBranchesLabel: 'Hasta 3 sucursales' },
      { id: 'pro', monthlyPriceMxn: 1100, maxBranchesLabel: 'Sucursales ilimitadas' },
    ],
  );
});

test('annual checkout charges ten months for twelve months of service', () => {
  assert.equal(ANNUAL_PAID_MONTHS, 10);
  assert.equal(ANNUAL_COVERAGE_MONTHS, 12);
  assert.deepEqual(
    PLAN_OPTIONS.map((plan) => getAnnualTotalMxn(plan.monthlyPriceMxn)),
    [3500, 9000, 11000],
  );
});

test('promotions are included in every plan', () => {
  for (const plan of PLAN_OPTIONS) {
    assert.ok(plan.features.some((feature) => feature.includes('Promociones')));
  }
});
