import 'server-only';
import { randomBytes } from 'node:crypto';
import { query } from './server';
import { couponDiscount, zoneFor, type Addon, type CouponRule, type Zone } from './giftprice';

/** Where customers send money. Shown on every order form. */
export const BANK = { bank: 'Access Bank', number: '1690222703', name: 'Ugabi Oghenakhogie Divine' };
export const WHATSAPP = '2349035206681';
export const hasDb = () => !!process.env.DATABASE_URL;

export type OrderStatus = 'awaiting_payment' | 'confirmed' | 'shipped' | 'delivered' | 'rejected';
export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Waiting for admin to confirm payment',
  confirmed: 'Payment confirmed · preparing your gift',
  shipped: 'Shipped · on the way',
  delivered: 'Delivered',
  rejected: 'Payment not confirmed',
};
export const SHORT_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Awaiting payment check', confirmed: 'Payment confirmed', shipped: 'Shipped', delivered: 'Delivered', rejected: 'Rejected',
};
export const STEPS: [OrderStatus, string][] = [['awaiting_payment', 'Order placed'], ['confirmed', 'Payment confirmed'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
export const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

/* ---------- tables (created automatically on first use) ---------- */
const DDL = [
  `create table if not exists store_products (
     id uuid primary key default gen_random_uuid(), name text not null, category text not null default 'more', description text not null default '',
     price_kobo bigint not null check (price_kobo >= 0), delivery_kobo bigint not null default 0 check (delivery_kobo >= 0),
     same_day boolean not null default false, delivery_text text not null default '2-10 days', active boolean not null default true,
     featured int not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  `create table if not exists store_images (
     id uuid primary key default gen_random_uuid(), product_id uuid references store_products on delete cascade,
     kind text not null default 'product' check (kind in ('product','proof')), mime text not null, data bytea not null,
     position int not null default 0, created_at timestamptz not null default now())`,
  `create index if not exists store_images_product on store_images (product_id, position)`,
  `create table if not exists store_orders (
     id uuid primary key default gen_random_uuid(), number text not null unique, access_key text not null,
     product_id uuid references store_products on delete set null, product_name text not null, unit_kobo bigint not null, delivery_kobo bigint not null,
     qty int not null default 1 check (qty between 1 and 50), total_kobo bigint not null, customer_id uuid,
     sender_name text not null, sender_email text not null, sender_phone text not null,
     recipient_name text not null, recipient_phone text not null, street text not null, apartment text, city text not null, state text,
     country text not null, zip text, notes text, love_note text, deliver_on date, proof_image uuid references store_images on delete set null,
     status text not null default 'awaiting_payment' check (status in ('awaiting_payment','confirmed','shipped','delivered','rejected')),
     admin_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  `create index if not exists store_orders_status on store_orders (status, created_at desc)`,
  `create table if not exists store_order_events (
     id bigserial primary key, order_id uuid not null references store_orders on delete cascade, status text not null, note text, at timestamptz not null default now())`,
  `create table if not exists store_reviews (
     id uuid primary key default gen_random_uuid(), name text not null, city text, text text not null, rating int not null default 5 check (rating between 1 and 5),
     image uuid references store_images on delete set null, active boolean not null default true, created_at timestamptz not null default now())`,
  `create table if not exists store_resellers (
     user_id uuid primary key, business_name text not null, phone text not null, website text, about text,
     status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
     discount_bps int not null default 1500 check (discount_bps between 0 and 9000), balance_kobo bigint not null default 0 check (balance_kobo >= 0),
     admin_note text, created_at timestamptz not null default now(), approved_at timestamptz)`,
  `create table if not exists store_api_keys (
     id uuid primary key default gen_random_uuid(), user_id uuid not null, prefix text not null, key_hash text not null unique, label text,
     created_at timestamptz not null default now(), last_used_at timestamptz, revoked_at timestamptz)`,
  `create index if not exists store_api_keys_user on store_api_keys (user_id)`,
  `create table if not exists store_wallet_tx (
     id uuid primary key default gen_random_uuid(), user_id uuid not null, kind text not null check (kind in ('topup','order','refund','adjust')),
     amount_kobo bigint not null, status text not null default 'approved' check (status in ('pending','approved','rejected')),
     proof_image uuid references store_images on delete set null, order_id uuid, note text, created_at timestamptz not null default now(), reviewed_at timestamptz)`,
  `create index if not exists store_wallet_tx_user on store_wallet_tx (user_id, created_at desc)`,
  `alter table store_orders add column if not exists reseller_id uuid`,
  `alter table store_orders add column if not exists reseller_ref text`,
  `alter table store_orders add column if not exists retail_unit_kobo bigint`,
  `alter table store_orders add column if not exists wallet_paid boolean not null default false`,
  `alter table store_orders add column if not exists refunded boolean not null default false`,
  `create index if not exists store_orders_reseller on store_orders (reseller_id, created_at desc)`,
  `create unique index if not exists store_orders_reseller_ref on store_orders (reseller_id, reseller_ref) where reseller_ref is not null`,
  `alter table store_products add column if not exists pick_design boolean not null default false`,
  `alter table store_orders add column if not exists chosen_image uuid`,
  `alter table store_images add column if not exists label text`,
  `alter table store_products add column if not exists sizes jsonb not null default '[]'`,
  `alter table store_orders add column if not exists size_name text`,
  `alter table store_reviews add column if not exists product_id uuid references store_products on delete set null`,
  `alter table store_reviews add column if not exists order_id uuid references store_orders on delete set null`,
  `create unique index if not exists store_reviews_order on store_reviews (order_id) where order_id is not null`,
  `create index if not exists store_reviews_product on store_reviews (product_id, created_at desc)`,
  `alter table store_products add column if not exists compare_kobo bigint`,
  `create table if not exists store_addons (
     id uuid primary key default gen_random_uuid(), name text not null, price_kobo bigint not null check (price_kobo >= 0), image uuid references store_images on delete set null,
     active boolean not null default true, position int not null default 0, created_at timestamptz not null default now())`,
  `create table if not exists store_coupons (
     id uuid primary key default gen_random_uuid(), code text not null, kind text not null check (kind in ('percent','amount')), value bigint not null check (value > 0),
     min_kobo bigint not null default 0, max_uses int, used int not null default 0, starts_at timestamptz, ends_at timestamptz,
     active boolean not null default true, note text, created_at timestamptz not null default now())`,
  `create unique index if not exists store_coupons_code on store_coupons (upper(code))`,
  `create table if not exists store_zones (
     id uuid primary key default gen_random_uuid(), name text not null, country text not null default 'NG', states text[] not null default '{}',
     extra_kobo bigint not null default 0 check (extra_kobo >= 0), position int not null default 0, created_at timestamptz not null default now())`,
  `alter table store_orders add column if not exists addons jsonb not null default '[]'`,
  `alter table store_orders add column if not exists addons_kobo bigint not null default 0`,
  `alter table store_orders add column if not exists coupon_code text`,
  `alter table store_orders add column if not exists discount_kobo bigint not null default 0`,
  `alter table store_orders add column if not exists zone_name text`,
  `alter table store_orders add column if not exists zone_kobo bigint not null default 0`,
  `alter table store_orders add column if not exists anonymous boolean not null default false`,
  `alter table store_orders add column if not exists time_slot text`,
  `alter table store_orders add column if not exists delivery_photo uuid references store_images on delete set null`,
  `do $$ begin
     if not exists (select 1 from pg_constraint where conname = 'store_images_kind_v2') then
       alter table store_images drop constraint if exists store_images_kind_check;
       alter table store_images add constraint store_images_kind_v2 check (kind in ('product','proof','delivery'));
     end if;
   end $$`,
  `create table if not exists store_settings (key text primary key, value jsonb, updated_at timestamptz not null default now())`,
  `create table if not exists store_ticker (
     id uuid primary key default gen_random_uuid(), text text not null, url text, position int not null default 0, active boolean not null default true, created_at timestamptz not null default now())`,
  `create table if not exists store_announcements (
     id uuid primary key default gen_random_uuid(), title text not null, body text not null default '', image uuid references store_images on delete set null,
     button_text text, button_url text, audience text not null default 'everyone' check (audience in ('everyone','customers','resellers')),
     starts_at timestamptz, ends_at timestamptz, active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  // fill the top bar with the starting messages once; after that the admin is in charge, even if they delete them all
  `with s as (insert into store_settings (key, value) values ('ticker_seeded', 'true') on conflict do nothing returning key)
   insert into store_ticker (text, url, position) select t.text, t.url, t.pos from s, (values
     ('Pay in naira by bank transfer', null::text, 1), ('Delivery fee shown upfront', null, 2), ('Track every gift from order to doorstep', null, 3),
     ('Same day delivery on selected gifts', null, 4), ('Add a love note to every gift', null, 5), ('Chat with us on WhatsApp', 'https://wa.me/2349035206681', 6)) as t(text, url, pos)`,
];
let ready: Promise<void> | null = null;
export function ensureStore(): Promise<void> {
  if (!hasDb()) return Promise.resolve();
  ready ??= (async () => {
    for (const s of DDL) {
      try { await query(s); } catch (e: any) { if (!['42P07', '23505', '42710'].includes(e?.code)) throw e; } // already exists (parallel cold start)
    }
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

/* ---------- products ---------- */
export interface StoreProduct {
  id: string; name: string; category: string; description: string; priceKobo: number; deliveryKobo: number;
  sameDay: boolean; deliveryText: string; active: boolean; featured: number; images: string[]; createdAt: string; pickDesign: boolean;
  /** the old price shown crossed out when the gift is on sale */ compareKobo: number | null;
  /** design names, same order as images ('' = not named) */ labels: string[];
  /** size options; extraKobo is added to the price */ sizes: Size[];
}
export interface Size { name: string; extraKobo: number }
export const designName = (p: { labels: string[] }, i: number) => p.labels[i] || `Design ${i + 1}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

export const toProduct = (r: any): StoreProduct => ({
  id: r.id, name: r.name, category: r.category, description: r.description ?? '', priceKobo: Number(r.price_kobo), deliveryKobo: Number(r.delivery_kobo),
  sameDay: r.same_day, deliveryText: r.delivery_text, active: r.active, featured: r.featured, images: r.images ?? [], createdAt: r.created_at, pickDesign: !!r.pick_design,
  compareKobo: r.compare_kobo != null && Number(r.compare_kobo) > Number(r.price_kobo) ? Number(r.compare_kobo) : null,
  labels: r.labels ?? [], sizes: Array.isArray(r.sizes) ? r.sizes.map((x: any) => ({ name: String(x.name), extraKobo: Number(x.extraKobo) || 0 })) : [],
});
export const PRODUCT_SELECT = `select p.*, coalesce((select array_agg(i.id::text order by i.position, i.created_at) from store_images i where i.product_id = p.id and i.kind = 'product'), '{}'::text[]) as images,
  coalesce((select array_agg(coalesce(i.label, '') order by i.position, i.created_at) from store_images i where i.product_id = p.id and i.kind = 'product'), '{}'::text[]) as labels from store_products p`;
const SORTS: Record<string, string> = {
  featured: 'p.featured desc, p.created_at desc', low: 'p.price_kobo asc', high: 'p.price_kobo desc', new: 'p.created_at desc',
};

export async function listProducts(o: { q?: string; cat?: string; speed?: string; sort?: string; all?: boolean } = {}): Promise<StoreProduct[]> {
  if (!hasDb()) return [];
  await ensureStore();
  const q = (o.q ?? '').trim().slice(0, 80), cat = (o.cat ?? '').trim(), speed = o.speed === 'same' || o.speed === 'days' ? o.speed : '';
  const rows = await query(
    `${PRODUCT_SELECT} where ($1::boolean or p.active) and ($2 = '' or p.name ilike $3 or p.description ilike $3 or p.category ilike $3)
       and ($4 = '' or p.category = $4) and ($5 = '' or ($5 = 'same' and p.same_day) or ($5 = 'days' and not p.same_day))
     order by ${SORTS[o.sort ?? ''] ?? SORTS.featured} limit 500`,
    [!!o.all, q, `%${q}%`, cat, speed]);
  return rows.map(toProduct);
}
export async function productCategories(): Promise<string[]> {
  if (!hasDb()) return [];
  await ensureStore();
  return (await query('select distinct category from store_products where active order by category')).map((r) => r.category);
}
export async function getProduct(id: string): Promise<StoreProduct | null> {
  if (!hasDb() || !isUuid(id)) return null;
  await ensureStore();
  const [r] = await query(`${PRODUCT_SELECT} where p.id = $1`, [id]);
  return r ? toProduct(r) : null;
}

/* ---------- images (stored in Postgres, served by /api/img/[id]) ---------- */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export async function saveImage(file: File, kind: 'product' | 'proof' | 'delivery', productId: string | null, position = 0): Promise<string> {
  if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(file.type)) throw new Error('Please upload a picture (JPG, PNG or WebP).');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('That picture is too large. Please use one under 4 MB.');
  const b64 = Buffer.from(await file.arrayBuffer()).toString('base64');
  const [r] = await query(`insert into store_images (product_id, kind, mime, data, position) values ($1, $2, $3, decode($4, 'base64'), $5) returning id`,
    [productId, kind, file.type.slice(0, 60), b64, position]);
  return r.id;
}
export async function loadImage(id: string): Promise<{ mime: string; kind: string; data: Buffer } | null> {
  if (!hasDb() || !isUuid(id)) return null;
  await ensureStore();
  const [r] = await query(`select mime, kind, encode(data, 'base64') as b64 from store_images where id = $1`, [id]);
  return r ? { mime: r.mime, kind: r.kind, data: Buffer.from(r.b64, 'base64') } : null;
}

/* ---------- orders ---------- */
export interface StoreOrder {
  id: string; number: string; accessKey: string; productId: string | null; productName: string; productImage: string | null;
  unitKobo: number; deliveryKobo: number; qty: number; totalKobo: number; customerId: string | null;
  senderName: string; senderEmail: string; senderPhone: string; recipientName: string; recipientPhone: string;
  street: string; apartment: string | null; city: string; state: string | null; country: string; zip: string | null;
  notes: string | null; loveNote: string | null; deliverOn: string | null; proofImage: string | null;
  status: OrderStatus; adminNote: string | null; createdAt: string; events: { status: OrderStatus; note: string | null; at: string }[];
  chosenImage: string | null; chosenDesign: number | null; chosenLabel: string | null; sizeName: string | null;
  resellerId: string | null; resellerRef: string | null; resellerName: string | null; retailUnitKobo: number | null; walletPaid: boolean; refunded: boolean; reviewed: boolean;
  addons: { name: string; priceKobo: number }[]; addonsKobo: number; couponCode: string | null; discountKobo: number;
  zoneName: string | null; zoneKobo: number; anonymous: boolean; timeSlot: string | null; deliveryPhoto: string | null;
}
/** What the customer picked, e.g. "White · 4PCS" */
export const choiceText = (o: StoreOrder) => [o.chosenImage ? (o.chosenLabel || `Design ${o.chosenDesign ?? '?'}`) : null, o.sizeName].filter(Boolean).join(' · ');
export const ORDER_SELECT = `select o.*,
  (select i.id::text from store_images i where i.product_id = o.product_id and i.kind = 'product' order by i.position, i.created_at limit 1) as product_image,
  coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'note', e.note, 'at', e.at) order by e.at) from store_order_events e where e.order_id = o.id), '[]') as events,
  (select r.business_name from store_resellers r where r.user_id = o.reseller_id) as reseller_name,
  (select x.n from (select i.id, row_number() over (order by i.position, i.created_at) as n from store_images i where i.product_id = o.product_id and i.kind = 'product') x where x.id = o.chosen_image) as chosen_design,
  (select i.label from store_images i where i.id = o.chosen_image) as chosen_label,
  exists (select 1 from store_reviews rv where rv.order_id = o.id) as reviewed
  from store_orders o`;
export const toOrder = (r: any): StoreOrder => ({
  id: r.id, number: r.number, accessKey: r.access_key, productId: r.product_id, productName: r.product_name, productImage: r.product_image,
  unitKobo: Number(r.unit_kobo), deliveryKobo: Number(r.delivery_kobo), qty: r.qty, totalKobo: Number(r.total_kobo), customerId: r.customer_id,
  senderName: r.sender_name, senderEmail: r.sender_email, senderPhone: r.sender_phone, recipientName: r.recipient_name, recipientPhone: r.recipient_phone,
  street: r.street, apartment: r.apartment, city: r.city, state: r.state, country: r.country, zip: r.zip, notes: r.notes, loveNote: r.love_note,
  deliverOn: r.deliver_on ? String(r.deliver_on).slice(0, 10) : null, proofImage: r.proof_image, status: r.status, adminNote: r.admin_note,
  createdAt: r.created_at, events: r.events ?? [],
  chosenImage: r.chosen_image ?? null, chosenDesign: r.chosen_design == null ? null : Number(r.chosen_design),
  chosenLabel: r.chosen_label || null, sizeName: r.size_name ?? null, reviewed: !!r.reviewed,
  addons: Array.isArray(r.addons) ? r.addons.map((a: any) => ({ name: String(a.name), priceKobo: Number(a.priceKobo) || 0 })) : [],
  addonsKobo: Number(r.addons_kobo ?? 0), couponCode: r.coupon_code ?? null, discountKobo: Number(r.discount_kobo ?? 0),
  zoneName: r.zone_name ?? null, zoneKobo: Number(r.zone_kobo ?? 0), anonymous: !!r.anonymous, timeSlot: r.time_slot ?? null, deliveryPhoto: r.delivery_photo ?? null,
  resellerId: r.reseller_id ?? null, resellerRef: r.reseller_ref ?? null, resellerName: r.reseller_name ?? null,
  retailUnitKobo: r.retail_unit_kobo == null ? null : Number(r.retail_unit_kobo), walletPaid: !!r.wallet_paid, refunded: !!r.refunded,
});

export interface NewOrder {
  product: StoreProduct; qty: number; customerId: string | null;
  senderName: string; senderEmail: string; senderPhone: string; recipientName: string; recipientPhone: string;
  street: string; apartment: string; city: string; state: string; country: string; zip: string; notes: string; loveNote: string; deliverOn: string | null;
  proof: File; chosenImage: string | null; size: Size | null;
  /** codes as typed by the customer: add-on ids, coupon, ISO country code */
  addonIds: string[]; coupon: string; countryCode: string; anonymous: boolean; timeSlot: string;
}
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const orderNumber = () => 'DG' + Array.from(randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join('');

/** Prices always come from the database copy of the product, never from the browser. */
export class OrderError extends Error {}

/** Prices always come from the database copy of the product, add-ons, zones and coupons, never from the browser. */
export async function createOrder(o: NewOrder): Promise<{ number: string; key: string; order: StoreOrder }> {
  await ensureStore();
  const unit = o.product.priceKobo + (o.size?.extraKobo ?? 0);
  const ids = [...new Set(o.addonIds.filter(isUuid))].slice(0, 20);
  const addons = ids.length ? (await listAddons()).filter((a) => ids.includes(a.id)) : [];
  const addonsKobo = addons.reduce((t, a) => t + a.priceKobo, 0);
  const zone = zoneFor(await listZones(), o.countryCode, o.state);
  const delivery = o.product.deliveryKobo + (zone?.extraKobo ?? 0);
  const subtotal = unit * o.qty + addonsKobo;

  // a coupon is checked, then its use is counted in one step so the last use cannot be taken twice
  let discount = 0, couponCode: string | null = null;
  const c = o.coupon.trim() ? await findCoupon(o.coupon) : null;
  if (o.coupon.trim()) {
    if (!c) throw new OrderError('That coupon code is not valid or has expired.');
    if (subtotal < c.minKobo) throw new OrderError(`That coupon needs an order of at least ₦${(c.minKobo / 100).toLocaleString('en-US')}.`);
  }
  const proof = await saveImage(o.proof, 'proof', null);
  if (c) {
    const [used] = await query(`update store_coupons set used = used + 1 where id = $1 and active and (max_uses is null or used < max_uses) returning id`, [c.id]);
    if (!used) throw new OrderError('That coupon has been fully used.');
    discount = couponDiscount(c, subtotal); couponCode = c.code;
  }
  const total = subtotal - discount + delivery;
  const key = randomBytes(12).toString('hex');
  for (let attempt = 0; attempt < 5; attempt++) {
    const number = orderNumber();
    try {
      const [r] = await query(
        `insert into store_orders (number, access_key, product_id, product_name, unit_kobo, delivery_kobo, qty, total_kobo, customer_id,
           sender_name, sender_email, sender_phone, recipient_name, recipient_phone, street, apartment, city, state, country, zip, notes, love_note, deliver_on, proof_image, chosen_image, size_name,
           addons, addons_kobo, coupon_code, discount_kobo, zone_name, zone_kobo, anonymous, time_slot)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27::jsonb,$28,$29,$30,$31,$32,$33,$34) returning id`,
        [number, key, o.product.id, o.product.name, unit, delivery, o.qty, total, o.customerId, o.senderName, o.senderEmail, o.senderPhone,
          o.recipientName, o.recipientPhone, o.street, o.apartment || null, o.city, o.state || null, o.country, o.zip || null, o.notes || null,
          o.loveNote || null, o.deliverOn, proof, o.chosenImage, o.size?.name ?? null,
          JSON.stringify(addons.map((a) => ({ id: a.id, name: a.name, priceKobo: a.priceKobo }))), addonsKobo, couponCode, discount,
          zone?.name ?? null, zone?.extraKobo ?? 0, o.anonymous, o.timeSlot || null]);
      await query(`insert into store_order_events (order_id, status, note) values ($1, 'awaiting_payment', 'Order placed with payment screenshot')`, [r.id]);
      const [row] = await query(`${ORDER_SELECT} where o.id = $1`, [r.id]);
      return { number, key, order: toOrder(row) };
    } catch (e: any) { if (e?.code !== '23505') throw e; }
  }
  if (couponCode) await query(`update store_coupons set used = greatest(used - 1, 0) where upper(code) = upper($1)`, [couponCode]);
  throw new Error('Could not create an order number. Please try again.');
}

/* ---------- add-ons, delivery zones, coupons ---------- */
export async function listAddons(all = false): Promise<(Addon & { active: boolean })[]> {
  if (!hasDb()) return [];
  await ensureStore();
  return (await query(`select * from store_addons where ($1::boolean or active) order by position, created_at`, [all])).map((r) => ({
    id: r.id, name: r.name, priceKobo: Number(r.price_kobo), image: r.image, active: r.active }));
}
export async function listZones(): Promise<Zone[]> {
  if (!hasDb()) return [];
  await ensureStore();
  return (await query(`select * from store_zones order by position, created_at`)).map((r) => ({
    id: r.id, name: r.name, country: r.country, states: r.states ?? [], extraKobo: Number(r.extra_kobo) }));
}
export interface Coupon extends CouponRule { id: string; maxUses: number | null; used: number; startsAt: string | null; endsAt: string | null; active: boolean; note: string | null }
const toCoupon = (r: any): Coupon => ({ id: r.id, code: r.code, kind: r.kind, value: Number(r.value), minKobo: Number(r.min_kobo), maxUses: r.max_uses, used: r.used,
  startsAt: r.starts_at, endsAt: r.ends_at, active: r.active, note: r.note });
/** A coupon that can be used right now, or null. */
export async function findCoupon(code: string): Promise<Coupon | null> {
  const c = code.trim().slice(0, 40);
  if (!hasDb() || !c) return null;
  await ensureStore();
  const [r] = await query(`select * from store_coupons where upper(code) = upper($1) and active and (max_uses is null or used < max_uses)
    and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())`, [c]);
  return r ? toCoupon(r) : null;
}
export async function listCoupons(): Promise<Coupon[]> {
  await ensureStore();
  return (await query(`select * from store_coupons order by created_at desc limit 200`)).map(toCoupon);
}

export async function getOrderById(id: string): Promise<StoreOrder | null> {
  if (!hasDb() || !isUuid(id)) return null;
  await ensureStore();
  const [r] = await query(`${ORDER_SELECT} where o.id = $1`, [id]);
  return r ? toOrder(r) : null;
}
export async function getOrderByNumber(number: string): Promise<StoreOrder | null> {
  if (!hasDb()) return null;
  await ensureStore();
  const [r] = await query(`${ORDER_SELECT} where o.number = $1`, [number.trim().toUpperCase().slice(0, 20)]);
  return r ? toOrder(r) : null;
}
export async function ordersForUser(userId: string, email: string): Promise<StoreOrder[]> {
  if (!hasDb()) return [];
  await ensureStore();
  return (await query(`${ORDER_SELECT} where o.customer_id = $1 or lower(o.sender_email) = lower($2) order by o.created_at desc limit 100`, [userId, email])).map(toOrder);
}
export async function listOrders(status: string, q: string): Promise<StoreOrder[]> {
  await ensureStore();
  const s = STATUSES.includes(status as OrderStatus) ? status : '';
  const t = q.trim().slice(0, 80);
  return (await query(
    `${ORDER_SELECT} where ($1 = '' or o.status = $1) and ($2 = '' or o.number ilike $3 or o.sender_name ilike $3 or o.sender_phone ilike $3 or o.sender_email ilike $3 or o.recipient_name ilike $3)
     order by o.created_at desc limit 200`, [s, t, `%${t}%`])).map(toOrder);
}
export async function orderCounts(): Promise<Record<string, number>> {
  if (!hasDb()) return {};
  await ensureStore();
  const rows = await query('select status, count(*)::int as n from store_orders group by status');
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}
export async function setOrderStatus(id: string, status: OrderStatus, note: string | null) {
  await ensureStore();
  await query('update store_orders set status = $2, admin_note = coalesce($3, admin_note), updated_at = now() where id = $1', [id, status, note]);
  await query('insert into store_order_events (order_id, status, note) values ($1, $2, $3)', [id, status, note]);
}

/** Phone numbers compared by their last 10 digits, so +234 803... and 0803... match. */
export const samePhone = (a: string, b: string) => { const d = (s: string) => s.replace(/\D/g, '').slice(-10); return d(a).length >= 7 && d(a) === d(b); };

/* ---------- happy customers (real reviews the admin adds) ---------- */
export interface Review { id: string; name: string; city: string | null; text: string; rating: number; image: string | null; active: boolean; createdAt: string; productId: string | null; productName: string | null; verified: boolean }
const toReview = (r: any): Review => ({
  id: r.id, name: r.name, city: r.city, text: r.text, rating: r.rating, image: r.image, active: r.active, createdAt: r.created_at,
  productId: r.product_id ?? null, productName: r.product_name ?? null, verified: !!r.order_id,
});
export async function listReviews(all = false): Promise<Review[]> {
  if (!hasDb()) return [];
  await ensureStore();
  return (await query(`select v.*, p.name as product_name from store_reviews v left join store_products p on p.id = v.product_id
    where ($1::boolean or v.active) order by v.created_at desc limit ${all ? 300 : 60}`, [all])).map(toReview);
}
export async function productReviews(productId: string): Promise<{ list: Review[]; avg: number; count: number }> {
  if (!hasDb() || !isUuid(productId)) return { list: [], avg: 0, count: 0 };
  await ensureStore();
  const rows = await query(`select * from store_reviews where product_id = $1 and active order by created_at desc limit 50`, [productId]);
  const [s] = await query(`select count(*)::int as n, coalesce(avg(rating), 0)::float as a from store_reviews where product_id = $1 and active`, [productId]);
  return { list: rows.map(toReview), avg: Number(s.a), count: Number(s.n) };
}
/** A customer reviews a gift once their order has been delivered. One review per order, shown with "Verified purchase". */
export async function addOrderReview(o: StoreOrder, name: string, rating: number, text: string): Promise<boolean> {
  await ensureStore();
  const r = await query(`insert into store_reviews (name, text, rating, product_id, order_id) select $1, $2, $3, p.id, $4 from (select $5::uuid as id) x
    left join store_products p on p.id = x.id on conflict do nothing returning id`, [name, text, rating, o.id, o.productId]);
  return r.length > 0;
}
/** Other gifts to show under a product: same category first, then featured ones. */
export async function relatedProducts(p: StoreProduct, n = 8): Promise<StoreProduct[]> {
  if (!hasDb()) return [];
  await ensureStore();
  return (await query(`${PRODUCT_SELECT} where p.active and p.id <> $1 order by (p.category = $2) desc, p.featured desc, p.created_at desc limit $3`, [p.id, p.category, n])).map(toProduct);
}

/** Validates a customer's design choice. Returns the image id, null when the gift has no design choice, or an error message. */
export function pickDesign(p: StoreProduct, raw: string): { image: string | null } | { error: string } {
  if (!p.pickDesign || p.images.length < 2) return { image: null };
  const v = raw.trim();
  if (!v || /^(0|default)$/i.test(v)) return { image: null }; // "Default": no particular design, we send it as shown
  const byNumber = /^\d{1,2}$/.test(v) ? p.images[Number(v) - 1] : undefined;
  const img = byNumber ?? (p.images.includes(v) ? v : undefined);
  return img ? { image: img } : { error: `Choose a design (1 to ${p.images.length}), or Default.` };
}
/** Validates the size the customer picked (by name or 1-based number). Gifts without sizes return null. */
export function pickSize(p: StoreProduct, raw: string): { size: Size | null } | { error: string } {
  if (!p.sizes.length) return { size: null };
  const v = raw.trim();
  const size = p.sizes.find((x) => x.name.toLowerCase() === v.toLowerCase()) ?? (/^\d{1,2}$/.test(v) ? p.sizes[Number(v) - 1] : undefined);
  return size ? { size } : { error: `Choose a size: ${p.sizes.map((x) => x.name).join(', ')}.` };
}
/** "2PCS = 0" / "4PCS = 20000" lines from the admin form → sizes. */
export function parseSizes(text: string): Size[] {
  return text.split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 12).map((l) => {
    const m = l.match(/^(.*?)\s*(?:[=:]|\+)\s*₦?\s*([\d,.]+)\s*$/);
    const name = (m ? m[1] : l).trim().slice(0, 40);
    const extra = m ? Number(m[2].replace(/,/g, '')) : 0;
    return { name, extraKobo: Number.isFinite(extra) && extra > 0 ? Math.round(extra * 100) : 0 };
  }).filter((x) => x.name);
}
