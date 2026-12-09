import Link from 'next/link';
import { query } from '@/lib/server';
import { naira } from '@/lib/format';

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams; const like = `%${q.trim()}%`;
  const [orders, customers, products, suppliers] = q.trim().length < 2 ? [[], [], [], []] : await Promise.all([
    query("select number, status, total_kobo, email from orders where number ilike $1 or email ilike $1 or recipient->>'name' ilike $1 order by created_at desc limit 8", [like]),
    query('select id, email, full_name, role from profiles where email ilike $1 or full_name ilike $1 or phone ilike $1 limit 8', [like]),
    query('select id, name, category, approved from products where name ilike $1 or category ilike $1 limit 8', [like]),
    query('select id, name, status from suppliers where name ilike $1 limit 8', [like]),
  ]);
  const none = !orders.length && !customers.length && !products.length && !suppliers.length;
  return <>
    <h1>Search</h1>
    <form className="toolbar"><input type="search" name="q" defaultValue={q} placeholder="Order number, email, name, gift or supplier" autoFocus /><button className="btn sm">Search</button></form>
    {q.trim().length >= 2 && none && <div className="empty">Nothing found for "{q}".</div>}
    <div className="grid2" style={{ gridTemplateColumns: '1fr 1fr' }}>
      {orders.length > 0 && <div className="panel"><h3>Orders</h3>{orders.map((o) => <div className="row" key={o.number}><Link href={`/admin/orders/${o.number}`}>{o.number}</Link><span className="note">{o.email} · {naira(Number(o.total_kobo))}</span></div>)}</div>}
      {customers.length > 0 && <div className="panel"><h3>Customers</h3>{customers.map((c) => <div className="row" key={c.id}><Link href={`/admin/customers?q=${encodeURIComponent(c.email)}`}>{c.full_name ?? c.email}</Link><span className="note">{c.email} · {c.role}</span></div>)}</div>}
      {products.length > 0 && <div className="panel"><h3>Gifts</h3>{products.map((p) => <div className="row" key={p.id}><Link href={`/admin/products?q=${encodeURIComponent(p.name)}`}>{p.name}</Link><span className="note">{p.category} · {p.approved ? 'approved' : 'pending'}</span></div>)}</div>}
      {suppliers.length > 0 && <div className="panel"><h3>Suppliers</h3>{suppliers.map((s) => <div className="row" key={s.id}><Link href="/admin/suppliers">{s.name}</Link><span className="note">{s.status}</span></div>)}</div>}
    </div></>;
}
