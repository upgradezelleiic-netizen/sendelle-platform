import type { SupplierAdapter, SupplierOrderPayload } from './dispatch';
import { needRef, recipientOf, splitName, businessEmail, readJson } from './shared';

/** BigBuy (European dropshipping wholesaler). Key: BIGBUY_API_KEY. BIGBUY_ENV=sandbox for test mode.
 * Product code: { "reference": "BigBuy SKU" }. Settings: { "carrier": "name of a BigBuy carrier", "contactEmail": "...", "language": "en" }
 * NOTE: BigBuy's documentation would not load for me, so this follows their published order shape from memory. Check one order in sandbox first. */
const host = () => (process.env.BIGBUY_ENV === 'sandbox' ? 'https://api.sandbox.bigbuy.eu' : 'https://api.bigbuy.eu');
export function buildBigbuyOrder(p: SupplierOrderPayload, config: any) {
  const r = recipientOf(p); const n = splitName(r.name);
  if (!config?.carrier) throw new Error('BigBuy supplier needs "carrier" in its API settings');
  const email = businessEmail(config); if (!email) throw new Error('BigBuy needs contactEmail in the supplier API settings');
  return { order: {
    internalReference: p.orderNumber, language: config.language || 'en', paymentMethod: config.paymentMethod || 'moneybox',
    carriers: [{ name: config.carrier }],
    shippingAddress: { firstName: n.first, lastName: n.last, country: r.country, postcode: r.postcode ?? '', town: r.city, address: r.address, phone: r.phone ?? '', email, comment: '' },
    products: p.items.map((i) => ({ reference: needRef(i, ['reference']).reference, quantity: i.qty })),
  } };
}
export const bigbuy: SupplierAdapter = {
  async submit(p, config) {
    const key = process.env.BIGBUY_API_KEY; if (!key) throw new Error('BIGBUY_API_KEY is not set');
    const res = await fetch(`${host()}/rest/order/create.json`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(buildBigbuyOrder(p, config)) });
    const j = await readJson(res);
    const id = j?.order_id ?? j?.id ?? j?.orders?.[0]?.id;
    if (!res.ok || !id) throw new Error(`BigBuy rejected the order (${res.status})`);
    return { externalRef: String(id) };
  },
};
