import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { db, loadRates, loadSettings, resolveLines } from '@/lib/server';
import { initializeTransaction } from '@/lib/paystack';
import { quoteOrder } from '@/lib/pricing';

/**
 * POST { quoteId, email, recipient:{name,phone,address}, deliverOn, personalization }
 * Charges exactly the locked quote total, in NGN. Re-checks deliverability and price first.
 * The order is created as pending_payment. It becomes paid only in the verified webhook.
 */
export async function POST(req: Request) {
  const b = await req.json();
  const s = db();
  const { data: q } = await s.from('quotes').select('*').eq('id', b.quoteId).single();
  if (!q) return NextResponse.json({ error: 'quote_not_found' }, { status: 404 });
  if (new Date(q.expires_at) < new Date()) return NextResponse.json({ error: 'quote_expired', message: 'Prices changed or expired. Please review your cart again.' }, { status: 409 });
  if (!b.email || !b.recipient?.name || !b.recipient?.address) return NextResponse.json({ error: 'missing_details' }, { status: 400 });

  // Recompute from live data. If the price or deliverability moved, stop and ask the customer to confirm.
  try {
    const lines = await resolveLines(q.input.items, q.country_code, q.city);
    const [settings, rates] = await Promise.all([loadSettings(), loadRates(q.country_code, q.city, [...new Set(lines.map((l) => l.supplierId))])]);
    const fresh = quoteOrder({ lines, rates, method: q.method, payer: q.payer, settings });
    if (fresh.totalKobo !== Number(q.total_kobo)) return NextResponse.json({ error: 'price_changed', newTotalKobo: fresh.totalKobo }, { status: 409 });
  } catch {
    return NextResponse.json({ error: 'not_deliverable', message: 'One or more items can no longer be delivered to this destination.' }, { status: 422 });
  }

  const number = `SND-${randomInt(100000, 999999)}`;
  const { data: order, error } = await s.from('orders').insert({
    number, email: b.email, total_kobo: q.total_kobo, quote: q.result, recipient: b.recipient,
    country_code: q.country_code, city: q.city, method: q.method, deliver_on: b.deliverOn ?? null,
    personalization: b.personalization ?? null, display_currency: b.displayCurrency ?? 'NGN', paystack_reference: number,
  }).select('id').single();
  if (error) return NextResponse.json({ error: 'order_failed' }, { status: 500 });

  await s.from('order_items').insert(q.result.lines.map((l: any) => ({
    order_id: order.id, offer_id: l.offerId, name: l.name, qty: l.qty, unit_sell_kobo: l.unitSellKobo,
    unit_cost_minor: l.costMinor, cost_currency: l.costCurrency,
  })));

  const tx = await initializeTransaction({
    email: b.email, amountKobo: Number(q.total_kobo), reference: number,
    callbackUrl: `${process.env.SITE_URL}/orders/${number}`, metadata: { order_id: order.id, display_currency: b.displayCurrency ?? 'NGN' },
  });
  return NextResponse.json({ orderNumber: number, authorizationUrl: tx.authorization_url, chargedCurrency: 'NGN', chargedKobo: Number(q.total_kobo) });
}
