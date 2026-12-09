/**
 * Deedee Gifts pricing engine.
 *
 * Rules:
 * - All money is integer minor units (kobo, cents, pence). No floats stored.
 * - Supplier costs arrive in the supplier's currency and are converted to NGN kobo
 *   with the admin-controlled rate (NGN per 1 major unit of the source currency).
 * - Selling price = converted cost + margin, rounded UP to the rounding step.
 * - Delivery price = converted delivery cost + delivery margin, rounded UP.
 * - The payment processor fee is grossed up so that, after the fee, Deedee Gifts still
 *   receives items + delivery. The customer sees one total, charged in NGN.
 * - Anything that cannot be priced or delivered throws. We never guess a price.
 */

export type Currency = 'NGN' | 'USD' | 'GBP' | 'EUR' | 'CAD' | 'AED';
export type Method = 'std' | 'exp' | 'same';

/** NGN per 1 major unit. NGN itself must be 1. */
export type FxRates = Record<Currency, number>;

export interface FeeConfig {
  /** percentage in basis points, e.g. 150 = 1.5% */
  pctBps: number;
  /** flat fee in kobo, added when the total is at or above flatWaiveBelowKobo */
  flatKobo: number;
  flatWaiveBelowKobo: number;
  capKobo: number;
}

export interface PricingSettings {
  fx: FxRates;
  /** buffer added to every conversion to absorb rate movement, basis points */
  fxBufferBps: number;
  defaultMarginBps: number;
  categoryMarginBps: Record<string, number>;
  deliveryMarginBps: number;
  /** round selling prices up to this many kobo (10000 = N100) */
  roundToKobo: number;
  localFee: FeeConfig;
  internationalFee: FeeConfig;
}

export interface QuoteLineInput {
  productId: string;
  category: string;
  qty: number;
  supplierCostMinor: number;
  supplierCurrency: Currency;
  /** per-product override, basis points */
  marginBpsOverride?: number | null;
  perishable: boolean;
  sameDayCapable: boolean;
}

export interface DeliveryRate {
  method: Method;
  costMinor: number;
  currency: Currency;
  minDays: number;
  maxDays: number;
}

export interface QuoteInput {
  lines: QuoteLineInput[];
  /** all active rates for the destination country and city */
  rates: DeliveryRate[];
  method: Method;
  payer: 'local' | 'international';
  settings: PricingSettings;
}

export interface QuoteLineResult {
  productId: string;
  qty: number;
  unitSellKobo: number;
  unitCostKobo: number;
  lineSellKobo: number;
}

export interface Quote {
  currency: 'NGN';
  lines: QuoteLineResult[];
  itemsKobo: number;
  deliveryKobo: number;
  deliveryCostKobo: number;
  paymentFeeKobo: number;
  totalKobo: number;
  /** total minus payment fee minus all supplier costs */
  profitKobo: number;
  method: Method;
  eta: { minDays: number; maxDays: number };
  fxSnapshot: FxRates;
}

export class PricingError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'PricingError';
  }
}

const BPS = 10000;

export function assertInt(n: number, label: string): void {
  if (!Number.isInteger(n) || n < 0) throw new PricingError('bad_amount', `${label} must be a non-negative integer`);
}

export function ceilTo(n: number, step: number): number {
  if (step <= 1) return Math.ceil(n);
  return Math.floor((n + step - 1) / step) * step;
}

/** Convert supplier minor units to NGN kobo, applying the admin FX buffer. */
export function toKobo(minor: number, currency: Currency, s: PricingSettings): number {
  assertInt(minor, 'amount');
  const rate = s.fx[currency];
  if (!rate || rate <= 0) throw new PricingError('no_fx', `No exchange rate for ${currency}`);
  if (s.fx.NGN !== 1) throw new PricingError('bad_fx', 'NGN rate must be 1');
  if (currency === 'NGN') return minor;
  // both currencies have 100 minor units, so minor * (NGN per major) = kobo
  return Math.ceil((minor * rate * (BPS + s.fxBufferBps)) / BPS);
}

export function withMargin(kobo: number, marginBps: number, roundTo: number): number {
  if (marginBps < 0) throw new PricingError('bad_margin', 'Margin cannot be negative');
  return ceilTo(Math.ceil((kobo * (BPS + marginBps)) / BPS), roundTo);
}

export function paymentFee(totalKobo: number, f: FeeConfig): number {
  const pct = Math.ceil((totalKobo * f.pctBps) / BPS);
  const flat = totalKobo >= f.flatWaiveBelowKobo ? f.flatKobo : 0;
  return Math.min(pct + flat, f.capKobo);
}

