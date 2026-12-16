'use client';
import { useEffect, useRef, useState } from 'react';
import UploadForm from './UploadForm';
import { placeOrder } from '@/app/store-actions';
import { naira2 } from '@/lib/format';

type Props = {
  product: { id: string; name: string; priceKobo: number; deliveryKobo: number; images: string[]; pickDesign: boolean; labels: string[]; sizes: { name: string; extraKobo: number }[] };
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

export default function OrderForm({ product, bank, prefill, countries }: Props) {
  const [qty, setQty] = useState(1);
  const [design, setDesign] = useState<number | null>(null);
  const designs = product.pickDesign && product.images.length > 1 ? product.images : [];
  const [size, setSize] = useState<number | null>(product.sizes.length === 1 ? 0 : null);
  const nameOf = (i: number) => product.labels[i] || `Design ${i + 1}`;
  const [shot, setShot] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** show the chosen design in the big photo gallery too */
  const choose = (i: number) => {
    setDesign(i);
    const g = document.querySelector<HTMLElement>('.gallery'), img = g?.children[i] as HTMLElement | undefined;
    if (g && img) g.scrollTo({ left: img.offsetLeft - g.offsetLeft, behavior: 'smooth' });
  };
  /** sticky button: place the order when everything is filled, otherwise take the customer to the next thing to fill */
  const buy = () => {
    const form = box.current?.closest('form');
    if (!form) return;
    if (form.checkValidity()) { form.requestSubmit(); return; }
    const bad = form.querySelector<HTMLElement>(':invalid:not(fieldset)');
    const target = (bad?.closest('.osec') as HTMLElement | null) ?? bad;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (bad && bad.getAttribute('type') !== 'radio' && bad.getAttribute('type') !== 'file') setTimeout(() => bad.focus({ preventScroll: true }), 450);
  };
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot); }, [shot]);
  const extra = size === null ? 0 : product.sizes[size].extraKobo, unitPrice = product.priceKobo + extra;
  const items = unitPrice * qty, total = items + product.deliveryKobo;
  const totalText = naira2(total);

  return (
    <UploadForm action={placeOrder} className="ordform" submitLabel="Place order" busyLabel="Placing your order..." submitClass="btn big">
      <input type="hidden" name="product" value={product.id} />
      <input type="hidden" name="qty" value={qty} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />

      {designs.length > 0 && (
        <div className="osec">
          <h3><span aria-hidden="true">🎨</span> Choose your design{design !== null && <em> · {nameOf(design)}</em>}</h3>
          <div className="designs" role="radiogroup" aria-label="Design">
            {designs.map((img, i) => (
              <label key={img} className={'design' + (design === i ? ' on' : '')}>
                <input type="radio" name="design" value={i + 1} required checked={design === i} onChange={() => choose(i)} />
                <img src={`/api/img/${img}`} alt={nameOf(i)} loading="lazy" />
                <span>{nameOf(i)}</span>{design === i && <i className="dtick" aria-hidden="true">✓</i>}
              </label>
            ))}
          </div>
          {design === null && <p className="ohint left">Tap the one you want. We will send exactly this design.</p>}
        </div>
      )}

      {product.sizes.length > 0 && (
        <div className="osec">
          <h3><span aria-hidden="true">📏</span> Choose size</h3>
          <div className="sizes" role="radiogroup" aria-label="Size">
            {product.sizes.map((x, i) => (
              <label key={x.name} className={'sizeopt' + (size === i ? ' on' : '')}>
                <input type="radio" name="size" value={x.name} required checked={size === i} onChange={() => setSize(i)} />
                <b>{x.name}</b>{x.extraKobo > 0 && <span>+{naira2(x.extraKobo)}</span>}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="osec" ref={box}>
        <h3><span aria-hidden="true">🎁</span> Your order</h3>
        <div className="qtyrow"><span>Quantity</span>
          <div className="qty"><button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="One fewer">−</button><b key={qty} aria-live="polite">{qty}</b><button type="button" onClick={() => setQty(Math.min(50, qty + 1))} aria-label="One more">+</button></div>
        </div>
      </div>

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
        <input name="state" placeholder="State" />
        <select name="country" required defaultValue="NG" aria-label="Country">
          {countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
        <input name="zip" placeholder="ZIP code (Optional)" />
        <label className="olabel">Delivery date (optional)<input name="deliver_on" type="date" /></label>
        <textarea name="notes" rows={2} placeholder="Additional notes (gate code, landmark, etc.)" />
      </div>

      <div className="osec">
        <h3><span className="heart" aria-hidden="true">❤</span> Love note <em>(Optional)</em></h3>
        <textarea name="love_note" rows={4} maxLength={600} className="love" placeholder="Write a heartfelt message to be included with your gift..." />
        <p className="ohint">This note will be printed on a card.</p>
      </div>

      <div className="osec">
        <h3 className="blue"><span aria-hidden="true">🧾</span> Payment summary</h3>
        <div className="srow"><span>{size !== null ? product.sizes[size].name : 'Base price'}{design !== null ? ` · ${nameOf(design)}` : ''}{qty > 1 ? ` (${naira2(unitPrice)} × ${qty})` : ''}</span><span>{naira2(items)}</span></div>
        <div className="srow"><span>Delivery</span><span>{naira2(product.deliveryKobo)}</span></div>
        <div className="srow tot"><span>Total</span><b>{totalText}</b></div>
      </div>

      <div className="osec bankbox">
        <h3><span aria-hidden="true">🏦</span> Pay by bank transfer</h3>
        <p>Transfer exactly <b>{totalText}</b> to this account, then upload your screenshot below.</p>
        <dl>
          <dt>Bank</dt><dd>{bank.bank}</dd>
          <dt>Account number</dt><dd><b className="acct">{bank.number}</b><Copy text={bank.number} label="account number" /></dd>
          <dt>Account name</dt><dd>{bank.name}</dd>
          <dt>Amount</dt><dd><b>{totalText}</b><Copy text={String(total / 100)} label="amount" /></dd>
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
        <button type="button" onClick={buy}><span>{shot ? 'Place order' : 'Purchase Now'}</span><b key={total}>{totalText}</b><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
      </div>
    </UploadForm>
  );
}
