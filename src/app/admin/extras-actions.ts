'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/server';
import { logAdmin } from '@/lib/audit';
import { ensureStore, isUuid, saveImage } from '@/lib/store';
import { NG_STATES } from '@/lib/giftprice';
import type { ActionResult } from '@/app/store-actions';

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
const kobo = (v: string) => { const n = Number(v.replace(/[,₦\s]/g, '')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };
/** "2026-12-24T09:00" from the form is Lagos time */
const lagos = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00+01:00` : null);
const done = (path: string) => { revalidatePath(path); revalidatePath('/gift/[id]', 'page'); };

/* ---------- add-ons ---------- */
export async function saveAddon(f: FormData): Promise<ActionResult> {
  const a = await requireAdmin();
  try {
    await ensureStore();
    const id = s(f, 'id'), name = s(f, 'name', 80), price = kobo(s(f, 'price'));
    if (!name) return { error: 'Give the add-on a name.' };
    if (!Number.isFinite(price) || price <= 0) return { error: 'Enter the price.' };
    const photo = f.get('photo');
    const image = photo instanceof File && photo.size > 0 ? await saveImage(photo, 'product', null) : null;
    const active = f.get('active') === 'on';
    if (id) {
      if (!isUuid(id)) return { error: 'Unknown add-on.' };
      await query('update store_addons set name=$2, price_kobo=$3, active=$4, image=coalesce($5, image) where id=$1', [id, name, price, active, image]);
    } else {
      await query('insert into store_addons (name, price_kobo, image, active, position) values ($1,$2,$3,$4,(select coalesce(max(position),0)+1 from store_addons))', [name, price, image, active]);
    }
    await logAdmin(a.id, id ? 'addon_updated' : 'addon_added', { name, price_kobo: price });
    done('/admin/addons');
    return { ok: id ? 'Saved.' : `"${name}" added. Customers can now add it to any gift.` };
  } catch (e: any) { return { error: e?.message ? String(e.message) : 'Could not save.' }; }
}
export async function deleteAddon(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id');
  if (isUuid(id) && f.get('confirm') === 'on') await query('delete from store_addons where id = $1', [id]);
  done('/admin/addons');
}

/* ---------- coupons ---------- */
export async function saveCoupon(f: FormData): Promise<ActionResult> {
  const a = await requireAdmin();
  try {
    await ensureStore();
    const code = s(f, 'code', 40).toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return { error: 'Use 3 to 40 letters or numbers for the code, like XMAS10.' };
    const kind = s(f, 'kind') === 'amount' ? 'amount' : 'percent';
    const raw = Number(s(f, 'value').replace(/[,₦%\s]/g, ''));
    if (!Number.isFinite(raw) || raw <= 0) return { error: 'Enter how much the coupon takes off.' };
    if (kind === 'percent' && raw > 90) return { error: 'A percentage coupon can take off up to 90%.' };
    const value = kind === 'percent' ? Math.round(raw) : Math.round(raw * 100);
    const min = kobo(s(f, 'min') || '0');
    const maxUses = s(f, 'max_uses') ? Math.max(1, Math.round(Number(s(f, 'max_uses')) || 1)) : null;
    await query(`insert into store_coupons (code, kind, value, min_kobo, max_uses, starts_at, ends_at, note) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [code, kind, value, Number.isFinite(min) ? min : 0, maxUses, lagos(s(f, 'starts')), lagos(s(f, 'ends')), s(f, 'note', 120) || null]);
    await logAdmin(a.id, 'coupon_added', { code, kind, value });
    revalidatePath('/admin/coupons');
    return { ok: `Coupon ${code} is ready. Share it with your customers.` };
  } catch (e: any) {
    if (e?.code === '23505') return { error: 'You already have a coupon with that code.' };
    return { error: e?.message ? String(e.message) : 'Could not save.' };
  }
}
export async function toggleCoupon(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id');
  if (isUuid(id)) await query('update store_coupons set active = not active where id = $1', [id]);
  revalidatePath('/admin/coupons');
}
export async function deleteCoupon(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id');
  if (isUuid(id) && f.get('confirm') === 'on') await query('delete from store_coupons where id = $1', [id]);
  revalidatePath('/admin/coupons');
}

/* ---------- delivery fees by location ---------- */
export async function saveZone(f: FormData): Promise<ActionResult> {
  const a = await requireAdmin();
  try {
    await ensureStore();
    const id = s(f, 'id'), name = s(f, 'name', 60);
    const where = s(f, 'where', 4); // 'NG' or '*'
    const country = where === '*' ? '*' : 'NG';
    const states = country === 'NG' ? f.getAll('states').map(String).filter((x) => NG_STATES.includes(x)) : [];
    const extra = kobo(s(f, 'extra') || '0');
    if (!name) return { error: 'Give this area a name, like "Abuja" or "Outside Nigeria".' };
    if (!Number.isFinite(extra)) return { error: 'Enter the extra delivery charge (0 is fine).' };
    if (id) {
      if (!isUuid(id)) return { error: 'Unknown area.' };
      await query('update store_zones set name=$2, country=$3, states=$4, extra_kobo=$5 where id=$1', [id, name, country, states, extra]);
    } else {
      await query('insert into store_zones (name, country, states, extra_kobo, position) values ($1,$2,$3,$4,(select coalesce(max(position),0)+1 from store_zones))', [name, country, states, extra]);
    }
    await logAdmin(a.id, 'zone_saved', { name, country, states, extra_kobo: extra });
    done('/admin/delivery-fees');
    return { ok: 'Saved. Customers see the new delivery fee as soon as they pick their state.' };
  } catch (e: any) { return { error: e?.message ? String(e.message) : 'Could not save.' }; }
}
export async function deleteZone(f: FormData) {
  await requireAdmin(); await ensureStore();
  const id = s(f, 'id');
  if (isUuid(id) && f.get('confirm') === 'on') await query('delete from store_zones where id = $1', [id]);
  done('/admin/delivery-fees');
}
