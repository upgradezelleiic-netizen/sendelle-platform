import 'server-only';
import { alertNewOrder } from './mail';
import { createHash, randomBytes } from 'node:crypto';
import { query } from './server';
import { ensureStore, hasDb, isUuid, ORDER_SELECT, orderNumber, toOrder, type Size, type StoreOrder, type StoreProduct } from './store';

export type ResellerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export interface Reseller {
  userId: string; businessName: string; phone: string; website: string | null; about: string | null; status: ResellerStatus;
  discountBps: number; balanceKobo: number; adminNote: string | null; createdAt: string; approvedAt: string | null; email?: string; fullName?: string | null;
}
const toReseller = (r: any): Reseller => ({
  userId: r.user_id, businessName: r.business_name, phone: r.phone, website: r.website, about: r.about, status: r.status,
  discountBps: r.discount_bps, balanceKobo: Number(r.balance_kobo), adminNote: r.admin_note, createdAt: r.created_at, approvedAt: r.approved_at,
  email: r.email, fullName: r.full_name,
});

/** Reseller price per item: the retail price minus the reseller's discount, rounded to whole naira. Delivery is charged in full. */
export const resellerUnit = (retailKobo: number, discountBps: number) => Math.round((retailKobo * (10000 - discountBps)) / 10000 / 100) * 100;

export async function getReseller(userId: string): Promise<Reseller | null> {
  if (!hasDb()) return null;
  await ensureStore();
  const [r] = await query('select r.*, p.email, p.full_name from store_resellers r left join profiles p on p.id = r.user_id where r.user_id = $1', [userId]);
  return r ? toReseller(r) : null;
}
export async function listResellers(): Promise<Reseller[]> {
  await ensureStore();
  return (await query(`select r.*, p.email, p.full_name from store_resellers r left join profiles p on p.id = r.user_id
    order by case r.status when 'pending' then 0 when 'approved' then 1 else 2 end, r.created_at desc limit 300`)).map(toReseller);
}

/* ---------- API keys: only a SHA-256 hash is stored; the full key is shown once ---------- */
const hashKey = (k: string) => createHash('sha256').update(k).digest('hex');
export async function createApiKey(userId: string, label: string): Promise<string> {
  await ensureStore();
  const key = 'dg_live_' + randomBytes(24).toString('base64url');
  await query('insert into store_api_keys (user_id, prefix, key_hash, label) values ($1, $2, $3, $4)', [userId, key.slice(0, 14), hashKey(key), label || null]);
  return key;
}
export async function listApiKeys(userId: string) {
  await ensureStore();
  return (await query('select id, prefix, label, created_at, last_used_at from store_api_keys where user_id = $1 and revoked_at is null order by created_at desc', [userId]))
    .map((r) => ({ id: r.id as string, prefix: r.prefix as string, label: r.label as string | null, createdAt: r.created_at as string, lastUsedAt: r.last_used_at as string | null }));
}
export async function revokeApiKey(userId: string, id: string) {
  if (!isUuid(id)) return;
  await query('update store_api_keys set revoked_at = now() where id = $1 and user_id = $2', [id, userId]);
}
/** Finds the approved reseller behind an API key. Suspended, pending or revoked keys get nothing. */
export async function resellerForKey(key: string): Promise<Reseller | null> {
  if (!hasDb() || !key.startsWith('dg_live_') || key.length > 80) return null;
  await ensureStore();
  const [r] = await query(`update store_api_keys k set last_used_at = now() from store_resellers r
    where k.key_hash = $1 and k.revoked_at is null and r.user_id = k.user_id and r.status = 'approved' returning r.*`, [hashKey(key)]);
  return r ? toReseller(r) : null;
}

