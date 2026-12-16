import 'server-only';
import { NextResponse } from 'next/server';
import { resellerForKey, resellerUnit, type Reseller } from './resellers';
import type { StoreOrder, StoreProduct } from './store';

export const SITE = 'https://www.deedeegifts.store';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
export const fail = (status: number, code: string, message: string) => json({ error: { code, message } }, status);
export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

/** Reads "Authorization: Bearer dg_live_..." and returns the approved reseller, or an error response. */
export async function auth(req: Request): Promise<{ rs: Reseller } | { res: NextResponse }> {
  const h = req.headers.get('authorization') ?? '';
  const key = h.toLowerCase().startsWith('bearer ') ? h.slice(7).trim() : (req.headers.get('x-api-key') ?? '').trim();
  if (!key) return { res: fail(401, 'missing_key', 'Send your API key as: Authorization: Bearer dg_live_...') };
  const rs = await resellerForKey(key);
  if (!rs) return { res: fail(401, 'invalid_key', 'This API key is not valid, was revoked, or the reseller account is not approved.') };
  return { rs };
}

const naira = (k: number) => k / 100;
export const productJson = (p: StoreProduct, rs: Reseller) => {
  const unit = resellerUnit(p.priceKobo, rs.discountBps);
  return {
    id: p.id, name: p.name, category: p.category, description: p.description,
    retail_price: naira(p.priceKobo), your_price: naira(unit), delivery_fee: naira(p.deliveryKobo), currency: 'NGN',
    same_day: p.sameDay, delivery_time: p.sameDay ? 'Same day' : p.deliveryText,
    images: p.images.map((i) => `${SITE}/api/img/${i}`), url: `${SITE}/gift/${p.id}`,
    choose_design: p.pickDesign && p.images.length > 1, designs: p.pickDesign && p.images.length > 1 ? p.images.map((i, n) => ({ design: n + 1, name: p.labels[n] || `Design ${n + 1}`, image: `${SITE}/api/img/${i}` })) : [],
    sizes: p.sizes.map((s, n) => ({ size: n + 1, name: s.name, extra_retail: naira(s.extraKobo), your_price: naira(resellerUnit(p.priceKobo + s.extraKobo, rs.discountBps)) })),
  };
};
export const orderJson = (o: StoreOrder) => ({
  number: o.number, reference: o.resellerRef, status: o.status,
  product: { id: o.productId, name: o.productName }, quantity: o.qty, design: o.chosenDesign, design_name: o.chosenImage ? (o.chosenLabel || `Design ${o.chosenDesign ?? ''}`) : null, size: o.sizeName, design_image: o.chosenImage ? `${SITE}/api/img/${o.chosenImage}` : null,
  unit_price: naira(o.unitKobo), delivery_fee: naira(o.deliveryKobo), total_charged: naira(o.totalKobo), currency: 'NGN', refunded: o.refunded,
  recipient: { name: o.recipientName, phone: o.recipientPhone, street: o.street, apartment: o.apartment, city: o.city, state: o.state, country: o.country, zip: o.zip },
  love_note: o.loveNote, deliver_on: o.deliverOn, message_from_us: o.adminNote,
  tracking_url: `${SITE}/track/${o.number}?k=${o.accessKey}`,
  history: o.events.map((e) => ({ status: e.status, note: e.note, at: e.at })), created_at: o.createdAt,
});
