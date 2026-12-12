import type { SupplierAdapter, SupplierOrderPayload } from './dispatch';
import { needRef, recipientOf, splitName, businessEmail, readJson } from './shared';

/** Gelato order API v4 (locally printed mugs, apparel, posters). Key: GELATO_API_KEY.
 * Product code: { "productUid": "...", "fileUrl": "https://public-print-file" }. Settings: { "currency": "USD", "shipmentMethodUid": "standard", "contactEmail": "orders@deedeegifts.com" } */
export function buildGelatoOrder(p: SupplierOrderPayload, config: any) {
  const r = recipientOf(p); const n = splitName(r.name);
  const email = businessEmail(config); if (!email) throw new Error('Gelato needs contactEmail in the supplier API settings');
  return {
    orderType: config?.draft ? 'draft' : 'order',
    orderReferenceId: p.orderNumber, customerReferenceId: p.orderNumber, currency: config?.currency || 'USD',
    items: p.items.map((i, k) => { const ref = needRef(i, ['productUid', 'fileUrl']); return { itemReferenceId: `${p.orderNumber}-${k + 1}`, productUid: ref.productUid, files: [{ type: ref.fileType ?? 'default', url: ref.fileUrl }], quantity: i.qty }; }),
    ...(config?.shipmentMethodUid ? { shipmentMethodUid: config.shipmentMethodUid } : {}),
    shippingAddress: { firstName: n.first, lastName: n.last, addressLine1: r.address, city: r.city, postCode: r.postcode ?? '', state: r.province ?? '', country: r.country, email, phone: r.phone ?? '' },
  };
}
export const gelato: SupplierAdapter = {
  async submit(p, config) {
    const key = process.env.GELATO_API_KEY; if (!key) throw new Error('GELATO_API_KEY is not set');
    const res = await fetch('https://order.gelatoapis.com/v4/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-KEY': key }, body: JSON.stringify(buildGelatoOrder(p, config)) });
    const j = await readJson(res);
    if (!res.ok || !j?.id) throw new Error(`Gelato rejected the order (${j?.message ?? res.status})`);
    return { externalRef: String(j.id) };
  },
};
