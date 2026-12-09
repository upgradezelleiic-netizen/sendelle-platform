import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/server';
import { setRole } from '../actions';

export default async function Users() {
  const me = await requireAdmin();
  const users = await query('select id, email, full_name, role, created_at from profiles where email is not null order by created_at desc limit 200');
  return <>
    <p className="sub">Give someone admin access by changing their role after they have signed up.</p>
    <table className="t"><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Role</th></tr></thead><tbody>
      {users.map((u) => <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{new Date(u.created_at).toLocaleDateString('en-GB')}</td>
        <td>{u.id === me.id ? <span className="pill ok">admin (you)</span> : <form action={setRole} className="inline"><input type="hidden" name="id" value={u.id} /><select name="role" defaultValue={u.role}><option>customer</option><option>vendor</option><option>admin</option></select><button className="chip">Save</button></form>}</td></tr>)}</tbody></table>
  </>;
}
