'use client';
import { useEffect, useState } from 'react';
import { useCart } from './Providers';
import { naira } from '@/lib/format';

type Quote = { quoteId: string | null; paymentsReady: boolean; method: string; options: { method: string; label: string; deliveryKobo: number; totalKobo: number; minDays: number; maxDays: number }[]; quote: { itemsKobo: number; deliveryKobo: number; paymentFeeKobo: number; totalKobo: number; lines: { offerId: string; name: string; qty: number; unitSellKobo: number; lineSellKobo: number }[] } };

export default function CartCheckout({ country, city }: { country: string; city: string }) {
  const { items, setQty, remove, clear } = useCart();
  const [method, setMethod] = useState<string>('');
  const [payer, setPayer] = useState<'local' | 'international'>('local');
  const [q, setQ] = useState<Quote | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ email: '', name: '', phone: '', address: '', province: '', postcode: '', date: '', message: '' });

  useEffect(() => {
    if (!items.length) { setQ(null); setErr(''); return; }
    let live = true;
    fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: items.map((i) => ({ offerId: i.offerId, qty: i.qty })), country, city, method, payer }) })
      .then(async (r) => ({ ok: r.ok, j: await r.json() }))
      .then(({ ok, j }) => { if (!live) return; if (!ok) { setQ(null); setErr(j.message ?? 'Could not price this cart.'); } else { setQ(j); setErr(''); if (!method) setMethod(j.method); } })
      .catch(() => live && setErr('Could not reach the server. Try again.'));
    return () => { live = false; };
  }, [items, country, city, method, payer]);

  if (!items.length) return <div className="empty">Your cart is empty. <a href="/shop">Browse gifts</a></div>;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!q?.quoteId) return;
    setBusy(true); setErr('');
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ quoteId: q.quoteId, email: f.email, recipient: { name: f.name, phone: f.phone, address: f.address, province: f.province, postcode: f.postcode }, deliverOn: f.date || null, personalization: { message: f.message } }) });
    const j = await r.json();
    setBusy(false);
    if (r.ok && j.authorizationUrl) { clear(); window.location.href = j.authorizationUrl; return; }
    setErr(j.error === 'price_changed' ? `The price changed to ${naira(j.newTotalKobo)}. Review your cart and try again.` : j.message ?? 'Checkout failed. Nothing was charged.');
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="two" onSubmit={pay}>
      <div>
        {items.map((i) => (
          <div className="box" key={i.offerId}><div className="row"><b>{i.name}</b><span className="price">{q ? naira(q.quote.lines.find((l) => l.offerId === i.offerId)?.lineSellKobo ?? 0) : '...'}</span></div>
            <div><button type="button" className="chip" onClick={() => setQty(i.offerId, i.qty - 1)} aria-label="Fewer">&minus;</button> {i.qty} <button type="button" className="chip" onClick={() => setQty(i.offerId, i.qty + 1)} aria-label="More">+</button> <button type="button" className="chip" onClick={() => remove(i.offerId)}>Remove</button></div></div>
        ))}
        <div className="box"><h3>Recipient in {city}</h3>
          <label className="fld">Full name<input required value={f.name} onChange={set('name')} /></label>
          <label className="fld">Phone<input value={f.phone} onChange={set('phone')} /></label>
          <label className="fld">Full delivery address<input required value={f.address} onChange={set('address')} /></label>
          <label className="fld">State / province (if your country has them)<input value={f.province} onChange={set('province')} /></label>
          <label className="fld">Postcode / ZIP (if your country has them)<input value={f.postcode} onChange={set('postcode')} /></label>
          <label className="fld">Deliver on (optional, schedule ahead)<input type="date" value={f.date} onChange={set('date')} /></label>
          <label className="fld">Gift message<textarea rows={3} maxLength={300} value={f.message} onChange={set('message')} /></label>
          <label className="fld">Your email<input required type="email" value={f.email} onChange={set('email')} /></label>
        </div>
      </div>
      <aside className="box">
        <h3>Delivery</h3>
        {q?.options.map((o) => (
          <label className="opt" key={o.method}><input type="radio" name="m" checked={q.method === o.method} onChange={() => setMethod(o.method)} /><span>{o.label}<br /><span className="note">{o.method === 'same' ? 'Today' : `${o.minDays} to ${o.maxDays} days`}</span></span><b style={{ marginLeft: 'auto' }}>{naira(o.deliveryKobo)}</b></label>
        ))}
        <h3 style={{ marginTop: 16 }}>Pay with</h3>
        <label className="opt"><input type="radio" name="p" checked={payer === 'local'} onChange={() => setPayer('local')} /><span>Nigerian card, bank transfer or USSD</span></label>
        <label className="opt"><input type="radio" name="p" checked={payer === 'international'} onChange={() => setPayer('international')} /><span>International card</span></label>
        {q && (<>
          <div className="row"><span>Items</span><span>{naira(q.quote.itemsKobo)}</span></div>
          <div className="row"><span>Delivery to {city}</span><span>{naira(q.quote.deliveryKobo)}</span></div>
          <div className="row"><span>Payment processing</span><span>{naira(q.quote.paymentFeeKobo)}</span></div>
          <div className="row total"><span>Total to pay (NGN)</span><span>{naira(q.quote.totalKobo)}</span></div>
        </>)}
        {err && <p className="no" role="alert">{err}</p>}
        <button className="btn" style={{ width: '100%', marginTop: 10 }} disabled={busy || !q || !q.quoteId || !q.paymentsReady}>{busy ? 'Starting payment...' : 'Pay with Paystack'}</button>
        {q && !q.paymentsReady && <p className="note">Payments are not connected yet. This site is showing sample gifts and real price calculations, but cannot take an order until the database and Paystack are configured.</p>}
      </aside>
    </form>
  );
}
