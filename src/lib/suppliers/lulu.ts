import type { SupplierAdapter, SupplierOrderPayload } from './dispatch';

/**
 * Lulu Print API (print-on-demand books).
 * Keys come from LULU_CLIENT_KEY and LULU_CLIENT_SECRET. Set LULU_ENV=sandbox to use Lulu's test servers.
 * Per-product reference (supplier_offers.supplier_ref): { "pod_package_id": "...", "cover_url": "https://...pdf", "interior_url": "https://...pdf" }
 * NOTE: written from Lulu's published API shape but not yet run against Lulu. Test it in the sandbox before using it for real orders.
 */
const host = () => (process.env.LULU_ENV === 'sandbox' ? 'https://api.sandbox.lulu.com' : 'https://api.lulu.com');
let cached: { token: string; until: number } | null = null;

async function token(): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const k = process.env.LULU_CLIENT_KEY, s = process.env.LULU_CLIENT_SECRET;
  if (!k || !s) throw new Error('LULU_CLIENT_KEY / LULU_CLIENT_SECRET are not set');
  const res = await fetch(`${host()}/auth/realms/glasstree/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${k}:${s}`).toString('base64') },
    body: 'grant_type=client_credentials',
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(`Lulu login failed: ${res.status}`);
  cached = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 300) * 1000 };
  return cached.token;
}

const LEVEL: Record<string, string> = { std: 'MAIL', exp: 'EXPEDITED', same: 'EXPRESS' };

export function buildLuluJob(p: SupplierOrderPayload, config: any, email: string) {
  const r = p.recipient as SupplierOrderPayload['recipient'] & { province?: string; postcode?: string };
  const line_items = p.items.map((i: any) => {
    const ref = i.supplierRef ?? {};
    if (!ref.pod_package_id || !ref.cover_url || !ref.interior_url) throw new Error(`"${i.name}" needs pod_package_id, cover_url and interior_url saved on its product`);
    return { external_id: `${p.orderNumber}-${String(i.name).slice(0, 20)}`, title: i.name, quantity: i.qty,
      printable_normalization: { pod_package_id: ref.pod_package_id, cover: { source_url: ref.cover_url }, interior: { source_url: ref.interior_url } } };
  });
  return {
    contact_email: config?.contactEmail || email,
    external_id: p.orderNumber,
    line_items,
    shipping_address: { name: r.name, street1: r.address, city: r.city, state_code: r.province ?? '', postcode: r.postcode ?? '', country_code: r.country, phone_number: r.phone ?? '' },
    shipping_level: config?.shippingLevel || LEVEL[p.method] || 'MAIL',
  };
}

export const lulu: SupplierAdapter = {
  async submit(p, config) {
    const email = String(config?.contactEmail ?? process.env.SUPPORT_EMAIL ?? '');
    if (!email) throw new Error('Lulu needs contactEmail in the supplier API settings');
    const res = await fetch(`${host()}/print-jobs/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify(buildLuluJob(p, config, email)),
    });
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok || !j?.id) throw new Error(`Lulu rejected the order (${res.status})`);
    return { externalRef: String(j.id) };
  },
};
