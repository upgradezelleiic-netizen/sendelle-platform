import { query } from './server';
import { transfer } from './paystack';

/**
 * Supplier settlement. Each supplier is paid in THEIR currency by THEIR method:
 *  - paystack_transfer: NGN suppliers, paid automatically from the Paystack balance
 *  - wise:              foreign suppliers, paid via Wise batch (API call to add once the Wise business account exists)
 *  - bank_manual:       exported as a CSV batch for the finance team to pay and mark as paid
 * Payouts are created only for supplier orders that are delivered, and never twice for the same supplier order.
 */
export async function createDuePayouts() {
  await query(
    `insert into supplier_payouts (supplier_order_id, supplier_id, amount_minor, currency, method)
     select so.id, so.supplier_id, so.payable_minor, so.payable_currency, s.payout_method
     from supplier_orders so join suppliers s on s.id = so.supplier_id
     where so.status = 'delivered' and not exists (select 1 from supplier_payouts p where p.supplier_order_id = so.id)`);
}

export async function runPaystackPayouts(recipientFor: (supplierId: string) => Promise<string>) {
  const due = await query("select * from supplier_payouts where status = 'pending' and method = 'paystack_transfer' and currency = 'NGN'");
  for (const p of due) {
    const ref = `PO-${p.id}`;
    const claimed = await query("update supplier_payouts set status = 'processing', provider_reference = $2 where id = $1 and status = 'pending' returning id", [p.id, ref]);
    if (!claimed.length) continue;
    try { await transfer({ amountKobo: Number(p.amount_minor), recipient: await recipientFor(p.supplier_id), reference: ref, reason: 'Deedee Gifts supplier settlement' }); }
    catch { await query("update supplier_payouts set status = 'failed' where id = $1", [p.id]); }
  }
}

/** CSV for finance: pay in the supplier's currency, then mark rows paid. */
export async function manualBatchCsv(): Promise<string> {
  const data = await query("select p.id, p.amount_minor, p.currency, p.method, s.name from supplier_payouts p join suppliers s on s.id = p.supplier_id where p.status = 'pending' and p.method <> 'paystack_transfer'");
  const rows = data.map((r: any) => [r.id, r.name, r.method, String(r.currency).trim(), (Number(r.amount_minor) / 100).toFixed(2)].join(','));
  return ['payout_id,supplier,method,currency,amount', ...rows].join('\n');
}
