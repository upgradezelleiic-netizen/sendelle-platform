import type { SupplierAdapter, SupplierOrderPayload } from './dispatch';
import { needRef, recipientOf, readJson } from './shared';

/** Printful order API. Token: PRINTFUL_API_TOKEN (and PRINTFUL_STORE_ID for account-level tokens).
 * Product code: { "variant_id": 4011, "file_url": "https://public-print-file" } or { "sync_variant_id": 123 }.
 * Settings: { "confirm": true } submits for production straight away and charges your Printful balance. Without it the order waits as a draft for you to confirm. */
export function buildPrintfulOrder(p: SupplierOrderPayload) {
  const r = recipientOf(p);
  return {
    external_id: p.orderNumber, shipping: 'STANDARD',
    recipient: { name: r.name, address1: r.address, city: r.city, state_code: r.province ?? '', country_code: r.country, zip: r.postcode ?? '', phone: r.phone ?? '' },
    items: p.items.map((i) => {
      const ref = i.supplierRef ?? {};
      if (ref.sync_variant_id) return { sync_variant_id: ref.sync_variant_id, quantity: i.qty };
      needRef(i, ['variant_id', 'file_url']);
      return { variant_id: ref.variant_id, quantity: i.qty, files: [{ url: ref.file_url }] };
    }),
  };
}
export const printful: SupplierAdapter = {
  async submit(p, config) {
    const token = process.env.PRINTFUL_API_TOKEN; if (!token) throw new Error('PRINTFUL_API_TOKEN is not set');
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    if (process.env.PRINTFUL_STORE_ID) headers['X-PF-Store-Id'] = process.env.PRINTFUL_STORE_ID;
    const res = await fetch(`https://api.printful.com/orders${config?.confirm === true ? '?confirm=true' : ''}`, { method: 'POST', headers, body: JSON.stringify(buildPrintfulOrder(p)) });
    const j = await readJson(res);
    if (!res.ok || !j?.result?.id) throw new Error(`Printful rejected the order (${j?.error?.message ?? res.status})`);
    return { externalRef: String(j.result.id) };
  },
};
