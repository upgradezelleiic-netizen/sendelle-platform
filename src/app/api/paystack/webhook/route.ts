import { NextResponse } from 'next/server';
import { query } from '@/lib/server';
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

  const eventId = `${evt.event}:${evt.data?.id ?? evt.data?.reference}`;
  const ins = await query('insert into webhook_events (id) values ($1) on conflict do nothing returning id', [eventId]);
  if (!ins.length) return NextResponse.json({ ok: true, duplicate: true });

  try {
    const reference = evt.data.reference as string;
    const tx = await verifyTransaction(reference);
    const [order] = await query('select id, total_kobo, status from orders where paystack_reference = $1', [reference]);
    if (!order) throw new Error(`No order for ${reference}`);
    if (tx.status !== 'success' || tx.currency !== 'NGN' || tx.amount !== Number(order.total_kobo)) {
      await query("insert into payments (order_id, reference, amount_kobo, status, raw) values ($1,$2,$3,'mismatch',$4) on conflict do nothing", [order.id, reference, tx.amount, JSON.stringify(tx)]);
      throw new Error(`Payment mismatch for ${reference}`);   // order stays pending_payment, admin alerted
    }
    await query('select mark_order_paid($1,$2,$3,$4,$5)', [order.id, reference, tx.amount, tx.channel, JSON.stringify(tx)]);
    await dispatchQueued(order.id);                  // fast path. The cron route retries failures.
    return NextResponse.json({ ok: true });
  } catch (e) {
    await query('delete from webhook_events where id = $1', [eventId]);    // let Paystack retry
    console.error('webhook failed', e);
    return new NextResponse('retry', { status: 500 });
  }
}