/** Smallest whole-naira total T such that T minus fee(T) is at least netKobo. */
export function grossUp(netKobo: number, f: FeeConfig): number {
  assertInt(netKobo, 'net');
  const valid = (t: number) => t - paymentFee(t, f) >= netKobo;
  const candidates = [
    Math.ceil((netKobo * BPS) / (BPS - f.pctBps)),
    Math.ceil(((netKobo + f.flatKobo) * BPS) / (BPS - f.pctBps)),
    netKobo + f.capKobo,
  ].map((t) => ceilTo(t, 100));
  let best = Infinity;
  for (let c of candidates) {
    for (let i = 0; i < 200 && !valid(c); i++) c += 100;
    if (valid(c) && c < best) best = c;
  }
  // step down while a smaller whole-naira total is still valid
  while (best - 100 >= netKobo && valid(best - 100)) best -= 100;
  if (!Number.isFinite(best)) throw new PricingError('gross_up', 'Could not compute total');
  return best;
}

/** Delivery methods that can carry every line. Empty means the order cannot ship there. */
export function availableMethods(lines: Pick<QuoteLineInput, 'perishable' | 'sameDayCapable'>[], rates: DeliveryRate[]): DeliveryRate[] {
  if (!lines.length) return [];
  return rates.filter((r) => {
    if (r.method === 'std' && lines.some((l) => l.perishable)) return false;
    if (r.method === 'same' && !lines.every((l) => l.sameDayCapable)) return false;
    return true;
  });
}

export function quoteOrder(input: QuoteInput): Quote {
  const { lines, rates, method, settings: s } = input;
  if (!lines.length) throw new PricingError('empty', 'No items to quote');
  const usable = availableMethods(lines, rates);
  const rate = usable.find((r) => r.method === method);
  if (!rate) throw new PricingError('not_deliverable', `Delivery method ${method} is not available for this order and destination`);

  let itemsKobo = 0;
  let costKobo = 0;
  const out: QuoteLineResult[] = lines.map((l) => {
    assertInt(l.qty, 'qty');
    if (l.qty < 1) throw new PricingError('bad_qty', 'Quantity must be at least 1');
    const unitCost = toKobo(l.supplierCostMinor, l.supplierCurrency, s);
    const bps = l.marginBpsOverride ?? s.categoryMarginBps[l.category] ?? s.defaultMarginBps;
    const unitSell = withMargin(unitCost, bps, s.roundToKobo);
    itemsKobo += unitSell * l.qty;
    costKobo += unitCost * l.qty;
    return { productId: l.productId, qty: l.qty, unitSellKobo: unitSell, unitCostKobo: unitCost, lineSellKobo: unitSell * l.qty };
  });

  const deliveryCostKobo = toKobo(rate.costMinor, rate.currency, s);
  const deliveryKobo = withMargin(deliveryCostKobo, s.deliveryMarginBps, s.roundToKobo);
  const net = itemsKobo + deliveryKobo;
  const fee = input.payer === 'international' ? s.internationalFee : s.localFee;
  const totalKobo = grossUp(net, fee);
  const paymentFeeKobo = paymentFee(totalKobo, fee);

  return {
    currency: 'NGN',
    lines: out,
    itemsKobo,
    deliveryKobo,
    deliveryCostKobo,
    paymentFeeKobo,
    totalKobo,
    profitKobo: totalKobo - paymentFeeKobo - costKobo - deliveryCostKobo,
    method,
    eta: { minDays: rate.minDays, maxDays: rate.maxDays },
    fxSnapshot: { ...s.fx },
  };
}

/** Display only. Never used to charge. */
export function displayAmount(kobo: number, currency: Currency, fx: FxRates): number {
  if (currency === 'NGN') return kobo;
  return Math.round(kobo / fx[currency]);
}

/** Price of one unit as shown in the shop. Same maths as quoteOrder, so shop and checkout always agree. */
export function sellPriceKobo(l: Pick<QuoteLineInput, 'category' | 'supplierCostMinor' | 'supplierCurrency' | 'marginBpsOverride'>, s: PricingSettings): number {
  const cost = toKobo(l.supplierCostMinor, l.supplierCurrency, s);
  return withMargin(cost, l.marginBpsOverride ?? s.categoryMarginBps[l.category] ?? s.defaultMarginBps, s.roundToKobo);
}

/** Customer price of one delivery option. */
export function deliveryPriceKobo(r: DeliveryRate, s: PricingSettings): number {
  return withMargin(toKobo(r.costMinor, r.currency, s), s.deliveryMarginBps, s.roundToKobo);
}
