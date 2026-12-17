import Link from 'next/link';
import { listOrders, orderCounts, SHORT_LABEL, STATUSES, type OrderStatus, type StoreOrder } from '@/lib/store';
import { naira2 } from '@/lib/format';
import { updateStoreOrder, uploadDeliveryPhoto } from '../store-actions';
import UploadForm from '@/components/UploadForm';
import { mailReady } from '@/lib/mail';
import { slotLabel } from '@/lib/giftprice';

export const dynamic = 'force-dynamic';

const TABS: [string, string][] = [['awaiting_payment', 'Check payment'], ['confirmed', 'To ship'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['rejected', 'Rejected'], ['all', 'All']];
const when = (t: string) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });
const waLink = (phone: string, text: string) => {
  let d = phone.replace(/\D/g, ''); if (d.startsWith('0')) d = '234' + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
};

function Move({ o, to, label, cls = 'btn sm', note }: { o: StoreOrder; to: OrderStatus; label: string; cls?: string; note?: boolean }) {
  return <form action={updateStoreOrder} className="mv"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={to} />
    {note && <input name="note" placeholder="Reason shown to customer (optional)" />}<button className={cls}>{label}</button></form>;
}

function Order({ o }: { o: StoreOrder }) {
  const next: Partial<Record<OrderStatus, [OrderStatus, string]>> = { confirmed: ['shipped', 'Mark as shipped'], shipped: ['delivered', 'Mark as delivered'] };
  return (
    <article className={'panel gorder ' + o.status}>
      <header><div><b>{o.number}</b><span className="note"> · {when(o.createdAt)}</span>{o.resellerId && <span className="rstag">🤝 {o.resellerName ?? 'Reseller'}{o.resellerRef ? ` · ref ${o.resellerRef}` : ''}{o.walletPaid ? ' · paid from wallet' : ''}{o.refunded ? ' · refunded' : ''}</span>}</div><span className={'stag ' + o.status}>{SHORT_LABEL[o.status]}</span></header>
      <div className="gocols">
        <div>
          <div className="tprod">{o.productImage ? <img src={`/api/img/${o.productImage}`} alt="" /> : <span className="pnoimg">🎁</span>}
            <div><b>{o.productName}</b><span className="note">× {o.qty} · {naira2(o.unitKobo)} each + {naira2(o.deliveryKobo)} delivery</span></div></div>
          {o.chosenImage && <a className="chosen" href={`/api/img/${o.chosenImage}`} target="_blank" rel="noopener noreferrer"><img src={`/api/img/${o.chosenImage}`} alt="Design the customer chose" /><span>🎨 Customer chose <b>{o.chosenLabel || `Design ${o.chosenDesign ?? '?'}`}</b>{o.sizeName ? <> · size <b>{o.sizeName}</b></> : null}. Send exactly this one.</span></a>}
          {!o.chosenImage && o.sizeName && <p className="chosen"><span>📏 Size: <b>{o.sizeName}</b></span></p>}
          {o.addons.length > 0 && <p className="goextra">✨ Extras: {o.addons.map((a) => `${a.name} (${naira2(a.priceKobo)})`).join(', ')}</p>}
          {o.couponCode && <p className="goextra">🏷️ Coupon <b>{o.couponCode}</b>: −{naira2(o.discountKobo)}</p>}
          {(o.zoneName || o.zoneKobo > 0) && <p className="goextra">📍 Delivery {o.zoneName ?? ''}: {naira2(o.deliveryKobo)}{o.zoneKobo ? ` (includes +${naira2(o.zoneKobo)})` : ''}</p>}
          <div className="gototal">Customer should have paid <b>{naira2(o.totalKobo)}</b></div>
          {o.walletPaid ? <p className="note">✓ Paid from the reseller's wallet. No screenshot needed.{o.retailUnitKobo ? ` Retail ${naira2(o.retailUnitKobo)} each.` : ''}</p> : o.proofImage ? <a className="proof" href={`/api/img/${o.proofImage}`} target="_blank" rel="noopener noreferrer"><img src={`/api/img/${o.proofImage}`} alt="Payment screenshot" /><span>Payment screenshot · tap to open full size</span></a> : <p className="no">No screenshot uploaded</p>}
        </div>
        <dl className="kv">
          <dt>Sender</dt><dd>{o.senderName}<br /><a href={`tel:${o.senderPhone}`}>{o.senderPhone}</a> · <a href={waLink(o.senderPhone, `Hello ${o.senderName}, this is Deedee Gifts about your order ${o.number}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a><br /><a href={`mailto:${o.senderEmail}`}>{o.senderEmail}</a></dd>
          <dt>Recipient</dt><dd>{o.recipientName}<br /><a href={`tel:${o.recipientPhone}`}>{o.recipientPhone}</a></dd>
          <dt>Address</dt><dd>{[o.street, o.apartment, o.city, o.state, o.zip, o.country].filter(Boolean).join(', ')}</dd>
          {o.deliverOn && <><dt>Deliver on</dt><dd>{o.deliverOn}</dd></>}
          <dt>Time</dt><dd>{slotLabel(o.timeSlot)}</dd>
          {o.anonymous && <><dt>Anonymous</dt><dd><b>🤫 Yes: do not tell the recipient who sent it</b></dd></>}
          {o.notes && <><dt>Notes</dt><dd>{o.notes}</dd></>}
          {o.loveNote && <><dt>Love note</dt><dd>“{o.loveNote}”</dd></>}
          {o.adminNote && <><dt>Your note</dt><dd>{o.adminNote}</dd></>}
        </dl>
      </div>
      <footer>
        {o.status === 'awaiting_payment' && <><Move o={o} to="confirmed" label="✓ Approve payment" cls="btn sm ok" /><Move o={o} to="rejected" label="Reject" cls="chip danger" note /></>}
        {next[o.status] && <Move o={o} to={next[o.status]![0]} label={next[o.status]![1]} />}
        {o.status === 'rejected' && <Move o={o} to="confirmed" label="Approve after all" cls="chip" />}
        {(o.status === 'confirmed' || o.status === 'shipped' || o.status === 'delivered') && (
          <details className="more" open={o.status === 'shipped' && !o.deliveryPhoto}><summary className="note">📷 {o.deliveryPhoto ? 'Delivery photo added · change it' : 'Add a delivery photo'}</summary>
            {o.deliveryPhoto && <img className="dphoto" src={`/api/img/${o.deliveryPhoto}`} alt="Delivery photo" />}
            <UploadForm action={uploadDeliveryPhoto} className="gform" submitLabel="Upload photo" busyLabel="Uploading...">
              <input type="hidden" name="id" value={o.id} />
              <input type="file" name="photo" accept="image/*" required data-resize="1400" />
              {o.status !== 'delivered' && <label className="checks"><input type="checkbox" name="mark_delivered" defaultChecked={o.status === 'shipped'} /> Also mark as delivered</label>}
            </UploadForm>
          </details>)}
        <details className="more"><summary className="note">Change status or message the customer</summary>
          <form action={updateStoreOrder} className="inline"><input type="hidden" name="id" value={o.id} />
            <label className="fld">Status<select name="status" defaultValue={o.status}>{STATUSES.map((s) => <option key={s} value={s}>{SHORT_LABEL[s]}</option>)}</select></label>
            <label className="fld">Message shown on their tracking page<input name="note" defaultValue={o.adminNote ?? ''} /></label>
            <button className="btn sm">Update</button></form>
        </details>
        <Link className="note" href={`/track/${o.number}`} target="_blank">Customer's tracking page ↗</Link>
      </footer>
    </article>
  );
}

export default async function GiftOrders({ searchParams }: { searchParams: Promise<{ s?: string; q?: string }> }) {
  const { s = 'awaiting_payment', q = '' } = await searchParams;
  const [orders, counts] = await Promise.all([listOrders(s === 'all' ? '' : s, q), orderCounts()]);
  return <>
    <h1>Gift orders</h1>
    {!mailReady() && <p className="panel note" style={{ margin: '10px 0' }}>📧 Email alerts are not switched on yet, so you will not get an email for new orders and customers will not get status emails. Ask Claude to help you set up Resend (free).</p>}
    <p className="sub">New orders arrive here with the customer's payment screenshot. Check the transfer in your Access Bank app, then approve it. The customer sees every change on their tracking page.</p>
    <nav className="tabs">{TABS.map(([k, l]) => <Link key={k} href={`/admin/gift-orders?s=${k}`} className={s === k ? 'on' : ''}>{l}{k !== 'all' && counts[k] ? ` (${counts[k]})` : ''}</Link>)}</nav>
    <form className="toolbar"><input type="hidden" name="s" value={s} /><input type="search" name="q" defaultValue={q} placeholder="Search order number, name, phone or email" /><button className="btn sm">Search</button></form>
    {orders.map((o) => <Order key={o.id} o={o} />)}
    {!orders.length && <div className="empty">{s === 'awaiting_payment' ? 'No payments waiting for you. 🎉' : 'No orders here yet.'}</div>}
  </>;
}
