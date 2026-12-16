'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/server';
import { logAdmin } from '@/lib/audit';
import { ensureStore, isUuid, parseSizes, saveImage, setOrderStatus, STATUSES, type OrderStatus } from '@/lib/store';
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
    const pickDesign = f.get('pick_design') === 'on';
    const sizes = JSON.stringify(parseSizes(s(f, 'sizes', 2000)));
    const photos = f.getAll('photos').filter((p): p is File => p instanceof File && p.size > 0);

    let pid = id;
    if (id) {
      if (!isUuid(id)) return { error: 'Unknown gift.' };
      await query(`update store_products set name=$2, category=$3, description=$4, price_kobo=$5, delivery_kobo=$6, same_day=$7, delivery_text=$8, active=$9, featured=$10, pick_design=$11, sizes=$12::jsonb, updated_at=now() where id=$1`,
        [id, name, category, description, price, delivery, sameDay, deliveryText, active, featured, pickDesign, sizes]);
      for (const { id: img } of await query(`select id::text as id from store_images where product_id = $1 and kind = 'product'`, [id])) {
        const v = f.get(`label_${img}`);
        if (typeof v === 'string') await query(`update store_images set label = $2 where id = $1`, [img, v.trim().slice(0, 40) || null]);
      }
    } else {
      if (!photos.length) return { error: 'Add at least one photo.' };
      const [r] = await query(`insert into store_products (name, category, description, price_kobo, delivery_kobo, same_day, delivery_text, active, featured, pick_design, sizes) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb) returning id`,
        [name, category, description, price, delivery, sameDay, deliveryText, active, featured, pickDesign, sizes]);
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
  // a photo a customer already chose is kept for their order, just removed from the gift
  if (isUuid(id)) await query(`with used as (update store_images set product_id = null where id = $1 and kind = 'product' and exists (select 1 from store_orders where chosen_image = $1) returning id)
    delete from store_images where id = $1 and kind = 'product' and not exists (select 1 from used)`, [id]);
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
  await query('update store_images set product_id = null where product_id = $1 and id in (select chosen_image from store_orders where chosen_image is not null)', [id]); // keep photos customers chose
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
    const product = s(f, 'product', 40);
    await query('insert into store_reviews (name, city, text, rating, image, product_id) values ($1,$2,$3,$4,$5,$6)', [name, city || null, text, rating, image, isUuid(product) ? product : null]);
    await logAdmin(a.id, 'review_added', { name });
    revalidatePath('/'); revalidatePath('/admin/reviews'); if (isUuid(product)) revalidatePath(`/gift/${product}`);
    return { ok: 'Review added.' };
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

/* ---------- announcements ---------- */
const refreshAll = () => { revalidatePath('/', 'layout'); revalidatePath('/admin/announcements'); };
const cleanUrl = (u: string) => (!u ? null : /^(https?:\/\/|\/)/i.test(u) ? u : `https://${u}`);
/** A datetime-local value is Lagos time (UTC+1, no daylight saving). */
const lagos = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00+01:00` : null);

export async function saveTicker(f: FormData) {
  const a = await requireAdmin(); await ensureStore();
  const id = s(f, 'id'), text = s(f, 'text', 140), url = cleanUrl(s(f, 'url', 300)), active = f.get('active') === 'on';
  if (!text) return;
  if (id && isUuid(id)) await query('update store_ticker set text = $2, url = $3, active = $4 where id = $1', [id, text, url, active]);
  else await query('insert into store_ticker (text, url, position) values ($1, $2, (select coalesce(max(position), 0) + 1 from store_ticker))', [text, url]);
  await logAdmin(a.id, 'ticker_saved', { id, text });
  refreshAll();
}
export async function moveTicker(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id'), dir = s(f, 'dir') === 'up' ? -1 : 1;
  if (!isUuid(id)) return;
  const rows = await query('select id from store_ticker order by position, created_at');
  const ids = rows.map((r) => r.id as string), i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await query('update store_ticker t set position = x.pos from unnest($1::uuid[]) with ordinality as x(id, pos) where t.id = x.id', [ids]);
  refreshAll();
}
export async function deleteTicker(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id'); if (isUuid(id)) await query('delete from store_ticker where id = $1', [id]);
  refreshAll();
}

export async function saveAnnouncement(f: FormData): Promise<ActionResult> {
  const a = await requireAdmin();
  try {
    await ensureStore();
    const id = s(f, 'id'), title = s(f, 'title', 120), body = s(f, 'body', 1000);
    if (!title) return { error: 'Give the announcement a title.' };
    const audience = ['everyone', 'customers', 'resellers'].includes(s(f, 'audience')) ? s(f, 'audience') : 'everyone';
    const start = lagos(s(f, 'starts_at')), end = lagos(s(f, 'ends_at'));
    if (start && end && Date.parse(end) <= Date.parse(start)) return { error: 'The end time must be after the start time.' };
    const btnText = s(f, 'button_text', 40) || null, btnUrl = cleanUrl(s(f, 'button_url', 300));
    if (btnText && !btnUrl) return { error: 'Add a link for the button, or leave the button text empty.' };
    const active = f.get('active') === 'on';
    const photo = f.get('image');
    const image = photo instanceof File && photo.size > 0 ? await saveImage(photo, 'product', null) : null;
    if (id) {
      if (!isUuid(id)) return { error: 'Unknown announcement.' };
      await query(`update store_announcements set title=$2, body=$3, image=coalesce($4, case when $11 then null else image end), button_text=$5, button_url=$6, audience=$7,
        starts_at=$8, ends_at=$9, active=$10, updated_at=now() where id=$1`, [id, title, body, image, btnText, btnUrl, audience, start, end, active, f.get('remove_image') === 'on']);
    } else {
      await query(`insert into store_announcements (title, body, image, button_text, button_url, audience, starts_at, ends_at, active) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [title, body, image, btnText, btnUrl, audience, start, end, active]);
    }
    await logAdmin(a.id, id ? 'announcement_updated' : 'announcement_added', { title, audience });
    refreshAll();
    return { ok: id ? 'Saved.' : 'Announcement created.' };
  } catch (e: any) { return { error: e?.message ? String(e.message) : 'Could not save. Try again.' }; }
}
export async function toggleAnnouncement(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id'); if (isUuid(id)) await query('update store_announcements set active = not active, updated_at = now() where id = $1', [id]);
  refreshAll();
}
export async function deleteAnnouncement(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id'); if (isUuid(id) && f.get('confirm') === 'on') await query('delete from store_announcements where id = $1', [id]);
  refreshAll();
}
