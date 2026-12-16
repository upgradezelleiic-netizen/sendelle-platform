import Link from 'next/link';
import type { Metadata } from 'next';
import { getUser } from '@/lib/auth';
import { getReseller, listApiKeys, resellerOrders, resellerUnit, walletHistory } from '@/lib/resellers';
import { BANK, designName, listProducts, SHORT_LABEL } from '@/lib/store';
import { naira2 } from '@/lib/format';
import UploadForm from '@/components/UploadForm';
import NewKey from '@/components/NewKey';
import { applyReseller, dropKey, orderForCustomer, topUp } from './actions';
import { COUNTRIES } from '@/lib/countries';
import { liveAnnouncements } from '@/lib/announce';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Resellers · Deedee Gifts', description: 'Sell Deedee Gifts at wholesale prices. Get an API key, connect your store and earn on every order.' };

const when = (t: string) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });
const KIND: Record<string, string> = { topup: 'Wallet top-up', order: 'Order', refund: 'Refund', adjust: 'Adjustment' };

function Pitch() {
  return (
    <section className="rshero">
      <div className="eyebrow">Deedee Gifts for resellers</div>
      <h1>Sell our gifts. <em className="shimmer">Keep the profit.</em></h1>
      <p>Get wholesale prices on every gift, set your own selling price, and place orders from your website, app or WhatsApp. We handle the gift and delivery.</p>
      <div className="rsperks">
        <div><span>💰</span><b>Wholesale prices</b><small>A discount on every gift</small></div>
        <div><span>🔑</span><b>Your own API key</b><small>Connect your store or app</small></div>
        <div><span>👛</span><b>Prepaid wallet</b><small>Orders are paid instantly</small></div>
        <div><span>📦</span><b>We deliver</b><small>Your customer gets a tracking link</small></div>
      </div>
    </section>
  );
}

