import Link from 'next/link';
import { getUser } from '@/lib/auth';
import { ordersForUser, SHORT_LABEL } from '@/lib/store';
import { naira2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Track({ searchParams }: { searchParams: Promise<{ n?: string; c?: string; miss?: string }> }) {
  const { n = '', c = '', miss } = await searchParams;
  const u = await getUser();
  const mine = u ? await ordersForUser(u.id, u.email) : [];
  return (
    <main className="wrap page track">
      <h1>Track your order</h1>
      <p className="sub">Enter your order number and the phone number or email you used when ordering.</p>
      <form className="box tform" action="/track/go">
        <label className="fld">Order number<input name="n" required defaultValue={n} placeholder="e.g. DG7KQ2MX" autoCapitalize="characters" /></label>
        <label className="fld">Phone number or email<input name="c" required defaultValue={c} placeholder="The one you used on the order" /></label>
        {miss && <p className="aerr" role="alert">We could not find an order with that number and phone or email. Check both and try again.</p>}
        <button className="btn big">Track order</button>
      </form>
      {mine.length > 0 && <section className="box"><h3>Your orders</h3>
        {mine.map((o) => <Link key={o.id} href={`/track/${o.number}`} className="olist"><span><b>{o.number}</b><br /><span className="note">{o.productName} × {o.qty} · {naira2(o.totalKobo)}</span></span><span className={'stag ' + o.status}>{SHORT_LABEL[o.status]}</span></Link>)}
      </section>}
      {!u && <p className="note">Have an account? <Link href="/login?next=/track">Sign in</Link> to see all your orders.</p>}
    </main>
  );
}
