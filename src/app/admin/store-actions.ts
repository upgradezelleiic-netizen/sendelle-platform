'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/server';
import { logAdmin } from '@/lib/audit';
import { ensureStore, isUuid, saveImage, setOrderStatus, STATUSES, type OrderStatus } from '@/lib/store';
import type { ActionResult } from '@/app/store-actions';

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
const kobo = (f: FormData, k: string) => {
  const n = Number(s(f, k).replace(/[,₦\s]/g, ''));
  if (!Number.isFinite(n) || n < 0) throw new Error(`Enter a valid amount for ${k === 'price' ? 'the price' : 'delivery'}.`);
  return Math.round(n * 100);
};
const refresh = () => { revalidatePath('/'); revalidatePath('/shop'); revalidatePath('/admin/gifts'); };

/** Add a gift, or update one when an id is sent. New photos are appended after the existing ones. */
export async function saveStoreProduct(f: FormData): Promise<ActionResult> {
  const a = await requireAdmin();
  try {
    await ensureStore();
    const id = s(f, 'id');
    const name = s(f, 'name', 160), category = s(f, 'category', 60) || 'more', description = s(f, 'description', 4000);
    if (!name) return { error: 'Give the gift a name.' };
    const price = kobo(f, 'price'), delivery = kobo(f, 'delivery');
    if (price <= 0) return { error: 'Enter the price.' };
    const sameDay = f.get('same_day') === 'on', active = f.get('active') === 'on';
    const deliveryText = s(f, 'delivery_text', 40) || (sameDay ? 'Same day' : '2-10 days');
    const featured = Math.max(0, Math.min(999, Math.round(Number(s(f, 'featured')) || 0)));
    const photos = f.getAll('photos').filter((p): p is File => p instanceof File && p.size > 0);

    let pid = id;
    if (id) {
      if (!isUuid(id)) return { error: 'Unknown gift.' };
      await query(`update store_products set name=$2, category=$3, description=$4, price_kobo=$5, delivery_kobo=$6, same_day=$7, delivery_text=$8, active=$9, featured=$10, updated_at=now() where id=$1`,
        [id, name, category, description, price, delivery, sameDay, deliveryText, active, featured]);
    } else {
      if (!photos.length) return { error: 'Add at least one photo.' };
      const [r] = await query(`insert into store_products (name, category, description, price_kobo, delivery_kobo, same_day, delivery_text, active, featured) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
        [name, category, description, price, delivery, sameDay, deliveryText, active, featured]);
      pid = r.id;
    }
    const [{ n }] = await query(`select coalesce(max(position), -1) + 1 as n from store_images where product_id = $1`, [pid]);
    for (const [i, p] of photos.slice(0, 8).entries()) await saveImage(p, 'product', pid, Number(n) + i);
    await logAdmin(a.id, id ? 'gift_updated' : 'gift_added', { id: pid, name, price_kobo: price, photos: photos.length });
    refresh(); revalidatePath(`/gift/${pid}`);
    return { ok: id ? 'Saved.' : `"${name}" is now in the shop.` };
  } catch (e: any) {
    return { error: e?.message ? String(e.message) : 'Could not save. Try again.' };
  }
}

export async function deleteStoreImage(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'image');
  if (isUuid(id)) await query(`delete from store_images where id = $1 and kind = 'product'`, [id]);
  refresh();
}
export async function makeCoverImage(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'image'), pid = s(f, 'product');
  if (isUuid(id) && isUuid(pid)) await query(`update store_images set position = case when id = $1 then -1 else position + 1 end where product_id = $2 and kind = 'product'`, [id, pid]);
  refresh();
}
export async function deleteStoreProduct(f: FormData) {
  const a = await requireAdmin(); await ensureStore();
  const id = s(f, 'id');
  if (!isUuid(id) || f.get('confirm') !== 'on') return;
  await query('delete from store_products where id = $1', [id]); // orders keep their own copy of name and price
  await logAdmin(a.id, 'gift_deleted', { id });
  refresh();
}

/** Approve a payment, reject it, or move the order along. Each change is shown to the customer on their tracking page. */
export async function updateStoreOrder(f: FormData) {
  const a = await requireAdmin();
  const id = s(f, 'id'), status = s(f, 'status') as OrderStatus, note = s(f, 'note', 500) || null;
  if (!isUuid(id) || !STATUSES.includes(status)) return;
  await setOrderStatus(id, status, note);
  if (status === 'rejected') {
    const { refundOrder } = await import('@/lib/resellers');
    if (await refundOrder(id)) await setOrderStatus(id, 'rejected', 'Amount refunded to your reseller wallet');
  }
  await logAdmin(a.id, 'gift_order_status', { id, status, note });
  revalidatePath('/admin/gift-orders'); revalidatePath('/admin');
}

/** Add a real customer review (for example from a WhatsApp message). The photo is optional. */
export async function addReview(f: FormData): Promise<ActionResult> {
  const a = await requireAdmin();
  try {
    await ensureStore();
    const name = s(f, 'name', 80), city = s(f, 'city', 80), text = s(f, 'text', 600);
    const rating = Math.max(1, Math.min(5, Math.round(Number(s(f, 'rating')) || 5)));
    if (!name || !text) return { error: 'Add the customer name and what they said.' };
    const photo = f.get('photo');
    const image = photo instanceof File && photo.size > 0 ? await saveImage(photo, 'product', null) : null;
    await query('insert into store_reviews (name, city, text, rating, image) values ($1,$2,$3,$4,$5)', [name, city || null, text, rating, image]);
    await logAdmin(a.id, 'review_added', { name });
    revalidatePath('/'); revalidatePath('/admin/reviews');
    return { ok: 'Review added to your homepage.' };
  } catch (e: any) { return { error: e?.message ? String(e.message) : 'Could not save. Try again.' }; }
}
export async function toggleReview(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id'); if (!isUuid(id)) return;
  await query('update store_reviews set active = not active where id = $1', [id]);
  revalidatePath('/'); revalidatePath('/admin/reviews');
}
export async function deleteReview(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id'); if (!isUuid(id) || f.get('confirm') !== 'on') return;
  await query('delete from store_reviews where id = $1', [id]);
  revalidatePath('/'); revalidatePath('/admin/reviews');
}

/* ---------- resellers ---------- */
export async function reviewReseller(f: FormData) {
  const a = await requireAdmin(); await ensureStore();
  const id = s(f, 'id'), status = s(f, 'status'), note = s(f, 'note', 300) || null;
  if (!isUuid(id) || !['approved', 'rejected', 'suspended', 'pending'].includes(status)) return;
  const pct = Number(s(f, 'discount'));
  const bps = Number.isFinite(pct) && s(f, 'discount') !== '' ? Math.max(0, Math.min(90, pct)) * 100 : null;
  await query(`update store_resellers set status = $2, admin_note = coalesce($3, admin_note), discount_bps = coalesce($4, discount_bps),
    approved_at = case when $2 = 'approved' and approved_at is null then now() else approved_at end where user_id = $1`, [id, status, note, bps == null ? null : Math.round(bps)]);
  await logAdmin(a.id, 'reseller_status', { id, status, discount_bps: bps });
  revalidatePath('/admin/resellers');
}
export async function reviewTopupAction(f: FormData) {
  const a = await requireAdmin(); await ensureStore();
  const { reviewTopup } = await import('@/lib/resellers');
  const id = s(f, 'id'), approve = s(f, 'decision') === 'approve';
  const amt = Number(s(f, 'amount').replace(/[,₦\s]/g, ''));
  const ok = await reviewTopup(id, approve, approve && Number.isFinite(amt) && amt > 0 ? Math.round(amt * 100) : undefined);
  if (ok) await logAdmin(a.id, approve ? 'topup_approved' : 'topup_rejected', { id, amount: amt });
  revalidatePath('/admin/resellers'); revalidatePath('/admin');
}
export async function adjustWalletAction(f: FormData) {
  const a = await requireAdmin(); await ensureStore();
  const { adjustWallet } = await import('@/lib/resellers');
  const id = s(f, 'id'), amt = Number(s(f, 'amount').replace(/[,₦\s]/g, ''));
  if (!isUuid(id) || !Number.isFinite(amt) || amt === 0) return;
  if (await adjustWallet(id, Math.round(amt * 100), s(f, 'note', 200))) await logAdmin(a.id, 'wallet_adjust', { id, amount: amt });
  revalidatePath('/admin/resellers');
}