export default async function ResellerPage() {
  const u = await getUser();
  if (!u) return (
    <main className="wrap page reseller"><Pitch />
      <div className="box rscta"><h3>Start reselling</h3><p className="note">Create a free account or sign in, then apply. We review applications quickly.</p>
        <div className="cta"><Link className="btn" href="/signup?next=/reseller">Create account</Link><Link className="btn ghost2" href="/login?next=/reseller">Sign in</Link></div>
        <p className="note"><Link href="/reseller/docs">Read the API docs →</Link></p></div>
    </main>
  );
  const rs = await getReseller(u.id);

  if (!rs || rs.status === 'rejected') return (
    <main className="wrap page reseller"><Pitch />
      {rs?.status === 'rejected' && <p className="aerr">Your last application was not approved{rs.adminNote ? `: ${rs.adminNote}` : '.'} You can update it and apply again.</p>}
      <div className="box rsapply"><h3>Apply to become a reseller</h3>
        <UploadForm action={applyReseller} submitLabel="Send application" busyLabel="Sending...">
          <label className="fld">Business or brand name<input name="business_name" required defaultValue={rs?.businessName} placeholder="e.g. Chi's Gift Corner" /></label>
          <label className="fld">Phone / WhatsApp<input name="phone" type="tel" required defaultValue={rs?.phone} /></label>
          <label className="fld">Website, Instagram or WhatsApp link (optional)<input name="website" defaultValue={rs?.website ?? ''} /></label>
          <label className="fld">How will you sell our gifts? (optional)<textarea name="about" rows={3} defaultValue={rs?.about ?? ''} placeholder="e.g. I run a gift page on Instagram with 5k followers and want to connect my website." /></label>
        </UploadForm>
      </div>
    </main>
  );

  if (rs.status === 'pending' || rs.status === 'suspended') return (
    <main className="wrap page reseller">
      <div className="placed"><div className="tick" style={{ background: rs.status === 'pending' ? '#f5a524' : 'var(--bad)' }} aria-hidden="true">{rs.status === 'pending' ? '⏳' : '!'}</div>
        <h1>{rs.status === 'pending' ? 'Application received' : 'Account paused'}</h1>
        <p>{rs.status === 'pending' ? `Thanks, ${rs.businessName}. We are reviewing your application and will approve it shortly.` : `Your reseller account is paused${rs.adminNote ? `: ${rs.adminNote}` : '.'} Message us on WhatsApp if you have questions.`}</p>
        <p><Link href="/reseller/docs">Read the API docs while you wait →</Link></p>
      </div>
    </main>
  );

  const [keys, tx, orders, sample, news] = await Promise.all([listApiKeys(u.id), walletHistory(u.id, 30), resellerOrders(u.id, 20), listProducts({ sort: 'featured' }), liveAnnouncements(['resellers'])]);
  const pendingTop = tx.filter((t) => t.kind === 'topup' && t.status === 'pending');
  const countries = Object.entries(COUNTRIES).map(([k, c]) => [k, c.name] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <main className="wrap page reseller">
      <div className="row"><div><h1>{rs.businessName}</h1><p className="sub">Reseller dashboard · {rs.discountBps / 100}% off every gift</p></div><span className="cta" style={{ margin: 0 }}><a className="btn sm" href="#order">🎁 Order for a customer</a><Link className="btn sm ghost2" href="/reseller/docs">API docs</Link></span></div>

      {news.map((n) => (
        <div key={n.id} className="rsnews">{n.image && <img src={`/api/img/${n.image}`} alt="" />}
          <div><b>📣 {n.title}</b>{n.body && <p>{n.body}</p>}{n.buttonText && n.buttonUrl && <a className="btn sm" href={n.buttonUrl}>{n.buttonText}</a>}</div></div>
      ))}
      <div className="rsstats">
        <div className="rsbal"><span>Wallet balance</span><b>{naira2(rs.balanceKobo)}</b>{pendingTop.length > 0 && <small>{pendingTop.length} top-up waiting for confirmation</small>}</div>
        <div><span>Your discount</span><b>{rs.discountBps / 100}%</b></div>
        <div><span>Orders placed</span><b>{orders.length}{orders.length === 20 ? '+' : ''}</b></div>
      </div>

      <div className="two">
        <div className="box"><h3>👛 Top up your wallet</h3>
          <p className="note">Transfer any amount to this account, then upload the screenshot. We credit your wallet once we confirm it.</p>
          <dl className="kv"><dt>Bank</dt><dd>{BANK.bank}</dd><dt>Account number</dt><dd><b>{BANK.number}</b></dd><dt>Account name</dt><dd>{BANK.name}</dd></dl>
          <UploadForm action={topUp} submitLabel="Send top-up" busyLabel="Uploading..." resetOnSuccess>
            <label className="fld">Amount you sent (₦)<input name="amount" inputMode="decimal" required placeholder="50000" /></label>
            <label className="fld">Transfer screenshot<input type="file" name="proof" accept="image/*" required data-resize="1600" /></label>
          </UploadForm>
        </div>
        <div className="box"><h3>🔑 API keys</h3>
          <p className="note">Use a key to connect your website or app. Orders placed with it are paid from your wallet.</p>
          <NewKey />
          {keys.map((k) => (
            <form key={k.id} action={dropKey} className="keyrow"><input type="hidden" name="id" value={k.id} />
              <span><code>{k.prefix}…</code> {k.label && <b>{k.label}</b>}<br /><span className="note">Created {when(k.createdAt)} · {k.lastUsedAt ? `last used ${when(k.lastUsedAt)}` : 'never used'}</span></span>
              <button className="chip danger">Revoke</button></form>
          ))}
          {!keys.length && <p className="note">No keys yet.</p>}
        </div>
      </div>

      <div className="box rsorder" id="order"><h3>🎁 Order for my customer</h3>
        <p className="note">No website needed. Fill this in for your customer and the cost is taken from your wallet. We prepare and deliver the gift; you share the tracking link.</p>
        {sample.length ? (
          <UploadForm action={orderForCustomer} submitLabel="Place order from wallet" busyLabel="Placing order..." resetOnSuccess>
            <div className="inline">
              <label className="fld">Gift<select name="product" required defaultValue="">
                <option value="" disabled>Choose a gift</option>
                {sample.map((p) => <option key={p.id} value={p.id}>{p.name}{p.pickDesign && p.images.length > 1 ? ` (designs: ${p.images.map((_, i) => `${i + 1} ${designName(p, i)}`).join(', ')})` : ''}{p.sizes.length ? ` (sizes: ${p.sizes.map((x) => x.name).join(', ')})` : ''} · your price {naira2(resellerUnit(p.priceKobo, rs.discountBps))} + {naira2(p.deliveryKobo)} delivery</option>)}
              </select></label>
              <label className="fld">Quantity<input name="qty" type="number" min="1" max="50" defaultValue="1" required /></label>
              <label className="fld">Design number (only for gifts with designs)<input name="design" type="number" min="1" max="20" placeholder="e.g. 2" /></label>
              <label className="fld">Size (only for gifts with sizes)<input name="size" placeholder="e.g. 4PCS" /></label>
            </div>
            <div className="inline">
              <label className="fld">Recipient name<input name="recipient_name" required /></label>
              <label className="fld">Recipient phone<input name="recipient_phone" type="tel" inputMode="tel" required /></label>
            </div>
            <label className="fld">Street address<input name="street" required /></label>
            <div className="inline">
              <label className="fld">Apartment (optional)<input name="apartment" /></label>
              <label className="fld">City<input name="city" required /></label>
              <label className="fld">State<input name="state" /></label>
              <label className="fld">Country<select name="country" defaultValue="NG">{countries.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            </div>
            <div className="inline">
              <label className="fld">From (name on the card, optional)<input name="sender_name" placeholder={rs.businessName} /></label>
              <label className="fld">Delivery date (optional)<input name="deliver_on" type="date" /></label>
              <label className="fld">Your reference (optional)<input name="reference" placeholder="e.g. IG-0042" /></label>
            </div>
            <label className="fld">Love note (optional)<textarea name="love_note" rows={2} maxLength={600} /></label>
            <label className="fld">Delivery notes (optional)<input name="notes" placeholder="Landmark, gate code..." /></label>
          </UploadForm>
        ) : <p className="note">Gifts will show here once they are in the shop.</p>}
      </div>

      {sample.length > 0 && <div className="box"><h3>Your prices</h3><div className="tblwrap"><table className="t"><thead><tr><th>Gift</th><th>Retail</th><th>Your price</th><th>Delivery</th><th>You earn at retail</th></tr></thead><tbody>
        {sample.slice(0, 12).map((p) => { const yp = resellerUnit(p.priceKobo, rs.discountBps); return <tr key={p.id}><td>{p.name}</td><td>{naira2(p.priceKobo)}</td><td><b>{naira2(yp)}</b></td><td>{naira2(p.deliveryKobo)}</td><td className="earn">{naira2(p.priceKobo - yp)}</td></tr>; })}
      </tbody></table></div><p className="note">Get the full list with ids from the API: GET /api/v1/products.</p></div>}

      <div className="box"><h3>Recent orders</h3>
        {orders.map((o) => <Link key={o.id} className="olist" href={`/track/${o.number}?k=${o.accessKey}`}><span><b>{o.number}</b>{o.resellerRef && <span className="note"> · ref {o.resellerRef}</span>}<br /><span className="note">{o.productName} × {o.qty} → {o.recipientName}, {o.city} · {naira2(o.totalKobo)}{o.refunded ? ' · refunded' : ''}</span></span><span className={'stag ' + o.status}>{SHORT_LABEL[o.status]}</span></Link>)}
        {!orders.length && <p className="note">No orders yet. Place your first one through the API.</p>}
      </div>

      <div className="box"><h3>Wallet history</h3>
        {tx.map((t) => <div key={t.id} className="row txrow"><span>{KIND[t.kind]}{t.note && t.kind !== 'topup' ? ` · ${t.note}` : ''}<br /><span className="note">{when(t.createdAt)}{t.status !== 'approved' ? ` · ${t.status === 'pending' ? 'waiting for confirmation' : 'not confirmed'}` : ''}</span></span>
          <b className={t.amountKobo >= 0 ? 'plus' : 'minus'}>{t.amountKobo >= 0 ? '+' : '−'}{naira2(Math.abs(t.amountKobo))}</b></div>)}
        {!tx.length && <p className="note">No wallet activity yet.</p>}
      </div>
    </main>
  );
}
