import type { SupplierOrderPayload } from './dispatch';

export type Recipient = SupplierOrderPayload['recipient'] & { province?: string; postcode?: string };
export const recipientOf = (p: SupplierOrderPayload) => p.recipient as Recipient;
export function splitName(full: string) {
  const parts = full.trim().split(/\s+/); const first = parts.shift() ?? '';
  return { first, last: parts.join(' ') || first };
}
/** The supplier-side product code saved on the product. Throws a plain message if a needed field is missing. */
export function needRef(item: { name: string; supplierRef?: any }, fields: string[]) {
  const ref = item.supplierRef ?? {};
  const missing = fields.filter((f) => !ref[f]);
  if (missing.length) throw new Error(`"${item.name}" needs ${missing.join(', ')} saved in its supplier product code`);
  return ref;
}
export const businessEmail = (config: any) => String(config?.contactEmail ?? process.env.SUPPORT_EMAIL ?? '');
export async function readJson(res: Response): Promise<any> { return res.json().catch(() => ({})); }
