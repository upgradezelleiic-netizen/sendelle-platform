import { NextResponse } from 'next/server';
import { availableMethods, quoteOrder, PricingError, type Method } from '@/lib/pricing';
import { METHOD_LABEL, COUNTRIES } from '@/lib/countries';
import { rates, resolve, settings, usingDatabase } from '@/lib/catalog';

/**
 * POST { items:[{offerId,qty}], country, city, method?, payer:'local'|'international' }
 * Prices are always computed here, never in the browser. Returns every delivery option that can carry
 * the whole cart, plus the full quote for the chosen one. With a database the quote is locked for 15 minutes.
 */
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const payer = b.payer === 'international' ? 'international' : 'local';
    if (!COUNTRIES[b.country]?.cities.includes(b.city)) return NextResponse.json({ error: 'bad_destination' }, { status: 400 });
    if (!Array.isArray(b.items) || !b.items.length) return NextResponse.json({ error: 'empty_cart' }, { status: 400 });
    for (const i of b.items) if (typeof i.offerId !== 'string' || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 20) return NextResponse.json({ error: 'bad_item' }, { status: 400 });

    const lines = await resolve(b.items, b.country, b.city);
    const [s, rs] = await Promise.all([settings(), rates(b.country, b.city, [...new Set(lines.map((l) => l.supplierId))])]);
    const usable = availableMethods(lines, rs);
    if (!usable.length) throw new PricingError('not_deliverable', 'These items cannot be delivered together to this city');

    const options = usable.map((r) => {
      const q = quoteOrder({ lines, rates: rs, method: r.method, payer, settings: s });
      return { method: r.method, label: METHOD_LABEL[r.method], deliveryKobo: q.deliveryKobo, totalKobo: q.totalKobo, minDays: r.minDays, maxDays: r.maxDays };
    });
    const method: Method = options.some((o) => o.method === b.method) ? b.method : options[0].method;
    const quote = quoteOrder({ lines, rates: rs, method, payer, settings: s });
    const detail = { ...quote, lines: quote.lines.map((l, i) => ({ ...l, offerId: lines[i].offerId, name: lines[i].name, supplierId: lines[i].supplierId, costMinor: lines[i].supplierCostMinor, costCurrency: lines[i].supplierCurrency })) };

    let quoteId: string | null = null, expiresAt: string | null = null;
    if (usingDatabase()) {
      const { query } = await import('@/lib/server');
      expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
      const [row] = await query('insert into quotes (country_code, city, method, payer, input, result, total_kobo, expires_at) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id',
        [b.country, b.city, method, payer, JSON.stringify({ items: b.items }), JSON.stringify(detail), quote.totalKobo, expiresAt]);
      quoteId = row.id;
    }
    return NextResponse.json({ quoteId, expiresAt, options, method, quote: detail, paymentsReady: usingDatabase() && !!process.env.PAYSTACK_SECRET_KEY });
  } catch (e: any) {
    if (e instanceof PricingError || e?.code === 'not_deliverable') return NextResponse.json({ error: e.code, message: e.message }, { status: 422 });
    console.error('quote failed', e);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
