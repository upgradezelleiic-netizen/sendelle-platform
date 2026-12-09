import { neon } from '@neondatabase/serverless';
import type { Currency, DeliveryRate, FxRates, Method, PricingSettings, QuoteLineInput } from './pricing';

/** Neon Postgres over HTTP. Server only. Never import this from client components. */
export const query = <T = any>(text: string, params: unknown[] = []): Promise<T[]> =>
  neon(process.env.DATABASE_URL!).query(text, params) as Promise<T[]>;

export async function loadSettings(): Promise<PricingSettings> {
  const [[ps], fx, cm] = await Promise.all([
    query('select * from pricing_settings where id = 1'),
    query('select currency, ngn_per_unit from fx_rates'),
    query('select category, margin_bps from category_margins'),
  ]);
  if (!ps || !fx.length) throw new Error('Pricing settings are not configured');
  const rates = Object.fromEntries(fx.map((r) => [String(r.currency).trim(), Number(r.ngn_per_unit)])) as FxRates;
  return {
    fx: rates,
    fxBufferBps: ps.fx_buffer_bps,
    defaultMarginBps: ps.default_margin_bps,
    categoryMarginBps: Object.fromEntries(cm.map((c) => [c.category, c.margin_bps])),
    deliveryMarginBps: ps.delivery_margin_bps,
    roundToKobo: ps.round_to_kobo,
    localFee: ps.local_fee,
    internationalFee: ps.international_fee,
  };
}

export async function loadRates(country: string, city: string, supplierIds: string[]): Promise<DeliveryRate[]> {
  const data = await query('select * from delivery_rates where country_code = $1 and city = $2 and active', [country, city]);
  // supplier-specific rate beats the platform default for the same method
  const byMethod = new Map<Method, DeliveryRate>();
  for (const r of data.sort((a, b) => Number(!!a.supplier_id) - Number(!!b.supplier_id))) {
    if (r.supplier_id && !supplierIds.includes(r.supplier_id)) continue;
    byMethod.set(r.method, { method: r.method, costMinor: Number(r.cost_minor), currency: String(r.currency).trim() as Currency, minDays: r.min_days, maxDays: r.max_days });
  }
  return [...byMethod.values()];
}

export interface ResolvedLine extends QuoteLineInput { offerId: string; supplierId: string; name: string }

/** Re-checks deliverability from the database. The client's claim is never trusted. */
export async function resolveLines(items: { offerId: string; qty: number }[], country: string, city: string): Promise<ResolvedLine[]> {
  const ok = await query('select * from deliverable_offers($1, $2)', [country, city]);
  const allowed = new Map(ok.map((o) => [o.offer_id, o]));
  const ids = items.map((i) => i.offerId);
  const rows = await query(
    `select so.id, so.supplier_id, so.cost_minor, so.currency, p.id as pid, p.name, p.category, p.perishable, p.same_day_capable, p.margin_bps_override
     from supplier_offers so join products p on p.id = so.product_id where so.id = any($1::uuid[])`, [ids]);
  return items.map((i) => {
    const a = allowed.get(i.offerId);
    const r = rows.find((x) => x.id === i.offerId);
    if (!a || !r) throw Object.assign(new Error('Item cannot be delivered to this destination'), { code: 'not_deliverable', offerId: i.offerId });
    return {
      offerId: i.offerId, supplierId: r.supplier_id, name: r.name, productId: r.pid, category: r.category,
      qty: i.qty, supplierCostMinor: Number(r.cost_minor), supplierCurrency: String(r.currency).trim() as Currency,
      marginBpsOverride: r.margin_bps_override, perishable: r.perishable, sameDayCapable: r.same_day_capable,
    };
  });
}
