import Link from 'next/link';
import { query } from '@/lib/server';
import { naira } from '@/lib/format';

export default async function Overview() {
  const [[o], [c], [pend], [live], [sup], [fx]] = await Promise.all([
    query("select count(*) filter (where status not in ('pending_payment','cancelled'))::int n, coalesce(sum(total_kobo) filter (where status not in ('pending_payment','cancelled','refunded')),0) rev, count(*) filter (where status in ('paid','processing'))::int todo from orders"),
    query("select count(*)::int n from profiles where role = 'customer'"),
    query("select count(*)::int n from products where not approved"),
    query("select count(distinct d.offer_id)::int n from countries c join cities ci on ci.country_code = c.code and ci.active cross join lateral deliverable_offers(c.code, ci.name) d where c.active"),
    query("select count(*) filter (where status = 'approved')::int ok, count(*) filter (where status = 'pending')::int pending from suppliers"),
    query("select count(*)::int n from fx_rates where currency <> 'NGN'"),
  ]);
  const todo = [
    !fx.n && ['Add exchange rates', '/admin/pricing'], !sup.ok && ['Add and approve a supplier', '/admin/suppliers'],
    pend.n > 0 && [`Approve ${pend.n} product(s)`, '/admin/products'], o.todo > 0 && [`Move ${o.todo} order(s) forward`, '/admin/orders'],
  ].filter(Boolean) as string[][];
  return <>
    <div className="stats">
      <div className="stat"><span className="note">Paid orders</span><b>{o.n}</b></div>
      <div className="stat"><span className="note">Revenue</span><b>{naira(Number(o.rev))}</b></div>
      <div className="stat"><span className="note">Awaiting action</span><b>{o.todo}</b></div>
      <div className="stat"><span className="note">Customers</span><b>{c.n}</b></div>
      <div className="stat"><span className="note">Gifts on sale</span><b>{live.n}</b></div>
    </div>
    <div className="box"><h3>To do</h3>{todo.length ? todo.map(([l, h]) => <div className="row" key={h}><span>{l}</span><Link href={h}>Open</Link></div>) : <p className="note">Nothing needs attention.</p>}</div>
  </>;
}
