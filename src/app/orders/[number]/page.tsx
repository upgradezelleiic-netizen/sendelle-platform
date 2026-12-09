import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { loadOrders } from '@/lib/orders';
import { COUNTRIES, METHOD_LABEL } from '@/lib/countries';
import { naira } from '@/lib/format';
import Tracker from '@/components/Tracker';

/** Owner (signed in) or anyone who knows the order number AND the email on it. */
export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ email?: string }> }) {
  const { number } = await params; const { email } = await searchParams;
  const user = await getUser();
  const [o] = await loadOrders('o.number = $1', [number]);
  const { query } = await import('@/lib/server');
  let allowed = false;
  if (o && user) allowed = user.role === 'admin' || (await query('select 1 from orders where id = $1 and customer_id = $2', [o.id, user.id])).length > 0;
  if (o && !allowed && email) allowed = (await query('select 1 from orders where id = $1 and lower(email) = lower($2)', [o.id, email])).length > 0;
  if (!allowed) {
    return (
      <main className="wrap page"><h1>Track your order</h1>
        <form className="box" style={{ maxWidth: 440 }}><label className="fld">Order number<input name="n" defaultValue={number} readOnly /></label>
          <label className="fld">Email used at checkout<input name="email" type="email" required defaultValue={email} /></label>
          <button className="btn">Show my order</button>
          {email && <p className="no">We could not find an order matching that number and email.</p>}
          <p className="note">Have an account? <Link href={`/login?next=/orders/${number}`}>Sign in</Link></p></form></main>
    );
  }
  return (
    <main className="wrap page"><h1>Order {o.number}</h1>
      <p className="sub">To {o.recipient.name}, {o.city}, {COUNTRIES[o.country]?.name ?? o.country} · {METHOD_LABEL[o.method as keyof typeof METHOD_LABEL] ?? o.method} · {naira(o.totalKobo)}</p>
      {o.status === 'pending_payment' && <p className="note">If you just paid, this page updates within a minute once Paystack confirms.</p>}
      <div className="two"><div className="box"><h3>Tracking</h3><Tracker o={o} /></div>
        <div className="box"><h3>Items</h3>{o.items.map((i, k) => <div className="row" key={k}><span>{i.name}</span><span>× {i.qty}</span></div>)}
          {o.deliverOn && <p className="note">Scheduled for {o.deliverOn}</p>}</div></div></main>
  );
}
