'use server';
import { getUser } from '@/lib/auth';
import { createOrder, getProduct, pickDesign } from '@/lib/store';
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
    const proof = f.get('proof');
    if (!(proof instanceof File) || proof.size === 0) return { error: 'Please upload the screenshot of your transfer.' };

    const user = await getUser();
    const { number, key } = await createOrder({ ...d, country, deliverOn, qty, product, proof, chosenImage: design.image, customerId: user?.id ?? null });
    return { redirect: `/track/${number}?k=${key}&new=1` };
  } catch (e: any) {
    const msg = String(e?.message ?? '');
    return { error: /picture|too large|upload/i.test(msg) ? msg : 'We could not place your order. Please try again, or message us on WhatsApp.' };
  }
}
