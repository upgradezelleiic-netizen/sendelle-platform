import { createHmac } from 'node:crypto';
import { query } from '../server';
import { cj } from './cj';
import { lulu } from './lulu';
import { prodigi } from './prodigi';
import { gelato } from './gelato';
import { printful } from './printful';
import { bigbuy } from './bigbuy';

export interface SupplierOrderPayload {
  orderNumber: string;
  items: { name: string; qty: number; options?: unknown; supplierRef?: any }[];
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

const adapters: Record<string, SupplierAdapter> = { portal, api, cj, lulu, prodigi, gelato, printful, bigbuy };

/** Submits queued supplier orders for one order, or all due ones when no id is given. Safe to call repeatedly. */
export async function dispatchQueued(orderId?: string) {
  const due = await query(
    `select so.id, so.attempts, so.payable_minor, so.payable_currency, so.supplier_id,
            to_jsonb(s.*) as sup, to_jsonb(o.*) as ord
     from supplier_orders so join suppliers s on s.id = so.supplier_id join orders o on o.id = so.order_id
     where so.status in ('queued','failed') and so.attempts < 5 and ($1::uuid is null or so.order_id = $1)`, [orderId ?? null]);
  for (const so of due) {
    const o = so.ord, sup = so.sup;
    // Claim the row so two workers do not submit the same order twice.
    const claimed = await query("update supplier_orders set status = 'submitted', attempts = attempts + 1 where id = $1 and status in ('queued','failed') returning id", [so.id]);
    if (!claimed.length) continue;
    try {
      const items = await query(
        `select oi.name, oi.qty, oi.options, f.supplier_ref as "supplierRef" from order_items oi join supplier_offers f on f.id = oi.offer_id where oi.order_id = $1 and f.supplier_id = $2`, [o.id, sup.id]);
      const { externalRef } = await adapters[sup.integration].submit({
        orderNumber: o.number, items, recipient: { ...o.recipient, city: o.city, country: o.country_code },
        method: o.method, deliverOn: o.deliver_on, personalization: o.personalization,
        payable: { amountMinor: Number(so.payable_minor), currency: String(so.payable_currency).trim() },
      }, sup.integration_config);
      await query('update supplier_orders set external_ref = $2, submitted_at = now(), last_error = null where id = $1', [so.id, externalRef]);
      await query("insert into order_events (order_id, stage, note, actor) values ($1, 2, $2, 'system')", [o.id, `Sent to ${sup.name}`]);
    } catch (e: any) {
      await query("update supplier_orders set status = 'failed', last_error = $2 where id = $1", [so.id, String(e.message ?? e)]);
    }
  }
}
