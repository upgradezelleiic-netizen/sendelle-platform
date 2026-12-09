import 'server-only';
import { availableMethods, deliveryPriceKobo, sellPriceKobo, type DeliveryRate, type Method, type PricingSettings, type QuoteLineInput } from './pricing';
import { SAMPLE_OFFERS, SAMPLE_RATES, SAMPLE_SETTINGS, sampleCost } from './sample';

/** Real data (Neon) when DATABASE_URL is set, sample data otherwise. */
export const usingDatabase = () => !!process.env.DATABASE_URL;

export interface Listed {
  offerId: string; name: string; category: string; description: string;
  unitKobo: number; perishable: boolean; sameDay: boolean;
  options: { method: Method; deliveryKobo: number; minDays: number; maxDays: number }[];
}
export interface ResolvedLine extends QuoteLineInput { offerId: string; supplierId: string; name: string }

export async function settings(): Promise<PricingSettings> {
  if (!usingDatabase()) return SAMPLE_SETTINGS;
  return (await import('./server')).loadSettings();
}
export async function rates(country: string, city: string, supplierIds: string[]): Promise<DeliveryRate[]> {
  if (!usingDatabase()) return SAMPLE_RATES[`${country}|${city}`] ?? [];
  return (await import('./server')).loadRates(country, city, supplierIds);
}

function sampleLine(id: string, qty: number, country: string): ResolvedLine | null {
  const o = SAMPLE_OFFERS.find((x) => x.id === id);
  if (!o || !o.countries.includes(country)) return null;
  const c = sampleCost(o, country);
  return { offerId: o.id, supplierId: c.supplierId, name: o.name, productId: o.id, category: o.category, qty, supplierCostMinor: c.costMinor, supplierCurrency: c.currency, perishable: o.perishable, sameDayCapable: o.sameDay };
}

/** Lines the destination can really receive. Throws not_deliverable for anything else. */
export async function resolve(items: { offerId: string; qty: number }[], country: string, city: string): Promise<ResolvedLine[]> {
  if (usingDatabase()) return (await import('./server')).resolveLines(items, country, city);
  const rs = SAMPLE_RATES[`${country}|${city}`] ?? [];
  return items.map((i) => {
    const l = sampleLine(i.offerId, i.qty, country);
    if (!l || !availableMethods([l], rs).length) throw Object.assign(new Error('Item cannot be delivered to this destination'), { code: 'not_deliverable', offerId: i.offerId });
    return l;
  });
}

function toListed(l: ResolvedLine, description: string, rs: DeliveryRate[], s: PricingSettings): Listed {
  return {
    offerId: l.offerId, name: l.name, category: l.category, description, perishable: l.perishable, sameDay: l.sameDayCapable,
    unitKobo: sellPriceKobo(l, s),
    options: availableMethods([l], rs).map((r) => ({ method: r.method, deliveryKobo: deliveryPriceKobo(r, s), minDays: r.minDays, maxDays: r.maxDays })),
  };
}

/** Only what can be delivered to this country and city. Nothing else is ever returned. */
export async function listDeliverable(country: string, city: string): Promise<Listed[]> {
  const s = await settings();
  if (!usingDatabase()) {
    const rs = SAMPLE_RATES[`${country}|${city}`] ?? [];
    return SAMPLE_OFFERS.flatMap((o) => {
      const l = sampleLine(o.id, 1, country);
      return l && availableMethods([l], rs).length ? [toListed(l, o.description, rs, s)] : [];
    });
  }
  const { query } = await import('./server');
  const ok = await query('select offer_id from deliverable_offers($1, $2)', [country, city]);
  if (!ok.length) return [];
  const lines = await resolve(ok.map((o: any) => ({ offerId: o.offer_id, qty: 1 })), country, city);
  const rs = await rates(country, city, [...new Set(lines.map((l) => l.supplierId))]);
  const prods = await query('select id, description from products where id = any($1::uuid[])', [lines.map((l) => l.productId)]);
  return lines.map((l) => toListed(l, prods.find((p) => p.id === l.productId)?.description ?? '', rs, s));
}

export async function getListed(offerId: string, country: string, city: string): Promise<Listed | null> {
  return (await listDeliverable(country, city)).find((x) => x.offerId === offerId) ?? null;
}
