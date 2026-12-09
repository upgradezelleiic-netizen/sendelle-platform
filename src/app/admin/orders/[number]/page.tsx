import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query } from '@/lib/server';
import { loadOrders, STAGES } from '@/lib/orders';
import { naira } from '@/lib/format';
import { COUNTRIES, METHOD_LABEL } from '@/lib/countries';
import Tracker from '@/components/Tracker';
import { advanceOrder } from '../../actions';

export default async function OrderDetail({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const [o] = await loadOrders('o.number = $1', [number]);
  if (!o) notFound();
  const [[full], sup, pay] = await Promise.all([
    query('select o.email, o.quote, o.personalization, o.deliver_on, p.full_name, p.phone from orders o left join profiles p on p.id = o.customer_id where o.id = $1', [o.id]),
    query('select s.name, so.status, so.external_ref, so.last_error, so.attempts, so.payable_minor, so.payable_currency from supplier_orders so join suppliers s on s.id = so.supplier_id where so.order_id = $1', [o.id]),
    query('select reference, status, channel, amount_kobo, verified_at from payments where order_id = $1', [o.id]),
  ]);
  const q = full.quote ?? {}; const pers = full.personalization ?? {};
  return <>
    <p><Link href="/admin/orders">← All orders</Link></p>
    <h1>Order {o.number}</h1><p className="sub"><span className={'sttag ' + o.status}>{o.status}</span> · placed {new Date(o.createdAt).toLocaleString('en-GB')}</p>
    <div className="grid2">
      <div className="panel"><h3>Gifts</h3>
        <table className="t"><thead><tr><th>Gift</th><th>Qty</th><th>Price each</th><th>Line total</th></tr></thead><tbody>
          {(q.lines ?? []).map((l: any, i: number) => <tr key={i}><td>{l.name}</td><td>{l.qty}</td><td>{naira(l.unitSellKobo)}</td><td>{naira(l.lineSellKobo)}</td></tr>)}</tbody></table>
        <dl className="kv" style={{ marginTop: 12 }}><dt>Items</dt><dd>{naira(q.itemsKobo ?? 0)}</dd><dt>Delivery ({METHOD_LABEL[o.method as keyof typeof METHOD_LABEL] ?? o.method})</dt><dd>{naira(q.deliveryKobo ?? 0)}</dd><dt>Payment fee</dt><dd>{naira(q.paymentFeeKobo ?? 0)}</dd><dt><b>Total charged</b></dt><dd><b>{naira(o.totalKobo)}</b></dd></dl></div>
      <div className="panel"><h3>Customer and recipient</h3>
        <dl className="kv"><dt>Customer</dt><dd>{full.full_name ?? 'Guest'}<br />{full.email}{full.phone ? <><br />{full.phone}</> : null}</dd>
          <dt>Recipient</dt><dd>{o.recipient.name}<br />{(o.recipient as any).phone}</dd>
          <dt>Address</dt><dd>{o.recipient.address}<br />{o.city}, {COUNTRIES[o.country]?.name ?? o.country}</dd>
          <dt>Deliver on</dt><dd>{full.deliver_on ?? 'As soon as possible'}</dd>
          <dt>Message</dt><dd>{pers.message || <span className="note">None</span>}</dd></dl>
        <p style={{ marginTop: 12 }}><a className="btn sm" href={`https://wa.me/${String((full.phone ?? '').replace(/\D/g, ''))}`} target="_blank" rel="noopener noreferrer" aria-disabled={!full.phone}>WhatsApp customer</a></p></div>
    </div>
    <div className="grid2">
      <div className="panel"><h3>Tracking</h3><Tracker o={o} />
        {!['delivered', 'pending_payment', 'cancelled', 'refunded'].includes(o.status) && <form action={advanceOrder} className="inline"><input type="hidden" name="id" value={o.id} />
          <label className="fld">Move to<select name="stage">{STAGES.map((s, i) => i >= 3 && <option key={s} value={i}>{s}</option>)}</select></label>
          <label className="fld">Note shown to customer<input name="note" /></label><button className="btn sm">Update</button></form>}</div>
      <div className="grid" style={{ gridTemplateColumns: '1fr', margin: 0 }}>
        <div className="panel"><h3>Supplier</h3>{sup.length ? sup.map((s, i) => <div key={i} className="row"><span>{s.name}<br /><span className="note">{s.external_ref ? `Ref ${s.external_ref}` : 'Not sent yet'}{s.last_error ? ` · ${s.last_error}` : ''}</span></span><span><span className={'sttag ' + s.status}>{s.status}</span><br /><span className="note">We owe {String(s.payable_currency).trim()} {(Number(s.payable_minor) / 100).toFixed(2)}</span></span></div>) : <p className="note">Created when payment is confirmed.</p>}</div>
        <div className="panel"><h3>Payments</h3>{pay.length ? pay.map((p) => <div key={p.reference} className="row"><span>{p.reference}<br /><span className="note">{p.channel ?? ''} {p.verified_at ? new Date(p.verified_at).toLocaleString('en-GB') : ''}</span></span><span><span className={'sttag ' + (p.status === 'success' ? 'delivered' : 'failed')}>{p.status}</span><br />{naira(Number(p.amount_kobo))}</span></div>) : <p className="note">No payment recorded.</p>}</div>
      </div>
    </div>
  </>;
}