/* ---------- wallet ---------- */
export interface WalletTx { id: string; userId: string; kind: 'topup' | 'order' | 'refund' | 'adjust'; amountKobo: number; status: 'pending' | 'approved' | 'rejected'; proofImage: string | null; orderId: string | null; note: string | null; createdAt: string; businessName?: string }
const toTx = (r: any): WalletTx => ({ id: r.id, userId: r.user_id, kind: r.kind, amountKobo: Number(r.amount_kobo), status: r.status, proofImage: r.proof_image, orderId: r.order_id, note: r.note, createdAt: r.created_at, businessName: r.business_name });
export async function walletHistory(userId: string, limit = 50): Promise<WalletTx[]> {
  await ensureStore();
  return (await query('select * from store_wallet_tx where user_id = $1 order by created_at desc limit $2', [userId, limit])).map(toTx);
}
export async function pendingTopups(): Promise<WalletTx[]> {
  await ensureStore();
  return (await query(`select t.*, r.business_name from store_wallet_tx t join store_resellers r on r.user_id = t.user_id
    where t.kind = 'topup' and t.status = 'pending' order by t.created_at limit 100`)).map(toTx);
}
export async function requestTopup(userId: string, amountKobo: number, proofImage: string) {
  await query(`insert into store_wallet_tx (user_id, kind, amount_kobo, status, proof_image, note) values ($1, 'topup', $2, 'pending', $3, 'Bank transfer')`, [userId, amountKobo, proofImage]);
}
/** Approving credits the wallet in the same statement, and only once. */
export async function reviewTopup(id: string, approve: boolean, amountKobo?: number): Promise<boolean> {
  if (!isUuid(id)) return false;
  if (!approve) {
    const r = await query(`update store_wallet_tx set status = 'rejected', reviewed_at = now() where id = $1 and kind = 'topup' and status = 'pending' returning id`, [id]);
    return r.length > 0;
  }
  const r = await query(`with t as (
      update store_wallet_tx set status = 'approved', reviewed_at = now(), amount_kobo = coalesce($2, amount_kobo)
      where id = $1 and kind = 'topup' and status = 'pending' returning user_id, amount_kobo)
    update store_resellers r set balance_kobo = r.balance_kobo + t.amount_kobo from t where r.user_id = t.user_id returning r.balance_kobo`, [id, amountKobo ?? null]);
  return r.length > 0;
}
/** Manual credit (+) or debit (-) by the admin. A debit never takes the balance below zero. */
export async function adjustWallet(userId: string, amountKobo: number, note: string): Promise<boolean> {
  const r = await query(`with r as (update store_resellers set balance_kobo = balance_kobo + $2 where user_id = $1 and balance_kobo + $2 >= 0 returning user_id)
    insert into store_wallet_tx (user_id, kind, amount_kobo, status, note) select user_id, 'adjust', $2, 'approved', $3 from r returning id`, [userId, amountKobo, note || 'Adjustment']);
  return r.length > 0;
}
/** Puts the money back when a wallet-paid order is rejected or cancelled. Runs at most once per order. */
export async function refundOrder(orderId: string): Promise<boolean> {
  const r = await query(`with o as (update store_orders set refunded = true where id = $1 and wallet_paid and not refunded and reseller_id is not null returning id, reseller_id, total_kobo, number),
      w as (update store_resellers r set balance_kobo = r.balance_kobo + o.total_kobo from o where r.user_id = o.reseller_id returning r.user_id)
    insert into store_wallet_tx (user_id, kind, amount_kobo, status, order_id, note) select o.reseller_id, 'refund', o.total_kobo, 'approved', o.id, 'Refund for ' || o.number from o returning id`, [orderId]);
  return r.length > 0;
}

/* ---------- orders placed by resellers ---------- */
export interface ResellerOrderInput {
  product: StoreProduct; qty: number; reference: string | null;
  senderName: string; recipientName: string; recipientPhone: string; street: string; apartment: string; city: string; state: string; country: string; zip: string;
  notes: string; loveNote: string; deliverOn: string | null; chosenImage?: string | null; size?: Size | null; anonymous?: boolean; timeSlot?: string;
}
export type PlaceResult = { ok: true; order: StoreOrder; balanceKobo: number } | { ok: false; error: string; status: number };

