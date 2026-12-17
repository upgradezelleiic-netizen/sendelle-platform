import { auth, fail, json, orderJson, preflight } from '@/lib/api';
import { placeResellerOrder, resellerOrders } from '@/lib/resellers';
import { getProduct, pickDesign, pickSize } from '@/lib/store';
import { COUNTRIES } from '@/lib/countries';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** GET /api/v1/orders?reference=YOUR-REF  — your latest 100 orders, or the one with that reference */
export async function GET(req: Request) {
  const a = await auth(req); if ('res' in a) return a.res;
  const ref = new URL(req.url).searchParams.get('reference')?.slice(0, 80) || undefined;
  const list = await resellerOrders(a.rs.userId, 100, ref);
  return json({ data: list.map(orderJson), count: list.length });
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');

/** POST /api/v1/orders — places an order paid from your wallet. Send a unique "reference" so a retry never charges twice. */
export async function POST(req: Request) {
  const a = await auth(req); if ('res' in a) return a.res;
  let b: any;
  try { b = await req.json(); } catch { return fail(400, 'bad_json', 'Send a JSON body with Content-Type: application/json.'); }
  if (!b || typeof b !== 'object') return fail(400, 'bad_json', 'Send a JSON object.');
  const r = b.recipient ?? {};
  const product = await getProduct(str(b.product_id, 40));
  if (!product || !product.active) return fail(404, 'product_not_found', 'product_id is not an available gift. Get ids from GET /api/v1/products.');
  const qty = Number(b.quantity ?? 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) return fail(422, 'bad_quantity', 'quantity must be a whole number from 1 to 50.');
  const design = pickDesign(product, str(b.design, 60));
  if ('error' in design) return fail(422, 'design_required', `${design.error} Send "design": a number from the product's designs list, or leave it out for the default.`);
  const size = pickSize(product, str(b.size, 40));
  if ('error' in size) return fail(422, 'size_required', `${size.error} Send "size": the size name or its number from the product's sizes list.`);
  const country = str(r.country, 60);
  const code = country.length === 2 ? country.toUpperCase() : Object.entries(COUNTRIES).find(([, c]) => c.name.toLowerCase() === country.toLowerCase())?.[0];
  const input = {
    product, qty, reference: str(b.reference, 80) || null, senderName: str(b.sender_name, 120),
    recipientName: str(r.name, 120), recipientPhone: str(r.phone, 40), street: str(r.street, 400), apartment: str(r.apartment, 160),
    city: str(r.city, 120), state: str(r.state, 120), country: code ? COUNTRIES[code]?.name ?? '' : '', zip: str(r.zip, 30),
    notes: str(b.delivery_notes, 600), loveNote: str(b.love_note, 600),
    deliverOn: /^\d{4}-\d{2}-\d{2}$/.test(str(b.deliver_on, 10)) ? str(b.deliver_on, 10) : null, chosenImage: design.image, size: size.size,
    anonymous: b.anonymous === true, timeSlot: ['morning', 'afternoon', 'evening'].includes(str(b.time_slot, 20)) ? str(b.time_slot, 20) : '',
  };
  const missing = [['recipient.name', input.recipientName], ['recipient.phone', input.recipientPhone], ['recipient.street', input.street], ['recipient.city', input.city], ['recipient.country', input.country]]
    .filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return fail(422, 'missing_fields', `Missing or invalid: ${missing.join(', ')}. recipient.country can be a 2-letter code like NG or a country name.`);
  if (input.recipientPhone.replace(/\D/g, '').length < 7) return fail(422, 'bad_phone', 'recipient.phone must be a full phone number.');
  const res = await placeResellerOrder(a.rs, input);
  if (!res.ok) return fail(res.status, res.status === 402 ? 'insufficient_balance' : 'not_allowed', res.error);
  return json({ data: orderJson(res.order), wallet_balance: res.balanceKobo / 100 }, 201);
}
