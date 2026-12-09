import { db } from './server';
import { transfer } from './paystack';

/**
 * Supplier settlement. Each supplier is paid in THEIR currency by THEIR method:
 *  - paystack_transfer: NGN suppliers, paid automatically from the Paystack balance
 *  - wise:              foreign suppliers, paid via Wise batch (API call to add once the Wise business account exists)
 *  - bank_manual:       exported as a CSV batch for the finance team to pay and mark as paid
 * Payouts are created only for supplier orders that are delivered, and never twice for the same supplier order.
 */
export async function createDuePayouts() {
  const s = db();
  const { data } = await s.from('supplier_orders').select('id,supplier_id,payable_minor,payable_currency,suppliers(payout_method)').eq('status', 'delivered');
  for (const so of data ?? []) {
    const { data: existing } = await s.from('supplier_payouts').select('id').eq('supplier_order_id', so.id).maybeSingle();
    if (existing) continue;
    await s.from('supplier_payouts').insert({ supplier_order_id: so.id, supplier_id: so.supplier_id, amount_minor: so.payable_minor, currency: so.payable_currency, method: (so as any).suppliers.payout_method });
  }
}

export async function runPaystackPayouts(recipientFor: (supplierId: string) => Promise<string>) {
  const s = db();
  const { data } = await s.from('supplier_payouts').select('*').eq('status', 'pending').eq('method', 'paystack_transfer').eq('currency', 'NGN');
  for (const p of data ?? []) {
    const ref = `PO-${p.id}`;
    const { data: claimed } = await s.from('supplier_payouts').update({ status: 'processing', provider_reference: ref }).eq('id', p.id).eq('status', 'pending').select('id');
    if (!claimed?.length) continue;
    try { await transfer({ amountKobo: Number(p.amount_minor), recipient: await recipientFor(p.supplier_id), reference: ref, reason: 'Sendelle supplier settlement' }); }
    catch { await s.from('supplier_payouts').update({ status: 'failed' }).eq('id', p.id); }
  }
}

/** CSV for finance: pay in the supplier's currency, then mark rows paid. */
export async function manualBatchCsv(): Promise<string> {
  const { data } = await db().from('supplier_payouts').select('id,amount_minor,currency,method,suppliers(name)').eq('status', 'pending').neq('method', 'paystack_transfer');
  const rows = (data ?? []).map((r: any) => [r.id, r.suppliers.name, r.method, r.currency, (Number(r.amount_minor) / 100).toFixed(2)].join(','));
  return ['payout_id,supplier,method,currency,amount', ...rows].join('\n');
}
