import { query } from '@/lib/server';
import { createPayouts, markPayoutPaid } from '../actions';

export default async function Payouts() {
  const [rows, [due]] = await Promise.all([
    query('select p.id, p.amount_minor, p.currency, p.method, p.status, p.created_at, s.name from supplier_payouts p join suppliers s on s.id = p.supplier_id order by p.created_at desc limit 200'),
    query("select count(*)::int n from supplier_orders so where so.status = 'delivered' and not exists (select 1 from supplier_payouts p where p.supplier_order_id = so.id)"),
  ]);
  return <>
    <h1>Supplier payouts</h1><p className="sub">Suppliers are paid in their own currency, only after an order is delivered. Pay them, then mark the row as paid.</p>
    <form action={createPayouts} className="toolbar"><button className="btn sm">Create payouts for {due.n} delivered order(s)</button><a className="btn sm" href="/admin/export/payouts">Export pending as CSV</a></form>
    <div className="tblwrap"><table className="t"><thead><tr><th>Supplier</th><th>Amount</th><th>Method</th><th>Created</th><th>Status</th><th></th></tr></thead><tbody>
      {rows.map((p) => <tr key={p.id}><td>{p.name}</td><td>{String(p.currency).trim()} {(Number(p.amount_minor) / 100).toFixed(2)}</td><td>{p.method}</td><td>{new Date(p.created_at).toLocaleDateString('en-GB')}</td><td><span className={'sttag ' + (p.status === 'paid' ? 'delivered' : p.status === 'failed' ? 'failed' : 'paid')}>{p.status}</span></td>
        <td>{p.status !== 'paid' && <form action={markPayoutPaid}><input type="hidden" name="id" value={p.id} /><button className="chip">Mark paid</button></form>}</td></tr>)}
      {!rows.length && <tr><td colSpan={6} className="note">No payouts yet. They are created after orders are delivered.</td></tr>}</tbody></table></div>
  </>;
}

export const dynamic = 'force-dynamic';
