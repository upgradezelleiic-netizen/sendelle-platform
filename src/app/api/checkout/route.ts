import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { query, loadRates, loadSettings, resolveLines } from '@/lib/server';
import { initializeTransaction } from '@/lib/paystack';
import { quoteOrder } from '@/lib/pricing';
import { getUser } from '@/lib/auth';

/**
 * POST { quoteId, email, recipient:{name,phone,address}, deliverOn, personalization }
 * Charges exactly the locked quote total, in NGN. Re-checks deliverability and price first.
 * The order is created as pending_payment. It becomes paid only in the verified webhook.
 */
export async function POST(req: Request) {
  const b = await req.json();
  const [q] = await query('select * from quotes where id = $1', [b.quoteId]);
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
  let order: { id: string };
  try {
    [order] = await query(
      `insert into orders (number, email, total_kobo, quote, recipient, country_code, city, method, deliver_on, personalization, display_currency, paystack_reference, customer_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$1,$12) returning id`,
      [number, b.email, q.total_kobo, JSON.stringify(q.result), JSON.stringify(b.recipient), q.country_code, q.city, q.method, b.deliverOn ?? null,
        b.personalization ? JSON.stringify(b.personalization) : null, b.displayCurrency ?? 'NGN', (await getUser())?.id ?? null]);
  } catch { return NextResponse.json({ error: 'order_failed' }, { status: 500 }); }

  for (const l of q.result.lines as any[]) {
    await query('insert into order_items (order_id, offer_id, name, qty, unit_sell_kobo, unit_cost_minor, cost_currency) values ($1,$2,$3,$4,$5,$6,$7)',
      [order.id, l.offerId, l.name, l.qty, l.unitSellKobo, l.costMinor, l.costCurrency]);
  }

  const tx = await initializeTransaction({
    email: b.email, amountKobo: Number(q.total_kobo), reference: number,
    callbackUrl: `${process.env.SITE_URL}/orders/${number}`, metadata: { order_id: order.id, display_currency: b.displayCurrency ?? 'NGN' },
  });
  return NextResponse.json({ orderNumber: number, authorizationUrl: tx.authorization_url, chargedCurrency: 'NGN', chargedKobo: Number(q.total_kobo) });
}
