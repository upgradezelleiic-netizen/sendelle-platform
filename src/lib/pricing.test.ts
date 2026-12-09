import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteOrder, grossUp, paymentFee, toKobo, withMargin, availableMethods, PricingError, type PricingSettings, type QuoteLineInput, type DeliveryRate } from './pricing.ts';

const settings: PricingSettings = {
  fx: { NGN: 1, USD: 1550, GBP: 1960, EUR: 1680, CAD: 1130, AED: 422 },
  fxBufferBps: 0,
  defaultMarginBps: 3000,
  categoryMarginBps: { luxury: 2000 },
  deliveryMarginBps: 1500,
  roundToKobo: 10000,
  localFee: { pctBps: 150, flatKobo: 10000, flatWaiveBelowKobo: 250000, capKobo: 200000 },
  internationalFee: { pctBps: 390, flatKobo: 0, flatWaiveBelowKobo: 0, capKobo: 100000000 },
};
const line = (o: Partial<QuoteLineInput> = {}): QuoteLineInput => ({
  productId: 'p1', category: 'chocolates', qty: 1, supplierCostMinor: 2000, supplierCurrency: 'GBP',
  perishable: false, sameDayCapable: false, ...o,
});
const rates: DeliveryRate[] = [
  { method: 'std', costMinor: 900, currency: 'GBP', minDays: 2, maxDays: 3 },
  { method: 'exp', costMinor: 1800, currency: 'GBP', minDays: 1, maxDays: 2 },
];

test('converts supplier currency to kobo with the admin rate', () => {
  assert.equal(toKobo(2000, 'GBP', settings), 3_920_000); // GBP 20.00 at N1,960 = N39,200.00
  assert.equal(toKobo(5000000, 'NGN', settings), 5000000);
});

test('FX buffer raises the converted cost', () => {
  assert.equal(toKobo(2000, 'GBP', { ...settings, fxBufferBps: 200 }), 3_998_400);
});

test('margin rounds up to the next N100', () => {
  assert.equal(withMargin(3_920_000, 3000, 10000), 5_100_000); // 39,200 * 1.3 = 50,960 -> 51,000
});

test('missing exchange rate throws instead of guessing', () => {
  const bad = { ...settings, fx: { ...settings.fx, GBP: 0 } };
  assert.throws(() => toKobo(100, 'GBP', bad), (e: unknown) => e instanceof PricingError && e.code === 'no_fx');
});

test('gross-up always covers the processor fee and is minimal', () => {
  for (const f of [settings.localFee, settings.internationalFee]) {
    for (let net = 0; net <= 60_000_000; net += 137_700) {
      const t = grossUp(net, f);
      assert.ok(t - paymentFee(t, f) >= net, `net ${net} total ${t}`);
      assert.ok(t - 100 < net || t - 100 - paymentFee(t - 100, f) < net, `not minimal for ${net}`);
      assert.equal(t % 100, 0);
    }
  }
});

test('flat fee is waived below the threshold and capped above', () => {
  const f = settings.localFee;
  assert.equal(paymentFee(249_900, f), Math.ceil(249_900 * 0.015));
  assert.equal(paymentFee(250_000, f), Math.ceil(250_000 * 0.015) + 10_000);
  assert.equal(paymentFee(900_000_000, f), f.capKobo);
});

test('quote is internally consistent and profit is positive', () => {
  const q = quoteOrder({ lines: [line({ qty: 2 })], rates, method: 'std', payer: 'local', settings });
  assert.equal(q.currency, 'NGN');
  assert.equal(q.itemsKobo, q.lines[0].lineSellKobo);
  assert.equal(q.deliveryCostKobo, toKobo(900, 'GBP', settings));
  assert.ok(q.totalKobo - q.paymentFeeKobo >= q.itemsKobo + q.deliveryKobo);
  assert.ok(q.profitKobo > 0);
  assert.deepEqual(q.fxSnapshot, settings.fx);
});

test('international cards cost the customer more than local cards', () => {
  const a = quoteOrder({ lines: [line()], rates, method: 'std', payer: 'local', settings });
  const b = quoteOrder({ lines: [line()], rates, method: 'std', payer: 'international', settings });
  assert.ok(b.totalKobo > a.totalKobo);
});

test('category margin overrides default and product override wins', () => {
  const d = quoteOrder({ lines: [line()], rates, method: 'std', payer: 'local', settings }).lines[0].unitSellKobo;
  const c = quoteOrder({ lines: [line({ category: 'luxury' })], rates, method: 'std', payer: 'local', settings }).lines[0].unitSellKobo;
  const p = quoteOrder({ lines: [line({ category: 'luxury', marginBpsOverride: 5000 })], rates, method: 'std', payer: 'local', settings }).lines[0].unitSellKobo;
  assert.ok(c < d && p > d);
});

test('perishable items cannot go standard delivery', () => {
  assert.deepEqual(availableMethods([line({ perishable: true })], rates).map((r) => r.method), ['exp']);
  assert.throws(() => quoteOrder({ lines: [line({ perishable: true })], rates, method: 'std', payer: 'local', settings }), (e: unknown) => e instanceof PricingError && e.code === 'not_deliverable');
});

test('same day needs every item to be same-day capable', () => {
  const r = [...rates, { method: 'same' as const, costMinor: 2400, currency: 'GBP' as const, minDays: 0, maxDays: 0 }];
  assert.ok(availableMethods([line({ sameDayCapable: true })], r).some((x) => x.method === 'same'));
  assert.ok(!availableMethods([line({ sameDayCapable: true }), line({ productId: 'p2' })], r).some((x) => x.method === 'same'));
});

test('no delivery rate for the city means no quote', () => {
  assert.throws(() => quoteOrder({ lines: [line()], rates: [], method: 'std', payer: 'local', settings }), (e: unknown) => e instanceof PricingError);
});
