import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/server';
import { naira } from '@/lib/format';
import { setRole } from '../actions';

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin(); const { q = '' } = await searchParams;
  const rows = await query(
    `select p.id, p.email, p.full_name, p.phone, p.role, p.created_at,
            count(o.id) filter (where o.status not in ('pending_payment','cancelled'))::int n,
            coalesce(sum(o.total_kobo) filter (where o.status not in ('pending_payment','cancelled','refunded')),0) spent, max(o.created_at) as last_at
     from profiles p left join orders o on o.customer_id = p.id
     where p.email is not null and ($1 = '' or p.email ilike $2 or p.full_name ilike $2) group by p.id order by p.created_at desc limit 300`, [q, `%${q}%`]);
  return <>
    <h1>Customers</h1><p className="sub">{rows.length} account(s). Change a role to give someone admin access.</p>
    <form className="toolbar"><input type="search" name="q" defaultValue={q} placeholder="Search name or email" /><button className="btn sm">Search</button><a className="btn sm" href="/admin/export/customers">Export CSV</a></form>
    <div className="tblwrap"><table className="t"><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Orders</th><th>Spent</th><th>Last order</th><th>Role</th></tr></thead><tbody>
      {rows.map((u) => <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{new Date(u.created_at).toLocaleDateString('en-GB')}</td><td>{u.n}</td><td>{naira(Number(u.spent))}</td><td>{u.last_at ? new Date(u.last_at).toLocaleDateString('en-GB') : '-'}</td>
        <td>{u.id === me.id ? <span className="pill ok">admin (you)</span> : <form action={setRole} className="inline"><input type="hidden" name="id" value={u.id} /><select name="role" defaultValue={u.role}><option>customer</option><option>vendor</option><option>admin</option></select><button className="chip">Save</button></form>}</td></tr>)}
      {!rows.length && <tr><td colSpan={7} className="note">No customers yet.</td></tr>}</tbody></table></div>
  </>;
}
