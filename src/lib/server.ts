import { createClient } from '@supabase/supabase-js';
import type { Currency, DeliveryRate, FxRates, Method, PricingSettings, QuoteLineInput } from './pricing';

/** Service-role client. Server only. Never import this from client components. */
export const db = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export async function loadSettings(): Promise<PricingSettings> {
  const s = db();
  const [{ data: ps }, { data: fx }, { data: cm }] = await Promise.all([
    s.from('pricing_settings').select('*').eq('id', 1).single(),
    s.from('fx_rates').select('*'),
    s.from('category_margins').select('*'),
  ]);
  if (!ps || !fx?.length) throw new Error('Pricing settings are not configured');
  const rates = Object.fromEntries(fx.map((r) => [r.currency, Number(r.ngn_per_unit)])) as FxRates;
  return {
    fx: rates,
    fxBufferBps: ps.fx_buffer_bps,
    defaultMarginBps: ps.default_margin_bps,
    categoryMarginBps: Object.fromEntries((cm ?? []).map((c) => [c.category, c.margin_bps])),
    deliveryMarginBps: ps.delivery_margin_bps,
    roundToKobo: ps.round_to_kobo,
    localFee: ps.local_fee,
    internationalFee: ps.international_fee,
  };
}

export async function loadRates(country: string, city: string, supplierIds: string[]): Promise<DeliveryRate[]> {
  const { data, error } = await db()
    .from('delivery_rates').select('*')
    .eq('country_code', country).eq('city', city).eq('active', true);
  if (error) throw error;
  // supplier-specific rate beats the platform default for the same method
  const byMethod = new Map<Method, DeliveryRate>();
  for (const r of (data ?? []).sort((a, b) => Number(!!a.supplier_id) - Number(!!b.supplier_id))) {
    if (r.supplier_id && !supplierIds.includes(r.supplier_id)) continue;
    byMethod.set(r.method, { method: r.method, costMinor: Number(r.cost_minor), currency: r.currency as Currency, minDays: r.min_days, maxDays: r.max_days });
  }
  return [...byMethod.values()];
}

export interface ResolvedLine extends QuoteLineInput { offerId: string; supplierId: string; name: string }

/** Re-checks deliverability from the database. The client's claim is never trusted. */
export async function resolveLines(items: { offerId: string; qty: number }[], country: string, city: string): Promise<ResolvedLine[]> {
  const s = db();
  const { data: ok, error } = await s.rpc('deliverable_offers', { p_country: country, p_city: city });
  if (error) throw error;
  const allowed = new Map((ok ?? []).map((o: any) => [o.offer_id, o]));
  const ids = items.map((i) => i.offerId);
  const { data: rows } = await s.from('supplier_offers').select('id, supplier_id, cost_minor, currency, products(id, name, category, perishable, same_day_capable, margin_bps_override)').in('id', ids);
  return items.map((i) => {
    const a: any = allowed.get(i.offerId);
    const r: any = rows?.find((x) => x.id === i.offerId);
    if (!a || !r) throw Object.assign(new Error('Item cannot be delivered to this destination'), { code: 'not_deliverable', offerId: i.offerId });
    return {
      offerId: i.offerId, supplierId: r.supplier_id, name: r.products.name, productId: r.products.id, category: r.products.category,
      qty: i.qty, supplierCostMinor: Number(r.cost_minor), supplierCurrency: r.currency as Currency,
      marginBpsOverride: r.products.margin_bps_override, perishable: r.products.perishable, sameDayCapable: r.products.same_day_capable,
    };
  });
}
