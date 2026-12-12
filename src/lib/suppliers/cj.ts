import { COUNTRIES } from '../countries';
import type { SupplierAdapter, SupplierOrderPayload } from './dispatch';

/**
 * CJ Dropshipping (developers.cjdropshipping.com, API 2.0).
 * Key comes from the CJ_API_KEY environment variable, never from the database.
 * Per-supplier settings live in suppliers.integration_config, for example:
 *   { "fromCountryCode": "US", "logisticName": "CJPacket Ordinary", "payType": 3 }
 * payType 3 only creates the order (you pay it in the CJ dashboard). payType 2 pays from your CJ balance automatically.
 */
const BASE = 'https://developers.cjdropshipping.com/api2.0/v1';
let cached: { token: string; until: number } | null = null;

async function token(): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const apiKey = process.env.CJ_API_KEY;
  if (!apiKey) throw new Error('CJ_API_KEY is not set');
  const res = await fetch(`${BASE}/authentication/getAccessToken`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey }) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j?.data?.accessToken) throw new Error(`CJ login failed: ${j?.message ?? res.status}`);
  const exp = Date.parse(j.data.accessTokenExpiryDate ?? '');
  cached = { token: j.data.accessToken, until: Number.isFinite(exp) ? exp : Date.now() + 24 * 3600_000 };
  return cached.token;
}

/** Builds the CJ createOrderV2 body. Throws a plain-English error if something CJ requires is missing. */
export function buildCjOrder(p: SupplierOrderPayload, config: any) {
  const r = p.recipient as SupplierOrderPayload['recipient'] & { province?: string; postcode?: string };
  if (!config?.fromCountryCode) throw new Error('CJ supplier needs fromCountryCode in its API settings (for example "US" or "CN")');
  if (!config?.logisticName) throw new Error('CJ supplier needs logisticName in its API settings (a shipping method name from CJ)');
  const products = p.items.map((i: any) => {
    const ref = i.supplierRef ?? {};
    if (!ref.vid && !ref.sku) throw new Error(`"${i.name}" has no CJ variant id (vid) saved on its product`);
    return { ...(ref.vid ? { vid: ref.vid } : { sku: ref.sku }), quantity: i.qty };
  });
  return {
    orderNumber: p.orderNumber,
    shippingCustomerName: r.name,
    shippingCountryCode: r.country,
    shippingCountry: COUNTRIES[r.country]?.name ?? r.country,
    shippingProvince: r.province || r.city,
    shippingCity: r.city,
    shippingAddress: r.address,
    shippingZip: r.postcode ?? '',
    shippingPhone: r.phone ?? '',
    remark: p.personalization && (p.personalization as any).message ? String((p.personalization as any).message).slice(0, 200) : '',
    fromCountryCode: config.fromCountryCode,
    logisticName: config.logisticName,
    payType: config.payType === 2 ? 2 : 3,
    products,
  };
}

export const cj: SupplierAdapter = {
  async submit(p, config) {
    const body = buildCjOrder(p, config);
    const res = await fetch(`${BASE}/shopping/order/createOrderV2`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'CJ-Access-Token': await token() }, body: JSON.stringify(body),
    });
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok || j?.code !== 200 || !j?.data?.orderId) throw new Error(`CJ rejected the order: ${j?.message ?? res.status}`);
    return { externalRef: String(j.data.orderId) };
  },
};
