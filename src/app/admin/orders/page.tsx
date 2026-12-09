import Link from 'next/link';
import { query } from '@/lib/server';
import { naira } from '@/lib/format';

const TABS: [string, string][] = [['', 'All paid'], ['action', 'Needs action'], ['attention', 'Problems'], ['transit', 'On the way'], ['delivered', 'Delivered'], ['pending', 'Unpaid']];
const STATUS: Record<string, string> = { pending_payment: 'Awaiting payment', paid: 'Paid', processing: 'Preparing', dispatched: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };
const WHERE: Record<string, string> = {
  '': "o.status not in ('pending_payment','cancelled')", action: "o.status in ('paid','processing')", transit: "o.status = 'dispatched'", delivered: "o.status = 'delivered'", pending: "o.status = 'pending_payment'",
  attention: "(exists (select 1 from supplier_orders s where s.order_id = o.id and s.status = 'failed') or exists (select 1 from payments p where p.order_id = o.id and p.status = 'mismatch'))",
};

export default async function Orders({ searchParams }: { searchParams: Promise<{ f?: string; q?: string }> }) {
  const { f = '', q = '' } = await searchParams;
  const rows = await query(
    `select o.number, o.status, o.total_kobo, o.city, o.country_code, o.email, o.created_at, o.recipient->>'name' as rname,
            (select string_agg(i.name || ' ×' || i.qty, ', ') from order_items i where i.order_id = o.id) items
     from orders o where ${WHERE[f] ?? WHERE['']} and ($1 = '' or o.number ilike $2 or o.email ilike $2 or o.recipient->>'name' ilike $2)
     order by o.created_at desc limit 200`, [q, `%${q}%`]);
  return <>
    <h1>Orders</h1><p className="sub">Open an order to see the full breakdown and move it forward.</p>
    <nav className="tabs">{TABS.map(([k, l]) => <Link key={k} href={`/admin/orders${k ? `?f=${k}` : ''}`} className={f === k ? 'on' : ''}>{l}</Link>)}</nav>
    <form className="toolbar"><input type="hidden" name="f" value={f} /><input type="search" name="q" defaultValue={q} placeholder="Search order number, email or recipient" /><button className="btn sm">Search</button><a className="btn sm" href="/admin/export/orders">Export CSV</a></form>
    <div className="tblwrap"><table className="t"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Gifts</th><th>To</th><th>Total</th><th>Status</th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.number}><td><Link href={`/admin/orders/${r.number}`}><b>{r.number}</b></Link></td><td>{new Date(r.created_at).toLocaleDateString('en-GB')}</td><td>{r.email}</td><td>{r.items}</td><td>{r.rname}, {r.city}</td><td>{naira(Number(r.total_kobo))}</td><td><span className={'sttag ' + r.status}>{STATUS[r.status] ?? r.status}</span></td></tr>)}
      {!rows.length && <tr><td colSpan={7} className="note">No orders match.</td></tr>}</tbody></table></div>
  </>;
}
