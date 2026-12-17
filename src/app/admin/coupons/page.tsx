import { listCoupons } from '@/lib/store';
import { naira2 } from '@/lib/format';
import { couponText } from '@/lib/giftprice';
import UploadForm from '@/components/UploadForm';
import { deleteCoupon, saveCoupon, toggleCoupon } from '../extras-actions';

export const dynamic = 'force-dynamic';
const when = (t: string | null) => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }) : null);

export default async function Coupons() {
  const coupons = await listCoupons();
  const now = Date.now();
  const state = (c: (typeof coupons)[number]) => !c.active ? ['Off', 'warn'] : c.maxUses !== null && c.used >= c.maxUses ? ['Used up', 'warn']
    : c.endsAt && new Date(c.endsAt).getTime() <= now ? ['Ended', 'warn'] : c.startsAt && new Date(c.startsAt).getTime() > now ? ['Scheduled', ''] : ['Live', 'ok'];
  return <>
    <h1>Coupons</h1>
    <p className="sub">Codes customers type at checkout for money off, like XMAS10 or VAL5000. The discount comes off the gift and extras, never the delivery fee. To put a gift itself on sale, add an old price in Gift products.</p>

    <div className="panel" style={{ margin: '14px 0' }}>
      <h3>＋ New coupon</h3>
      <UploadForm action={saveCoupon} className="gform" submitLabel="Create coupon" busyLabel="Saving..." resetOnSuccess>
        <div className="inline">
          <label className="fld">Code<input name="code" required maxLength={40} placeholder="XMAS10" style={{ textTransform: 'uppercase' }} /></label>
          <label className="fld">Type<select name="kind" defaultValue="percent"><option value="percent">Percent off (%)</option><option value="amount">Naira off (₦)</option></select></label>
          <label className="fld">How much off<input name="value" required inputMode="decimal" placeholder="10" /></label>
        </div>
        <div className="inline">
          <label className="fld">Minimum order (₦, optional)<input name="min" inputMode="decimal" placeholder="30000" /></label>
          <label className="fld">How many times it can be used (optional)<input name="max_uses" type="number" min="1" placeholder="No limit" /></label>
        </div>
        <div className="inline">
          <label className="fld">Starts (optional, Lagos time)<input name="starts" type="datetime-local" /></label>
          <label className="fld">Ends (optional, Lagos time)<input name="ends" type="datetime-local" /></label>
        </div>
        <label className="fld">Note for you (optional)<input name="note" maxLength={120} placeholder="Christmas promo on WhatsApp channel" /></label>
      </UploadForm>
    </div>

    {coupons.map((c) => { const [label, cls] = state(c); return (
      <div className="panel cpadmin" key={c.id}>
        <div><b className="cpcode">{c.code}</b> <span className={'pill ' + cls}>{label}</span>
          <p className="note">{couponText(c)}{c.minKobo ? ` · orders from ${naira2(c.minKobo)}` : ''} · used {c.used}{c.maxUses !== null ? ` of ${c.maxUses}` : ''} times
            {c.startsAt ? ` · from ${when(c.startsAt)}` : ''}{c.endsAt ? ` · until ${when(c.endsAt)}` : ''}{c.note ? ` · ${c.note}` : ''}</p></div>
        <div className="gfoot">
          <form action={toggleCoupon}><input type="hidden" name="id" value={c.id} /><button className="chip">{c.active ? 'Turn off' : 'Turn on'}</button></form>
          <form action={deleteCoupon} className="delform"><input type="hidden" name="id" value={c.id} /><label><input type="checkbox" name="confirm" required /> Yes, delete</label><button className="chip danger">Delete</button></form>
        </div>
      </div>); })}
    {!coupons.length && <div className="empty">No coupons yet.</div>}
  </>;
}
