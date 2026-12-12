'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/server';
import { createDuePayouts } from '@/lib/payouts';
import { logAdmin } from '@/lib/audit';

const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'AED'];

const v = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const num = (f: FormData, k: string) => { const n = Number(v(f, k)); if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid ${k}`); return n; };
const cur = (f: FormData) => { const c = v(f, 'currency').toUpperCase().slice(0, 3); if (!CURRENCIES.includes(c)) throw new Error('Unsupported currency'); return c; };
const audit = (actor: string, table: string, change: unknown) => query('insert into pricing_audit (actor, table_name, change) values ($1,$2,$3)', [actor, table, JSON.stringify(change)]);

export async function saveFx(f: FormData) {
  const a = await requireAdmin(); const c = cur(f); const r = num(f, 'rate');
  if (c === 'NGN' || r <= 0) throw new Error('Invalid rate');
  await query('insert into fx_rates (currency, ngn_per_unit, updated_by, updated_at) values ($1,$2,$3,now()) on conflict (currency) do update set ngn_per_unit = $2, updated_by = $3, updated_at = now()', [c, r, a.id]);
  await audit(a.id, 'fx_rates', { currency: c, ngn_per_unit: r }); revalidatePath('/admin/pricing');
}
export async function saveSettings(f: FormData) {
  const a = await requireAdmin();
  const s = { fx_buffer_bps: Math.round(num(f, 'buffer') * 100), default_margin_bps: Math.round(num(f, 'margin') * 100), delivery_margin_bps: Math.round(num(f, 'dmargin') * 100), round_to_kobo: Math.round(num(f, 'round') * 100) };
  if (s.round_to_kobo < 1) throw new Error('Rounding must be at least ₦0.01');
  await query('update pricing_settings set fx_buffer_bps=$1, default_margin_bps=$2, delivery_margin_bps=$3, round_to_kobo=$4, updated_by=$5, updated_at=now() where id=1', [s.fx_buffer_bps, s.default_margin_bps, s.delivery_margin_bps, s.round_to_kobo, a.id]);
  await audit(a.id, 'pricing_settings', s); revalidatePath('/admin/pricing');
}
export async function saveCategoryMargin(f: FormData) {
  const a = await requireAdmin(); const cat = v(f, 'category').toLowerCase(); const bps = Math.round(num(f, 'margin') * 100);
  if (!cat) throw new Error('Category required');
  await query('insert into category_margins (category, margin_bps) values ($1,$2) on conflict (category) do update set margin_bps = $2', [cat, bps]);
  await audit(a.id, 'category_margins', { category: cat, margin_bps: bps }); revalidatePath('/admin/pricing');
}

/** Parses an optional JSON box. Rejects anything that looks like a secret: keys live in Vercel, never here. */
function jsonField(f: FormData, k: string): object | null {
  const t = v(f, k); if (!t) return null;
  let o: any; try { o = JSON.parse(t); } catch { throw new Error('That box must be valid JSON, for example {"fromCountryCode":"US"}'); }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('That box must be a JSON object');
  if (/key|secret|token|password/i.test(JSON.stringify(Object.keys(o)))) throw new Error('Do not put keys or passwords here. Add them in Vercel environment variables.');
  return o;
}
const INTEGRATIONS = ['portal', 'api', 'cj', 'lulu', 'prodigi', 'gelato', 'printful', 'bigbuy'];
export async function addSupplier(f: FormData) {
  await requireAdmin();
  if (!INTEGRATIONS.includes(v(f, 'integration'))) throw new Error('Unknown integration');
  await query('insert into suppliers (name, country_code, currency, payout_method, integration, status, integration_config) values ($1,$2,$3,$4,$5,$6,$7)',
    [v(f, 'name'), v(f, 'country') || null, cur(f), v(f, 'payout'), v(f, 'integration'), 'pending', jsonField(f, 'config') && JSON.stringify(jsonField(f, 'config'))]);
  revalidatePath('/admin/suppliers');
}
export async function setSupplierStatus(f: FormData) {
  const a = await requireAdmin();
  const st = v(f, 'status'); if (!['pending', 'approved', 'suspended'].includes(st)) return;
  await query('update suppliers set status = $2 where id = $1', [v(f, 'id'), st]); await logAdmin(a.id, 'supplier.status', { id: v(f, 'id'), status: st }); revalidatePath('/admin/suppliers');
}

export async function addProduct(f: FormData) {
  const adm = await requireAdmin();
  const [sup] = await query('select id, currency from suppliers where id = $1', [v(f, 'supplier')]);
  if (!sup) throw new Error('Choose a supplier');
  const countries = f.getAll('countries').map(String);
  if (!countries.length) throw new Error('Choose at least one country this gift ships to');
  const margin = v(f, 'margin') ? Math.round(num(f, 'margin') * 100) : null;
  const [p] = await query('insert into products (name, category, description, perishable, same_day_capable, margin_bps_override, approved) values ($1,$2,$3,$4,$5,$6,$7) returning id',
    [v(f, 'name'), v(f, 'category').toLowerCase(), v(f, 'description') || null, f.has('perishable'), f.has('same'), margin, f.has('approved')]);
  const ref = jsonField(f, 'ref');
  const [o] = await query('insert into supplier_offers (product_id, supplier_id, cost_minor, currency, stock, supplier_ref) values ($1,$2,$3,$4,$5,$6) returning id',
    [p.id, sup.id, Math.round(num(f, 'cost') * 100), String(sup.currency).trim(), v(f, 'stock') ? Math.round(num(f, 'stock')) : null, ref ? JSON.stringify(ref) : null]);
  for (const c of countries) await query('insert into offer_destinations (offer_id, country_code) values ($1,$2) on conflict do nothing', [o.id, c]);
  await logAdmin(adm.id, 'product.add', { name: v(f, 'name') });
  revalidatePath('/admin/products');
}
export async function toggleProduct(f: FormData) {
  const a = await requireAdmin();
  const [p] = await query('update products set approved = not approved where id = $1 returning name, approved', [v(f, 'id')]); await logAdmin(a.id, 'product.approval', p); revalidatePath('/admin/products');
}

export async function setCountry(f: FormData) {
  await requireAdmin();
  await query('update countries set active = $2 where code = $1', [v(f, 'code'), v(f, 'active') === '1']); revalidatePath('/admin/delivery');
}
export async function addCity(f: FormData) {
  await requireAdmin();
  await query('insert into cities (country_code, name) values ($1,$2) on conflict do nothing', [v(f, 'country'), v(f, 'name')]); revalidatePath('/admin/delivery');
}
export async function saveRate(f: FormData) {
  const adm = await requireAdmin();
  const min = Math.round(num(f, 'min')), max = Math.round(num(f, 'max'));
  if (max < min) throw new Error('Maximum days cannot be less than minimum');
  await query(
    `insert into delivery_rates (supplier_id, country_code, city, method, cost_minor, currency, min_days, max_days, active) values ($1,$2,$3,$4,$5,$6,$7,$8,true)
     on conflict (supplier_id, country_code, city, method) do update set cost_minor=$5, currency=$6, min_days=$7, max_days=$8, active=true`,
    [v(f, 'supplier') || null, ...v(f, 'city').split('|'), v(f, 'method'), Math.round(num(f, 'cost') * 100), cur(f), min, max]);
  await logAdmin(adm.id, 'delivery.rate', { city: v(f, 'city'), method: v(f, 'method'), cost: v(f, 'cost'), currency: v(f, 'currency') });
  revalidatePath('/admin/delivery');
}
export async function toggleRate(f: FormData) {
  await requireAdmin(); await query('update delivery_rates set active = not active where id = $1', [v(f, 'id')]); revalidatePath('/admin/delivery');
}

const ORDER_STATUS: Record<number, string> = { 3: 'processing', 4: 'dispatched', 5: 'dispatched', 6: 'delivered' };
export async function advanceOrder(f: FormData) {
  const adm = await requireAdmin();
  const stage = Math.round(num(f, 'stage')); const id = v(f, 'id');
  if (stage < 3 || stage > 6) throw new Error('Invalid stage');
  const [o] = await query('select status from orders where id = $1', [id]);
  if (!o || o.status === 'pending_payment' || o.status === 'cancelled' || o.status === 'refunded') throw new Error('Order is not in a paid state');
  await query('insert into order_events (order_id, stage, note, actor) values ($1,$2,$3,$4)', [id, stage, v(f, 'note') || null, 'admin']);
  await query('update orders set status = $2 where id = $1', [id, ORDER_STATUS[stage]]);
  if (stage === 6) await query("update supplier_orders set status = 'delivered' where order_id = $1", [id]);
  await logAdmin(adm.id, 'order.stage', { id, stage });
  revalidatePath('/admin/orders'); revalidatePath('/admin');
}

export async function setRole(f: FormData) {
  const a = await requireAdmin();
  const role = v(f, 'role'); if (!['customer', 'vendor', 'admin'].includes(role)) return;
  if (v(f, 'id') === a.id && role !== 'admin') throw new Error('You cannot remove your own admin access');
  await query('update profiles set role = $2 where id = $1', [v(f, 'id'), role]); await logAdmin(a.id, 'user.role', { id: v(f, 'id'), role }); revalidatePath('/admin/customers');
}

export async function createPayouts() { await requireAdmin(); await createDuePayouts(); revalidatePath('/admin/payouts'); }
export async function markPayoutPaid(f: FormData) {
  const a = await requireAdmin(); await query("update supplier_payouts set status = 'paid' where id = $1", [v(f, 'id')]); await logAdmin(a.id, 'payout.paid', { id: v(f, 'id') }); revalidatePath('/admin/payouts');
}

export async function editProduct(f: FormData) {
  const a = await requireAdmin(); const id = v(f, 'id');
  const margin = v(f, 'margin') ? Math.round(num(f, 'margin') * 100) : null;
  await query('update products set name=$2, category=$3, description=$4, perishable=$5, same_day_capable=$6, margin_bps_override=$7, images=$8 where id=$1',
    [id, v(f, 'name'), v(f, 'category').toLowerCase(), v(f, 'description') || null, f.has('perishable'), f.has('same'), margin, v(f, 'images').split(/\s+/).filter((u) => /^https:\/\//.test(u))]);
  const ref = jsonField(f, 'ref');
  await query('update supplier_offers set cost_minor=$2, stock=$3, active=$4, supplier_ref=$5 where product_id=$1', [id, Math.round(num(f, 'cost') * 100), v(f, 'stock') ? Math.round(num(f, 'stock')) : null, f.has('active'), ref ? JSON.stringify(ref) : null]);
  const countries = f.getAll('countries').map(String);
  if (countries.length) {
    await query('delete from offer_destinations where offer_id in (select id from supplier_offers where product_id = $1)', [id]);
    for (const c of countries) await query('insert into offer_destinations (offer_id, country_code) select id, $2 from supplier_offers where product_id = $1 on conflict do nothing', [id, c]);
  }
  await logAdmin(a.id, 'product.edit', { id, name: v(f, 'name') }); revalidatePath('/admin/products');
}
export async function editSupplier(f: FormData) {
  const a = await requireAdmin();
  if (!INTEGRATIONS.includes(v(f, 'integration'))) throw new Error('Unknown integration');
  const cfg = jsonField(f, 'config');
  await query('update suppliers set name=$2, currency=$3, payout_method=$4, integration=$5, integration_config=$6 where id=$1', [v(f, 'id'), v(f, 'name'), cur(f), v(f, 'payout'), v(f, 'integration'), cfg ? JSON.stringify(cfg) : null]);
  await logAdmin(a.id, 'supplier.edit', { id: v(f, 'id'), name: v(f, 'name') }); revalidatePath('/admin/suppliers');
}
/** Same delivery price for every active city of a country (a starting point you can then fine-tune per city). */
export async function bulkRate(f: FormData) {
  const a = await requireAdmin();
  const min = Math.round(num(f, 'min')), max = Math.round(num(f, 'max')); if (max < min) throw new Error('Maximum days cannot be less than minimum');
  const country = v(f, 'country');
  await query(
    `insert into delivery_rates (supplier_id, country_code, city, method, cost_minor, currency, min_days, max_days, active)
     select null, $1, c.name, $2, $3, $4, $5, $6, true from cities c where c.country_code = $1 and c.active
     on conflict (supplier_id, country_code, city, method) do update set cost_minor=$3, currency=$4, min_days=$5, max_days=$6, active=true`,
    [country, v(f, 'method'), Math.round(num(f, 'cost') * 100), cur(f), min, max]);
  await logAdmin(a.id, 'delivery.bulk', { country, method: v(f, 'method'), cost: v(f, 'cost'), currency: v(f, 'currency') }); revalidatePath('/admin/delivery');
}
