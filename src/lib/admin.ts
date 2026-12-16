import 'server-only';
import { query } from './server';
import { ensureStore } from './store';

const PAID = "status not in ('pending_payment','cancelled')";
const REV = "status not in ('pending_payment','cancelled','refunded')";

export interface Overview {
  range: number; profit: number; channels: { ch: string; n: number; kobo: number }[]; topCustomers: { email: string; n: number; kobo: number }[];
  rev30: number; revPrev: number; ord30: number; ordPrev: number; cust: number; custNew: number; todo: number;
  daily: { day: string; kobo: number; n: number }[];
  byStatus: { status: string; n: number }[];
  dest: { country: string; city: string; n: number; kobo: number }[];
  gifts: { name: string; qty: number; kobo: number }[];
  recent: any[];
  funnel: { quotes: number; orders: number; paid: number };
  alerts: { level: 'bad' | 'warn' | 'info'; text: string; href: string }[];
  checklist: { label: string; done: boolean; href: string }[];
}

export async function overview(rangeIn = 30): Promise<Overview> {
  const range = [7, 30, 90].includes(rangeIn) ? rangeIn : 30;
  const [[cur], [prev], daily, byStatus, dest, gifts, recent, channels, topCustomers, [cust], [fun], [al], [setup]] = await Promise.all([
    query(`select coalesce(sum(total_kobo),0) as rev, count(*)::int as n, coalesce(sum((quote->>'profitKobo')::bigint),0) as profit from orders where ${REV} and created_at > now() - interval '${range} days'`),
    query(`select coalesce(sum(total_kobo),0) as rev, count(*)::int as n from orders where ${REV} and created_at between now() - interval '${range * 2} days' and now() - interval '${range} days'`),
    query(`select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(o.total_kobo),0) as kobo, count(o.id)::int as n from generate_series(current_date - ${range - 1}, current_date, '1 day') d
           left join orders o on o.created_at::date = d::date and o.${REV} group by d order by d`),
    query('select status, count(*)::int n from orders group by status order by n desc'),
    query(`select country_code as country, city, count(*)::int as n, sum(total_kobo) as kobo from orders where ${REV} group by 1,2 order by kobo desc limit 6`),
    query(`select i.name, sum(i.qty)::int as qty, sum(i.qty * i.unit_sell_kobo) as kobo from order_items i join orders o on o.id = i.order_id where o.${REV} group by i.name order by kobo desc limit 6`),
    query(`select number, status, total_kobo, city, country_code, email, created_at from orders where ${PAID} order by created_at desc limit 8`),
    query(`select coalesce(channel,'other') as ch, count(*)::int as n, sum(amount_kobo) as kobo from payments where status = 'success' and verified_at > now() - interval '${range} days' group by 1 order by kobo desc`),
    query(`select email, count(*)::int as n, sum(total_kobo) as kobo from orders where ${REV} and created_at > now() - interval '${range} days' group by email order by kobo desc limit 5`),
    query(`select count(*) filter (where role='customer')::int as n, count(*) filter (where role='customer' and created_at > now() - interval '30 days')::int as fresh from profiles where email is not null`),
    query(`select (select count(*) from quotes where created_at > now() - interval '${range} days')::int as quotes,
                  (select count(*) from orders where created_at > now() - interval '${range} days')::int as orders,
                  (select count(*) from orders where ${PAID} and created_at > now() - interval '${range} days')::int as paid`),
    query(`select (select count(*) from supplier_orders where status = 'failed')::int failed,
                  (select count(*) from payments where status = 'mismatch')::int mismatch,
                  (select count(*) from products where not approved)::int pend_products,
                  (select count(*) from suppliers where status = 'pending')::int pend_sup,
                  (select count(*) from supplier_offers where active and stock is not null and stock <= 5)::int low_stock,
                  (select count(*) from orders where status in ('paid','processing'))::int todo,
                  (select count(*) from orders where status = 'paid' and created_at < now() - interval '48 hours')::int stuck,
                  (select count(distinct so.currency) from supplier_offers so where so.currency <> 'NGN' and not exists (select 1 from fx_rates f where f.currency = so.currency))::int missing_fx`),
    query(`select (select count(*) from fx_rates where currency <> 'NGN')::int fx, (select count(*) from suppliers where status = 'approved')::int sup,
                  (select count(*) from products where approved)::int prod, (select count(*) from delivery_rates where active)::int rates,
                  (select count(*) from orders where ${PAID})::int orders`),
  ]);
  const alerts: Overview['alerts'] = [];
  if (al.failed) alerts.push({ level: 'bad', text: `${al.failed} supplier order(s) failed to send`, href: '/admin/orders?f=attention' });
  if (al.mismatch) alerts.push({ level: 'bad', text: `${al.mismatch} payment(s) did not match the order amount`, href: '/admin/orders' });
  if (al.missing_fx) alerts.push({ level: 'bad', text: `${al.missing_fx} supplier currency has no exchange rate, so those gifts cannot be sold`, href: '/admin/pricing' });
  if (al.stuck) alerts.push({ level: 'warn', text: `${al.stuck} paid order(s) waiting more than 48 hours`, href: '/admin/orders?f=action' });
  if (al.pend_products) alerts.push({ level: 'warn', text: `${al.pend_products} product(s) waiting for approval`, href: '/admin/products' });
  if (al.pend_sup) alerts.push({ level: 'warn', text: `${al.pend_sup} supplier(s) waiting for approval`, href: '/admin/suppliers' });
  if (al.low_stock) alerts.push({ level: 'info', text: `${al.low_stock} gift(s) low on stock (5 or fewer)`, href: '/admin/products' });
  return {
    range, profit: Number(cur.profit), channels: channels.map((c) => ({ ...c, kobo: Number(c.kobo) })), topCustomers: topCustomers.map((c) => ({ ...c, kobo: Number(c.kobo) })),
    rev30: Number(cur.rev), revPrev: Number(prev.rev), ord30: cur.n, ordPrev: prev.n, cust: cust.n, custNew: cust.fresh, todo: al.todo,
    daily: daily.map((d) => ({ day: d.day, kobo: Number(d.kobo), n: d.n })), byStatus, dest: dest.map((d) => ({ ...d, kobo: Number(d.kobo) })),
    gifts: gifts.map((g) => ({ ...g, kobo: Number(g.kobo) })), recent, funnel: fun, alerts,
    checklist: [
      { label: 'Add exchange rates', done: setup.fx > 0, href: '/admin/pricing' }, { label: 'Add and approve a supplier', done: setup.sup > 0, href: '/admin/suppliers' },
      { label: 'Add and approve a gift', done: setup.prod > 0, href: '/admin/products' }, { label: 'Set a delivery price', done: setup.rates > 0, href: '/admin/delivery' },
      { label: 'Receive your first paid order', done: setup.orders > 0, href: '/admin/orders' },
    ],
  };
}

export async function sidebarCounts() {
  await ensureStore();
  const [r] = await query(`select (select count(*) from store_orders where status = 'awaiting_payment')::int "giftOrders", ((select count(*) from store_resellers where status = 'pending') + (select count(*) from store_wallet_tx where kind = 'topup' and status = 'pending'))::int "resellers", (select count(*) from orders where status in ('paid','processing'))::int orders, (select count(*) from products where not approved)::int products, (select count(*) from suppliers where status = 'pending')::int suppliers,
    (select count(*) from supplier_payouts where status = 'pending')::int payouts`);
  return r as { orders: number; products: number; suppliers: number; payouts: number; giftOrders: number; resellers: number };
}
