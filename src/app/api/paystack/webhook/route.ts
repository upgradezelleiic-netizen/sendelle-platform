import { NextResponse } from 'next/server';
import { db } from '@/lib/server';
import { validSignature, verifyTransaction } from '@/lib/paystack';
import { dispatchQueued } from '@/lib/suppliers/dispatch';

/**
 * Paystack webhook. Steps: verify signature, dedupe, confirm with Paystack API,
 * check amount and currency against OUR order, mark paid atomically, then dispatch to suppliers.
 * Order is never marked paid from the webhook payload alone.
 */
export async function POST(req: Request) {
  const raw = await req.text();                       // raw body is required for the signature
  if (!validSignature(raw, req.headers.get('x-paystack-signature'))) return new NextResponse('bad signature', { status: 401 });

  const evt = JSON.parse(raw);
  if (evt.event !== 'charge.success') return NextResponse.json({ ok: true });

  const s = db();
  const eventId = `${evt.event}:${evt.data?.id ?? evt.data?.reference}`;
  const { error: dup } = await s.from('webhook_events').insert({ id: eventId });
  if (dup) return NextResponse.json({ ok: true, duplicate: true });

  try {
    const reference = evt.data.reference as string;
    const tx = await verifyTransaction(reference);
    const { data: order } = await s.from('orders').select('id,total_kobo,status').eq('paystack_reference', reference).single();
    if (!order) throw new Error(`No order for ${reference}`);
    if (tx.status !== 'success' || tx.currency !== 'NGN' || tx.amount !== Number(order.total_kobo)) {
      await s.from('payments').insert({ order_id: order.id, reference, amount_kobo: tx.amount, status: 'mismatch', raw: tx as any });
      throw new Error(`Payment mismatch for ${reference}`);   // order stays pending_payment, admin alerted
    }
    await s.rpc('mark_order_paid', { p_order: order.id, p_reference: reference, p_amount: tx.amount, p_channel: tx.channel, p_raw: tx });
    await dispatchQueued(order.id);                  // fast path. The cron route retries failures.
    return NextResponse.json({ ok: true });
  } catch (e) {
    await s.from('webhook_events').delete().eq('id', eventId);    // let Paystack retry
    console.error('webhook failed', e);
    return new NextResponse('retry', { status: 500 });
  }
}
