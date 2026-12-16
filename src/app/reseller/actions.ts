'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { query } from '@/lib/server';
import { ensureStore, getProduct, pickDesign, pickSize, saveImage } from '@/lib/store';
import { COUNTRIES } from '@/lib/countries';
import { createApiKey, getReseller, placeResellerOrder, requestTopup, revokeApiKey } from '@/lib/resellers';
import type { ActionResult } from '@/app/store-actions';

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);

export async function applyReseller(f: FormData): Promise<ActionResult> {
  const u = await requireUser();
  await ensureStore();
  const name = s(f, 'business_name', 120), phone = s(f, 'phone', 40);
  if (!name || phone.replace(/\D/g, '').length < 7) return { error: 'Add your business name and a full phone number.' };
  const cur = await getReseller(u.id);
  if (cur && cur.status !== 'rejected') return { error: 'You have already applied.' };
  await query(`insert into store_resellers (user_id, business_name, phone, website, about, status) values ($1,$2,$3,$4,$5,'pending')
    on conflict (user_id) do update set business_name = excluded.business_name, phone = excluded.phone, website = excluded.website, about = excluded.about, status = 'pending'`,
    [u.id, name, phone, s(f, 'website', 200) || null, s(f, 'about', 800) || null]);
  revalidatePath('/reseller');
  return { ok: 'Application sent. We will review it shortly.' };
}

export async function topUp(f: FormData): Promise<ActionResult> {
  const u = await requireUser();
  const rs = await getReseller(u.id);
  if (rs?.status !== 'approved') return { error: 'Your reseller account is not active yet.' };
  const amount = Math.round(Number(s(f, 'amount').replace(/[,₦\s]/g, '')) * 100);
  if (!Number.isFinite(amount) || amount < 100000) return { error: 'Enter the amount you sent (at least ₦1,000).' };
  const proof = f.get('proof');
  if (!(proof instanceof File) || proof.size === 0) return { error: 'Upload the screenshot of your transfer.' };
  try {
    const img = await saveImage(proof, 'proof', null);
    await requestTopup(u.id, amount, img);
  } catch (e: any) { return { error: e?.message ? String(e.message) : 'Upload failed. Try again.' }; }
  revalidatePath('/reseller');
  return { ok: 'Top-up sent. Your wallet is credited as soon as we confirm the transfer.' };
}

export async function newKey(f: FormData): Promise<{ key?: string; error?: string }> {
  const u = await requireUser();
  const rs = await getReseller(u.id);
  if (rs?.status !== 'approved') return { error: 'Your reseller account is not active.' };
  const key = await createApiKey(u.id, s(f, 'label', 60));
  revalidatePath('/reseller');
  return { key };
}

export async function dropKey(f: FormData) {
  const u = await requireUser();
  await revokeApiKey(u.id, s(f, 'id', 40));
  revalidatePath('/reseller');
}

/** Places a wallet-paid order from the dashboard, for resellers without a website. */
export async function orderForCustomer(f: FormData): Promise<ActionResult> {
  const u = await requireUser();
  const rs = await getReseller(u.id);
  if (rs?.status !== 'approved') return { error: 'Your reseller account is not active.' };
  const product = await getProduct(s(f, 'product', 40));
  if (!product || !product.active) return { error: 'Choose a gift.' };
  const qty = Math.round(Number(s(f, 'qty')) || 1);
  if (qty < 1 || qty > 50) return { error: 'Choose a quantity from 1 to 50.' };
  const design = pickDesign(product, s(f, 'design', 4));
  if ('error' in design) return { error: `This gift has designs. ${design.error}` };
  const size = pickSize(product, s(f, 'size', 40));
  if ('error' in size) return { error: `This gift has sizes. ${size.error}` };
  const code = s(f, 'country', 2).toUpperCase();
  const d = {
    recipientName: s(f, 'recipient_name', 120), recipientPhone: s(f, 'recipient_phone', 40), street: s(f, 'street', 400),
    apartment: s(f, 'apartment', 160), city: s(f, 'city', 120), state: s(f, 'state', 120), zip: s(f, 'zip', 30),
  };
  const missing = Object.entries({ "recipient's name": d.recipientName, "recipient's phone": d.recipientPhone, 'street address': d.street, city: d.city }).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return { error: `Please fill in the ${missing.join(', ')}.` };
  if (d.recipientPhone.replace(/\D/g, '').length < 7) return { error: 'Enter the full phone number.' };
  if (!COUNTRIES[code]) return { error: 'Choose a country.' };
  const on = s(f, 'deliver_on', 10);
  const res = await placeResellerOrder(rs, {
    product, qty, reference: s(f, 'reference', 80) || null, senderName: s(f, 'sender_name', 120), ...d, country: COUNTRIES[code].name,
    notes: s(f, 'notes', 600), loveNote: s(f, 'love_note', 600), deliverOn: /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : null, chosenImage: design.image, size: size.size,
  });
  if (!res.ok) return { error: res.error };
  revalidatePath('/reseller');
  return { ok: `Order ${res.order.number} placed. ₦${(res.order.totalKobo / 100).toLocaleString()} was taken from your wallet (balance ₦${(res.balanceKobo / 100).toLocaleString()}). Share the tracking link from Recent orders with your customer.` };
}
