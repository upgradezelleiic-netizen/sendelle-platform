'use client';
import { useEffect, useRef, useState } from 'react';
import UploadForm from './UploadForm';
import { placeOrder } from '@/app/store-actions';
import { naira2 } from '@/lib/format';
import { useGift } from './GiftOptions';
import { checkCoupon } from '@/app/store-actions';
import { NG_STATES, TIME_SLOTS } from '@/lib/giftprice';

type Props = {
  bank: { bank: string; number: string; name: string };
  prefill: { name: string; email: string };
  countries: [string, string][];
};

const Pin = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>;

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={'copy' + (done ? ' done' : '')} aria-label={`Copy ${label}`} onClick={async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch {}
  }}>{done ? 'Copied' : 'Copy'}</button>;
}

export default function OrderForm({ bank, prefill, countries }: Props) {
  const { product, designs, nameOf, design, size, qty, setQty, photo, unitKobo, itemsKobo, totalKobo,
    addons, picked, toggleAddon, coupon, setCoupon, discountKobo, country, setCountry, state, setState, zone, deliveryKobo } = useGift();
  const [code, setCode] = useState('');
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const apply = async () => {
    if (!code.trim()) return;
    setChecking(true); setCodeMsg(null);
    try {
      const r = await checkCoupon(code);
      if (r.ok) { setCoupon({ code: r.code, kind: r.kind, value: r.value, minKobo: r.minKobo, label: r.label }); setCode(''); }
      else setCodeMsg(r.error);
    } catch { setCodeMsg('Could not check the code. Try again.'); }
    setChecking(false);
  };
  const couponShort = coupon && discountKobo === 0 && coupon.minKobo > 0 ? `Add ${naira2(coupon.minKobo - (itemsKobo + addons.filter((a) => picked.includes(a.id)).reduce((t, a) => t + a.priceKobo, 0)))} more to use ${coupon.code}.` : null;
  const [shot, setShot] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** sticky button: place the order when everything is filled, otherwise take the customer to the next thing to fill */
  const buy = () => {
    const form = box.current?.closest('form');
    if (!form) return;
    if (form.checkValidity()) { form.requestSubmit(); return; }
    const bad = form.querySelector<HTMLElement>(':invalid:not(fieldset)');
    const target = (bad?.closest('.osec') as HTMLElement | null) ?? bad;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (bad && bad.getAttribute('type') !== 'file') setTimeout(() => bad.focus({ preventScroll: true }), 450);
  };
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot); }, [shot]);
  const sizeName = size === null ? null : product.sizes[size].name;
  const choice = [designs ? (design !== null ? nameOf(design) : 'Default') : null, sizeName].filter(Boolean).join(' · ');
  const thumb = product.images[designs && design !== null ? design : photo] ?? product.images[0];
  const totalText = naira2(totalKobo);

  return (
    <UploadForm action={placeOrder} className="ordform" submitLabel={`Place order · ${totalText}`} busyLabel="Placing your order..." submitClass="btn big">
      <input type="hidden" name="product" value={product.id} />
      <input type="hidden" name="qty" value={qty} />
      {designs && design !== null && <input type="hidden" name="design" value={design + 1} />}
      {sizeName && <input type="hidden" name="size" value={sizeName} />}
      {coupon && <input type="hidden" name="coupon" value={coupon.code} />}
      {picked.map((id) => <input key={id} type="hidden" name="addon" value={id} />)}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />

      <div className="osec" ref={box}>
        <h3><span aria-hidden="true">🎁</span> Your order</h3>
        <div className="ochoice">
          {thumb ? <img src={`/api/img/${thumb}`} alt="" /> : <span className="pnoimg">🎁</span>}
          <div><b>{product.name}</b>{choice && <span>{choice}</span>}<span className="note">{naira2(unitKobo)} each</span></div>
          {choice && <a href="#options" className="chip">Change</a>}
        </div>
        <div className="qtyrow"><span>Quantity</span>
          <div className="qty"><button type="button" onClick={() => setQty(qty - 1)} aria-label="One fewer">−</button><b key={qty} aria-live="polite">{qty}</b><button type="button" onClick={() => setQty(qty + 1)} aria-label="One more">+</button></div>
        </div>
      </div>

      {addons.length > 0 && (
        <div className="osec">
          <h3><span aria-hidden="true">✨</span> Add something extra <em>(Optional)</em></h3>
          <div className="addons">
            {addons.map((a) => {
              const on = picked.includes(a.id);
              return (
                <button key={a.id} type="button" className={'addon' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggleAddon(a.id)}>
                  {a.image ? <img src={`/api/img/${a.image}`} alt="" loading="lazy" /> : <span className="pnoimg">🎁</span>}
                  <span className="an">{a.name}</span><b>+{naira2(a.priceKobo)}</b>
                  <i className="acheck" aria-hidden="true">{on ? '✓' : '+'}</i>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="osec">
        <h3><span aria-hidden="true">👤</span> Your details</h3>
        <input name="sender_name" required placeholder="Your name (sender)" autoComplete="name" defaultValue={prefill.name} />
        <input name="sender_phone" required type="tel" inputMode="tel" placeholder="Your phone / WhatsApp number" autoComplete="tel" />
        <input name="sender_email" required type="email" inputMode="email" placeholder="Your email" autoComplete="email" defaultValue={prefill.email} />
      </div>

      <div className="osec">
        <h3 className="blue"><Pin /> Delivery info</h3>
        <input name="recipient_name" required placeholder="Recipient name" />
        <input name="recipient_phone" required type="tel" inputMode="tel" placeholder="Recipient phone" />
        <textarea name="street" required rows={2} placeholder="Street address" />
        <input name="apartment" placeholder="Apartment, suite, unit, etc. (Optional)" />
        <input name="city" required placeholder="City" />
        <select name="country" required value={country} onChange={(e) => { setCountry(e.target.value); setState(''); }} aria-label="Country">
          {countries.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
        </select>
        {country === 'NG'
          ? <select name="state" required value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
              <option value="" disabled>Choose state</option>
              {NG_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          : <input name="state" placeholder="State / region" value={state} onChange={(e) => setState(e.target.value)} />}
        <p className="ohint left zonehint">🚚 Delivery {zone ? `to ${zone.name}` : country === 'NG' && !state ? '' : 'here'}: <b>{naira2(deliveryKobo)}</b>{zone && zone.extraKobo > 0 ? ` (includes +${naira2(zone.extraKobo)} for ${zone.name})` : ''}</p>
        <input name="zip" placeholder="ZIP code (Optional)" />
        <div className="inline2">
          <label className="olabel">Delivery date (optional)<input name="deliver_on" type="date" /></label>
          <label className="olabel">Delivery time<select name="time_slot" defaultValue="">{TIME_SLOTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        <textarea name="notes" rows={2} placeholder="Additional notes (gate code, landmark, etc.)" />
      </div>

      <div className="osec">
        <h3><span className="heart" aria-hidden="true">❤</span> Love note <em>(Optional)</em></h3>
        <textarea name="love_note" rows={4} maxLength={600} className="love" placeholder="Write a heartfelt message to be included with your gift..." />
        <p className="ohint">This note will be printed on a card.</p>
        <label className="anon"><input type="checkbox" name="anonymous" /> <span><b>Send anonymously</b><br />We will not tell the recipient who sent it. 🤫</span></label>
      </div>

      <div className="osec">
        <h3 className="blue"><span aria-hidden="true">🧾</span> Payment summary</h3>
        <div className="srow"><span>{choice || 'Gift'}{qty > 1 ? ` (${naira2(unitKobo)} × ${qty})` : ''}</span><span>{naira2(itemsKobo)}</span></div>
        {addons.filter((a) => picked.includes(a.id)).map((a) => <div className="srow" key={a.id}><span>+ {a.name}</span><span>{naira2(a.priceKobo)}</span></div>)}
        {coupon && discountKobo > 0 && <div className="srow disc"><span>Coupon {coupon.code} ({coupon.label})</span><span>−{naira2(discountKobo)}</span></div>}
        <div className="srow"><span>Delivery{zone ? ` (${zone.name})` : ''}</span><span>{naira2(deliveryKobo)}</span></div>
        <div className="srow tot"><span>Total</span><b>{totalText}</b></div>
        <div className="coupon">
          {coupon
            ? <p className="cpon">🏷️ <b>{coupon.code}</b> applied · {coupon.label} <button type="button" className="chip" onClick={() => setCoupon(null)}>Remove</button></p>
            : <div className="cprow"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" maxLength={40}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} /><button type="button" className="btn sm" onClick={apply} disabled={checking || !code.trim()}>{checking ? '...' : 'Apply'}</button></div>}
          {codeMsg && <p className="aerr">{codeMsg}</p>}
          {couponShort && <p className="ohint left">{couponShort}</p>}
        </div>
      </div>

      <div className="osec bankbox">
        <h3><span aria-hidden="true">🏦</span> Pay by bank transfer</h3>
        <p>Transfer exactly <b>{totalText}</b> to this account, then upload your screenshot below.</p>
        <dl>
          <dt>Bank</dt><dd>{bank.bank}</dd>
          <dt>Account number</dt><dd><b className="acct">{bank.number}</b><Copy text={bank.number} label="account number" /></dd>
          <dt>Account name</dt><dd>{bank.name}</dd>
          <dt>Amount</dt><dd><b>{totalText}</b><Copy text={String(totalKobo / 100)} label="amount" /></dd>
        </dl>
      </div>

      <div className="osec">
        <h3><span aria-hidden="true">📸</span> Upload payment screenshot</h3>
        <label className={'drop' + (shot ? ' has' : '')}>
          <input type="file" name="proof" accept="image/*" required data-resize="1600" onChange={(e) => {
            const f = e.target.files?.[0]; setShot(f ? URL.createObjectURL(f) : null);
          }} />
          {shot ? <><img src={shot} alt="Your payment screenshot" /><span>Tap to change screenshot</span></> : <><b>Tap to upload your screenshot</b><span>JPG or PNG of your successful transfer</span></>}
        </label>
        <p className="ohint left">Your order goes to our team right away. We confirm your payment, then start preparing your gift.</p>
      </div>

      <div className="buybar">
        <button type="button" onClick={buy}><span>{shot ? 'Place order' : 'Purchase Now'}</span><b key={totalKobo}>{totalText}</b><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
      </div>
    </UploadForm>
  );
}