/** Debits the wallet and creates the order in one statement: either both happen or neither does. */
export async function placeResellerOrder(rs: Reseller, o: ResellerOrderInput): Promise<PlaceResult> {
  await ensureStore();
  if (o.reference) {
    const [dup] = await query(`${ORDER_SELECT} where o.reseller_id = $1 and o.reseller_ref = $2`, [rs.userId, o.reference]);
    if (dup) return { ok: true, order: toOrder(dup), balanceKobo: (await getReseller(rs.userId))?.balanceKobo ?? 0 }; // same reference = same order, never charged twice
  }
  const retail = o.product.priceKobo + (o.size?.extraKobo ?? 0);
  const unit = resellerUnit(retail, rs.discountBps), delivery = o.product.deliveryKobo, total = unit * o.qty + delivery;
  const key = randomBytes(12).toString('hex');
  const [prof] = await query('select email from profiles where id = $1', [rs.userId]);
  for (let attempt = 0; attempt < 5; attempt++) {
    const number = orderNumber();
    try {
      const [r] = await query(
        `with debit as (update store_resellers set balance_kobo = balance_kobo - $8::bigint where user_id = $1::uuid and status = 'approved' and balance_kobo >= $8::bigint returning balance_kobo),
         ins as (insert into store_orders (number, access_key, product_id, product_name, unit_kobo, delivery_kobo, qty, total_kobo, customer_id,
             sender_name, sender_email, sender_phone, recipient_name, recipient_phone, street, apartment, city, state, country, zip, notes, love_note, deliver_on,
             status, reseller_id, reseller_ref, retail_unit_kobo, wallet_paid, chosen_image, size_name, anonymous, time_slot)
           select $2, $3, $4, $5, $6, $7, $9, $8, $1, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, 'confirmed', $1, $24, $25, true, $26::uuid, $27, $28::boolean, $29 from debit returning id),
         ev as (insert into store_order_events (order_id, status, note) select id, 'awaiting_payment', 'Order placed by reseller' from ins
                union all select id, 'confirmed', 'Paid from reseller wallet' from ins),
         tx as (insert into store_wallet_tx (user_id, kind, amount_kobo, status, order_id, note) select $1, 'order', -($8::bigint), 'approved', id, 'Order ' || $2::text from ins)
         select (select id from ins) as id, (select balance_kobo from debit) as balance`,
        [rs.userId, number, key, o.product.id, o.product.name, unit, delivery, total, o.qty, o.senderName || rs.businessName, prof?.email ?? '', rs.phone,
          o.recipientName, o.recipientPhone, o.street, o.apartment || null, o.city, o.state || null, o.country, o.zip || null, o.notes || null, o.loveNote || null,
          o.deliverOn, o.reference, retail, o.chosenImage ?? null, o.size?.name ?? null, !!o.anonymous, o.timeSlot || null]);
      if (!r?.id) {
        const now = await getReseller(rs.userId);
        if (now?.status !== 'approved') return { ok: false, status: 403, error: 'Your reseller account is not active.' };
        return { ok: false, status: 402, error: `Not enough wallet balance. This order costs ${total / 100} NGN and your balance is ${(now?.balanceKobo ?? 0) / 100} NGN. Top up your wallet and try again.` };
      }
      const [row] = await query(`${ORDER_SELECT} where o.id = $1`, [r.id]);
      const order = toOrder(row);
      await alertNewOrder(order).catch(() => false);
      return { ok: true, order, balanceKobo: Number(r.balance) };
    } catch (e: any) {
      if (e?.code === '23505' && o.reference) {
        const [dup] = await query(`${ORDER_SELECT} where o.reseller_id = $1 and o.reseller_ref = $2`, [rs.userId, o.reference]);
        if (dup) return { ok: true, order: toOrder(dup), balanceKobo: (await getReseller(rs.userId))?.balanceKobo ?? 0 };
      }
      if (e?.code === '23505') continue;
      throw e;
    }
  }
  return { ok: false, status: 500, error: 'Could not create an order number. Please try again.' };
}
export async function resellerOrders(userId: string, limit = 100, ref?: string): Promise<StoreOrder[]> {
  await ensureStore();
  return (await query(`${ORDER_SELECT} where o.reseller_id = $1 and ($3::text is null or o.reseller_ref = $3) order by o.created_at desc limit $2`, [userId, limit, ref ?? null])).map(toOrder);
}
export async function resellerOrder(userId: string, number: string): Promise<StoreOrder | null> {
  await ensureStore();
  const [r] = await query(`${ORDER_SELECT} where o.reseller_id = $1 and o.number = $2`, [userId, number.trim().toUpperCase().slice(0, 20)]);
  return r ? toOrder(r) : null;
}
