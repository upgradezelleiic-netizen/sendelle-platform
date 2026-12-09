import { query } from '@/lib/server';
import { loadOrders, STAGES } from '@/lib/orders';
import { naira } from '@/lib/format';
import { advanceOrder } from '../actions';

export default async function Orders() {
  const orders = (await loadOrders("o.status <> 'pending_payment'", [])).slice(0, 100);
  const sup = await query("select so.order_id, s.name, so.status, so.last_error from supplier_orders so join suppliers s on s.id = so.supplier_id where so.order_id = any($1::uuid[])", [orders.map((o) => o.id)]);
  return <>
    <p className="sub">Paid orders. Move each one forward as your delivery partner updates you. Customers see every step in their dashboard.</p>
    {orders.length ? orders.map((o) => (
      <div className="box" key={o.id}>
        <div className="row"><b>{o.number}</b><span className="pill">{o.status}</span></div>
        <p className="note">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')} · {o.recipient.name}, {o.recipient.address}, {o.city}, {o.country} · {naira(o.totalKobo)}</p>
        {sup.filter((s) => s.order_id === o.id).map((s, i) => <p className="note" key={i}>Supplier {s.name}: {s.status}{s.last_error ? ` (${s.last_error})` : ''}</p>)}
        <p>Current step: <b>{STAGES[Math.max(o.stage, 0)]}</b></p>
        {o.status !== 'delivered' && <form action={advanceOrder} className="inline"><input type="hidden" name="id" value={o.id} />
          <label className="fld">Move to<select name="stage">{STAGES.map((s, i) => i >= 3 && <option key={s} value={i}>{s}</option>)}</select></label>
          <label className="fld">Note (shown to customer)<input name="note" /></label><button className="btn sm">Update</button></form>}
      </div>)) : <div className="empty">No paid orders yet.</div>}
  </>;
}
