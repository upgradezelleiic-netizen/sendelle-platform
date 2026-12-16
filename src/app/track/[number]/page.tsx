import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getOrderByNumber, STATUS_LABEL, STEPS, WHATSAPP } from '@/lib/store';
import { naira2 } from '@/lib/format';
import Confetti from '@/components/Confetti';

export const dynamic = 'force-dynamic';

const when = (t: string) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });

export default async function TrackOrder({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ k?: string; new?: string }> }) {
  const { number } = await params; const { k, new: fresh } = await searchParams;
  const [o, u] = await Promise.all([getOrderByNumber(number), getUser()]);
  const allowed = !!o && (k === o.accessKey || u?.role === 'admin' || (!!u && (o.customerId === u.id || o.senderEmail.toLowerCase() === u.email.toLowerCase())));
  if (!o || !allowed) redirect(`/track?n=${encodeURIComponent(number)}`);

  const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hello Deedee Gifts, I have a question about my order ${o.number}.`)}`;
  const rejected = o.status === 'rejected';
  const reached = (s: string) => o.events.find((e) => e.status === s);
  const stepIndex = rejected ? 0 : STEPS.findIndex(([s]) => s === o.status);

  return (<>
    {fresh && o.status === 'awaiting_payment' && <Confetti />}
    <main className="wrap page track">
      {fresh && o.status === 'awaiting_payment' ? (
        <section className="placed">
          <div className="tick" aria-hidden="true">✓</div>
          <h1>Order placed</h1>
          <p>Thank you, {o.senderName.split(' ')[0]}. We have received your order and payment screenshot.</p>
          <p className="wait"><b>Waiting for admin to confirm your payment.</b> Once confirmed we start preparing your gift, and this page updates.</p>
        </section>
      ) : <h1>Order {o.number}</h1>}

      <div className={'tstatus ' + o.status}><span className="dot" />{STATUS_LABEL[o.status]}</div>
      {o.adminNote && <p className="tnote"><b>Message from us:</b> {o.adminNote}</p>}

      <div className="ordernum"><span>Your order number</span><b>{o.number}</b><small>Save this number. You need it with your phone or email to track this order.</small></div>

      <a className="btn wa-btn" href={wa} target="_blank" rel="noopener noreferrer">💬 Text support on WhatsApp</a>

      {!rejected && (
        <ol className="tsteps" aria-label="Order progress">
          {STEPS.map(([s, label], i) => {
            const ev = reached(s);
            return <li key={s} className={i < stepIndex ? 'done' : i === stepIndex ? 'done cur' : ''}><b>{label}</b>{ev && <span>{when(ev.at)}</span>}</li>;
          })}
        </ol>
      )}

      <section className="box tdetail">
        <h3>Order details</h3>
        <div className="tprod">
          {(o.chosenImage ?? o.productImage) ? <img src={`/api/img/${o.chosenImage ?? o.productImage}`} alt="" /> : <span className="pnoimg">🎁</span>}
          <div><b>{o.productName}</b><span className="note">Quantity {o.qty}{o.chosenImage ? ` · Design ${o.chosenDesign ?? ''} (your choice)` : ''}</span></div>
        </div>
        <div className="srow"><span>Gift{o.qty > 1 ? ` × ${o.qty}` : ''}</span><span>{naira2(o.unitKobo * o.qty)}</span></div>
        <div className="srow"><span>Delivery</span><span>{naira2(o.deliveryKobo)}</span></div>
        <div className="srow tot"><span>Total paid</span><b>{naira2(o.totalKobo)}</b></div>
        <dl className="kv">
          <dt>Recipient</dt><dd>{o.recipientName}</dd>
          <dt>Deliver to</dt><dd>{[o.street, o.apartment, o.city, o.state, o.country].filter(Boolean).join(', ')}</dd>
          {o.deliverOn && <><dt>Delivery date</dt><dd>{o.deliverOn}</dd></>}
          {o.loveNote && <><dt>Love note</dt><dd>“{o.loveNote}”</dd></>}
          <dt>Placed</dt><dd>{when(o.createdAt)}</dd>
          <dt>Payment screenshot</dt><dd>{o.proofImage ? 'Received ✓' : 'Not received'}</dd>
        </dl>
      </section>
      <p className="note">Bookmark this page to check your order any time. <Link href="/#gifts">Send another gift</Link></p>
    </main>
  </>);
}
