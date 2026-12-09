import { createHmac } from 'node:crypto';
import { db } from '../server';

export interface SupplierOrderPayload {
  orderNumber: string;
  items: { name: string; qty: number; options?: unknown }[];
  recipient: { name: string; phone?: string; address: string; city: string; country: string };
  method: string; deliverOn: string | null;
  personalization: unknown;
  payable: { amountMinor: number; currency: string };
}

export interface SupplierAdapter {
  /** Returns the supplier's own reference. Throw to mark the attempt failed and retry later. */
  submit(p: SupplierOrderPayload, config: any): Promise<{ externalRef: string }>;
}

/** Default: the supplier sees the order in the vendor dashboard and gets an email. */
const portal: SupplierAdapter = {
  async submit(p) {
    // TODO: send email via Resend/Postmark here (RESEND_API_KEY). The order is already visible in the vendor dashboard.
    return { externalRef: p.orderNumber };
  },
};

/** For suppliers with an API. Adjust the path and body to each supplier's documentation. */
const api: SupplierAdapter = {
  async submit(p, config) {
    const body = JSON.stringify(p);
    const sig = createHmac('sha256', config.signingSecret).update(body).digest('hex');
    const res = await fetch(config.orderUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Signature': sig, 'Idempotency-Key': p.orderNumber }, body });
    if (!res.ok) throw new Error(`Supplier API ${res.status}`);
    const j = await res.json();
    return { externalRef: String(j.id ?? j.reference ?? p.orderNumber) };
  },
};

const adapters: Record<string, SupplierAdapter> = { portal, api };

/** Submits queued supplier orders for one order, or all due ones when no id is given. Safe to call repeatedly. */
export async function dispatchQueued(orderId?: string) {
  const s = db();
  let q = s.from('supplier_orders').select('*, suppliers(*), orders(*)').in('status', ['queued', 'failed']).lt('attempts', 5);
  if (orderId) q = q.eq('order_id', orderId);
  const { data } = await q;
  for (const so of data ?? []) {
    const o = so.orders, sup = so.suppliers;
    // Claim the row so two workers do not submit the same order twice.
    const { data: claimed } = await s.from('supplier_orders').update({ status: 'submitted', attempts: so.attempts + 1 }).eq('id', so.id).in('status', ['queued', 'failed']).select('id');
    if (!claimed?.length) continue;
    try {
      const { data: items } = await s.from('order_items').select('name,qty,options,supplier_offers!inner(supplier_id)').eq('order_id', o.id).eq('supplier_offers.supplier_id', sup.id);
      const { externalRef } = await adapters[sup.integration].submit({
        orderNumber: o.number, items: items ?? [], recipient: { ...o.recipient, city: o.city, country: o.country_code },
        method: o.method, deliverOn: o.deliver_on, personalization: o.personalization,
        payable: { amountMinor: Number(so.payable_minor), currency: so.payable_currency },
      }, sup.integration_config);
      await s.from('supplier_orders').update({ external_ref: externalRef, submitted_at: new Date().toISOString(), last_error: null }).eq('id', so.id);
      await s.from('order_events').insert({ order_id: o.id, stage: 2, note: `Sent to ${sup.name}`, actor: 'system' });
    } catch (e: any) {
      await s.from('supplier_orders').update({ status: 'failed', last_error: String(e.message ?? e) }).eq('id', so.id);
    }
  }
}
