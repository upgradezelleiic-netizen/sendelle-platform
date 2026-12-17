'use server';
import { getUser } from '@/lib/auth';
import { addOrderReview, createOrder, findCoupon, getOrderByNumber, getProduct, OrderError, pickDesign, pickSize } from '@/lib/store';
import { alertNewOrder, sendReceipt } from '@/lib/mail';
import { couponText, TIME_SLOTS } from '@/lib/giftprice';
import { COUNTRIES } from '@/lib/countries';

export type ActionResult = { error?: string; ok?: string; redirect?: string };

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);

/** Customer places an order after paying by bank transfer. The order waits for an admin to check the screenshot. */
export async function placeOrder(f: FormData): Promise<ActionResult> {
  try {
    if (s(f, 'website')) return { error: 'Something went wrong. Please try again.' }; // bots fill hidden fields
    const product = await getProduct(s(f, 'product'));
    if (!product || !product.active) return { error: 'This gift is no longer available.' };
    const qty = Math.round(Number(s(f, 'qty')) || 1);
    if (qty < 1 || qty > 50) return { error: 'Choose a quantity between 1 and 50.' };

    const d = {
      senderName: s(f, 'sender_name', 120), senderEmail: s(f, 'sender_email', 160).toLowerCase(), senderPhone: s(f, 'sender_phone', 40),
      recipientName: s(f, 'recipient_name', 120), recipientPhone: s(f, 'recipient_phone', 40), street: s(f, 'street', 400),
      apartment: s(f, 'apartment', 160), city: s(f, 'city', 120), state: s(f, 'state', 120), zip: s(f, 'zip', 30),
      notes: s(f, 'notes', 600), loveNote: s(f, 'love_note', 600),
    };
    const missing = Object.entries({ 'your name': d.senderName, 'your phone number': d.senderPhone, 'your email': d.senderEmail, "the recipient's name": d.recipientName,
      "the recipient's phone": d.recipientPhone, 'the street address': d.street, 'the city': d.city }).filter(([, v]) => !v).map(([k]) => k);
    if (missing.length) return { error: `Please fill in ${missing.join(', ')}.` };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.senderEmail)) return { error: 'Please enter a valid email address.' };
    if (d.senderPhone.replace(/\D/g, '').length < 7 || d.recipientPhone.replace(/\D/g, '').length < 7) return { error: 'Please enter full phone numbers.' };
    const code = s(f, 'country', 2).toUpperCase();
    const country = COUNTRIES[code]?.name;
    if (!country) return { error: 'Please choose a country.' };
    const on = s(f, 'deliver_on', 10);
    const deliverOn = /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : null;

    const design = pickDesign(product, s(f, 'design', 60));
    if ('error' in design) return { error: design.error };
    const size = pickSize(product, s(f, 'size', 40));
    if ('error' in size) return { error: size.error };
    const proof = f.get('proof');
    if (!(proof instanceof File) || proof.size === 0) return { error: 'Please upload the screenshot of your transfer.' };

    const user = await getUser();
    const slot = s(f, 'time_slot', 20);
    const { number, key, order } = await createOrder({
      ...d, country, deliverOn, qty, product, proof, chosenImage: design.image, size: size.size, customerId: user?.id ?? null,
      addonIds: f.getAll('addon').map(String), coupon: s(f, 'coupon', 40), countryCode: code,
      anonymous: f.get('anonymous') === 'on', timeSlot: TIME_SLOTS.some(([k]) => k === slot) ? slot : '',
    });
    await Promise.allSettled([alertNewOrder(order), sendReceipt(order)]);
    return { redirect: `/track/${number}?k=${key}&new=1` };
  } catch (e: any) {
    if (e instanceof OrderError) return { error: e.message };
    const msg = String(e?.message ?? '');
    return { error: /picture|too large|upload/i.test(msg) ? msg : 'We could not place your order. Please try again, or message us on WhatsApp.' };
  }
}

/** A customer reviews their gift after delivery. Only someone with the order's private tracking link can do this, once per order. */
export async function leaveReview(f: FormData): Promise<ActionResult> {
  try {
    const o = await getOrderByNumber(s(f, 'number', 20));
    if (!o || s(f, 'k', 60) !== o.accessKey) return { error: 'Open this page from your tracking link to leave a review.' };
    if (o.status !== 'delivered') return { error: 'You can review your gift once it has been delivered.' };
    const name = s(f, 'name', 60), text = s(f, 'text', 600);
    const rating = Math.round(Number(s(f, 'rating')));
    if (!(rating >= 1 && rating <= 5)) return { error: 'Tap the stars to rate your gift.' };
    if (!name || text.length < 2) return { error: 'Add your name and a few words about the gift.' };
    if (!(await addOrderReview(o, name, rating, text))) return { error: 'You have already reviewed this order. Thank you!' };
    return { ok: 'Thank you! Your review is now on the gift page.' };
  } catch {
    return { error: 'We could not save your review. Please try again.' };
  }
}

/** Lets the order form show a coupon's discount before the customer pays. The real check happens again when the order is placed. */
export async function checkCoupon(code: string): Promise<{ ok: true; code: string; kind: 'percent' | 'amount'; value: number; minKobo: number; label: string } | { ok: false; error: string }> {
  const c = await findCoupon(String(code ?? ''));
  if (!c) return { ok: false, error: 'That code is not valid or has expired.' };
  return { ok: true, code: c.code, kind: c.kind, value: c.value, minKobo: c.minKobo, label: couponText(c) };
}
