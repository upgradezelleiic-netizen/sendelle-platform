import { NextResponse } from 'next/server';
import { quoteOrder, PricingError, type Method } from '@/lib/pricing';
import { db, loadRates, loadSettings, resolveLines } from '@/lib/server';

/**
 * POST { items:[{offerId,qty}], country, city, method, payer:'local'|'international' }
 * Returns a locked quote (15 minutes). Prices are always computed here, never in the browser.
 */
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const method = b.method as Method;
    const payer = b.payer === 'international' ? 'international' : 'local';
    if (!Array.isArray(b.items) || !b.items.length) return NextResponse.json({ error: 'empty_cart' }, { status: 400 });
    for (const i of b.items) if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 20) return NextResponse.json({ error: 'bad_qty' }, { status: 400 });

    const lines = await resolveLines(b.items, b.country, b.city);
    const [settings, rates] = await Promise.all([loadSettings(), loadRates(b.country, b.city, [...new Set(lines.map((l) => l.supplierId))])]);
    const quote = quoteOrder({ lines, rates, method, payer, settings });

    const expires = new Date(Date.now() + 15 * 60_000).toISOString();
    const { data, error } = await db().from('quotes').insert({
      country_code: b.country, city: b.city, method, payer,
      input: { items: b.items }, result: { ...quote, lines: quote.lines.map((l, i) => ({ ...l, offerId: lines[i].offerId, name: lines[i].name, supplierId: lines[i].supplierId, costMinor: lines[i].supplierCostMinor, costCurrency: lines[i].supplierCurrency })) },
      total_kobo: quote.totalKobo, expires_at: expires,
    }).select('id').single();
    if (error) throw error;

    return NextResponse.json({ quoteId: data.id, expiresAt: expires, ...quote });
  } catch (e: any) {
    if (e instanceof PricingError || e?.code === 'not_deliverable') {
      return NextResponse.json({ error: e.code, message: e.message }, { status: 422 });
    }
    console.error('quote failed', e);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
