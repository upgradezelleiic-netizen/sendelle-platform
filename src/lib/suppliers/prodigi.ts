import type { SupplierAdapter, SupplierOrderPayload } from './dispatch';
import { needRef, recipientOf, readJson } from './shared';

/** Prodigi print API v4 (mugs, apparel, wall art). Key: PRODIGI_API_KEY. PRODIGI_ENV=sandbox for test mode.
 * Product code: { "sku": "...", "url": "https://public-print-file", "printArea": "default" }. Settings: { "shippingMethod": "Standard" } */
const host = () => (process.env.PRODIGI_ENV === 'sandbox' ? 'https://api.sandbox.prodigi.com' : 'https://api.prodigi.com');
const SHIPPING: Record<string, string> = { std: 'Standard', exp: 'Express', same: 'Overnight' };

export function buildProdigiOrder(p: SupplierOrderPayload, config: any) {
  const r = recipientOf(p);
  return {
    merchantReference: p.orderNumber,
    shippingMethod: config?.shippingMethod || SHIPPING[p.method] || 'Standard',
    recipient: { name: r.name, phoneNumber: r.phone ?? '', address: { line1: r.address, postalOrZipCode: r.postcode ?? '', countryCode: r.country, townOrCity: r.city, stateOrCounty: r.province ?? '' } },
    items: p.items.map((i) => { const ref = needRef(i, ['sku', 'url']); return { sku: ref.sku, copies: i.qty, sizing: ref.sizing ?? 'fillPrintArea', assets: [{ printArea: ref.printArea ?? 'default', url: ref.url }] }; }),
  };
}
export const prodigi: SupplierAdapter = {
  async submit(p, config) {
    const key = process.env.PRODIGI_API_KEY; if (!key) throw new Error('PRODIGI_API_KEY is not set');
    const res = await fetch(`${host()}/v4.0/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': key }, body: JSON.stringify(buildProdigiOrder(p, config)) });
    const j = await readJson(res);
    const id = j?.order?.id;
    if (!res.ok || !id || j.outcome === 'validationFailed') throw new Error(`Prodigi rejected the order (${j?.outcome ?? res.status})`);
    return { externalRef: String(id) };
  },
};
