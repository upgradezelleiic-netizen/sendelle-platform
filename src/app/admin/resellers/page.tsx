import Link from 'next/link';
import { listResellers, pendingTopups } from '@/lib/resellers';
import { naira2 } from '@/lib/format';
import { adjustWalletAction, reviewReseller, reviewTopupAction } from '../store-actions';

export const dynamic = 'force-dynamic';

const when = (t: string) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });
const PILL: Record<string, string> = { pending: 'warn', approved: 'ok', rejected: '', suspended: 'warn' };

export default async function Resellers() {
  const [list, tops] = await Promise.all([listResellers(), pendingTopups()]);
  const owed = list.reduce((n, r) => n + r.balanceKobo, 0);
  return <>
    <h1>Resellers</h1>
    <p className="sub">Resellers buy at a discount with a prepaid wallet and place orders through the API. Their orders arrive in <Link href="/admin/gift-orders?s=confirmed">Gift orders → To ship</Link> already paid.
      Share <Link href="/reseller" target="_blank">www.deedeegifts.store/reseller</Link> with people who want to resell.</p>

    <div className="gcalls">
      <div className={'gcall' + (tops.length ? ' hot' : '')}><b>{tops.length}</b><span>top-ups to check</span></div>
      <div className="gcall"><b>{list.filter((r) => r.status === 'pending').length}</b><span>applications</span></div>
      <div className="gcall"><b>{list.filter((r) => r.status === 'approved').length}</b><span>active resellers</span></div>
      <div className="gcall"><b>{naira2(owed)}</b><span>held in wallets</span></div>
    </div>

    {tops.length > 0 && <section className="panel"><h3>Wallet top-ups to confirm</h3>
      <p className="note">Check each transfer in your Access Bank app. Approving credits the wallet; change the amount if they sent a different sum.</p>
      {tops.map((t) => (
        <div key={t.id} className="topup">
          {t.proofImage && <a href={`/api/img/${t.proofImage}`} target="_blank" rel="noopener noreferrer"><img src={`/api/img/${t.proofImage}`} alt="Transfer screenshot" /></a>}
          <div><b>{t.businessName}</b><br /><span className="note">{when(t.createdAt)}</span><div className="gototal">Says they sent <b>{naira2(t.amountKobo)}</b></div>
            <form action={reviewTopupAction} className="mv"><input type="hidden" name="id" value={t.id} /><input type="hidden" name="decision" value="approve" />
              <input name="amount" inputMode="decimal" defaultValue={t.amountKobo / 100} aria-label="Amount to credit (₦)" style={{ width: 110 }} /><button className="btn sm ok">✓ Approve and credit</button></form>
            <form action={reviewTopupAction} className="mv"><input type="hidden" name="id" value={t.id} /><input type="hidden" name="decision" value="reject" /><button className="chip danger">Reject</button></form>
          </div>
        </div>
      ))}
    </section>}

    {list.map((r) => (
      <details key={r.userId} className="panel gitem" open={r.status === 'pending'}>
        <summary><span className="rvavatar sm" aria-hidden="true">{r.businessName.charAt(0).toUpperCase()}</span>
          <span className="gsum"><b>{r.businessName}</b><span className="note">{r.email} · {r.discountBps / 100}% off · wallet {naira2(r.balanceKobo)}</span></span>
          <span className={'pill ' + PILL[r.status]}>{r.status}</span></summary>
        <dl className="kv" style={{ marginTop: 12 }}>
          <dt>Contact</dt><dd>{r.fullName ?? ''} · <a href={`tel:${r.phone}`}>{r.phone}</a></dd>
          {r.website && <><dt>Link</dt><dd>{r.website}</dd></>}
          {r.about && <><dt>How they sell</dt><dd>{r.about}</dd></>}
          <dt>Applied</dt><dd>{when(r.createdAt)}</dd>
        </dl>
        <form action={reviewReseller} className="inline" style={{ marginTop: 12 }}><input type="hidden" name="id" value={r.userId} />
          <label className="fld">Status<select name="status" defaultValue={r.status === 'pending' ? 'approved' : r.status}><option value="approved">Approved</option><option value="pending">Pending</option><option value="suspended">Suspended</option><option value="rejected">Rejected</option></select></label>
          <label className="fld">Discount %<input name="discount" type="number" min="0" max="90" step="0.5" defaultValue={r.discountBps / 100} /></label>
          <label className="fld">Note shown to them (optional)<input name="note" defaultValue={r.adminNote ?? ''} /></label>
          <button className="btn sm">{r.status === 'pending' ? 'Save decision' : 'Save'}</button></form>
        {r.status === 'approved' && <form action={adjustWalletAction} className="inline" style={{ marginTop: 10 }}><input type="hidden" name="id" value={r.userId} />
          <label className="fld">Adjust wallet (₦, use − to deduct)<input name="amount" inputMode="decimal" placeholder="e.g. 5000 or -2000" /></label>
          <label className="fld">Reason<input name="note" placeholder="e.g. Bonus" /></label><button className="chip">Apply</button></form>}
      </details>
    ))}
    {!list.length && <div className="empty">No resellers yet. Share www.deedeegifts.store/reseller to invite them.</div>}
  </>;
}
