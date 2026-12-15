import Link from 'next/link';
import { overview } from '@/lib/admin';
import { naira } from '@/lib/format';
import { COUNTRIES } from '@/lib/countries';
import { AreaChart, Delta, HBars, Spark } from '@/components/charts';
import { orderCounts } from '@/lib/store';

const STATUS: Record<string, string> = { pending_payment: 'Awaiting payment', paid: 'Paid', processing: 'Preparing', dispatched: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };

export default async function Overview({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const [o, gc] = await Promise.all([overview(Number(range) || 30), orderCounts()]);
  const margin = o.rev30 ? Math.round((o.profit / o.rev30) * 100) : 0;
  const aov = o.ord30 ? o.rev30 / o.ord30 : 0, aovPrev = o.ordPrev ? o.revPrev / o.ordPrev : 0;
  const done = o.checklist.filter((c) => c.done).length;
  const conv = o.funnel.quotes ? Math.round((o.funnel.paid / o.funnel.quotes) * 100) : 0;
  return <>
    <div className="row"><div><h1>Dashboard</h1><p className="sub">The last {o.range} days at a glance. Updated every time you open this page.</p></div><nav className="tabs" aria-label="Date range">{[7, 30, 90].map((r) => <Link key={r} href={`/admin?range=${r}`} className={o.range === r ? 'on' : ''}>{r} days</Link>)}</nav></div>
    <div className="gcalls">
      <Link href="/admin/gift-orders?s=awaiting_payment" className={'gcall' + (gc.awaiting_payment ? ' hot' : '')}><b>{gc.awaiting_payment ?? 0}</b><span>payment{gc.awaiting_payment === 1 ? '' : 's'} to check</span></Link>
      <Link href="/admin/gift-orders?s=confirmed" className="gcall"><b>{gc.confirmed ?? 0}</b><span>to ship</span></Link>
      <Link href="/admin/gift-orders?s=shipped" className="gcall"><b>{gc.shipped ?? 0}</b><span>on the way</span></Link>
      <Link href="/admin/gifts" className="gcall add"><b>＋</b><span>Add a gift</span></Link>
    </div>
    <div className="kpis">
      <div className="kpi"><span className="l">Revenue</span><b>{naira(o.rev30)}</b><Delta cur={o.rev30} prev={o.revPrev} days={o.range} /><Spark data={o.daily.map((d) => d.kobo)} /></div>
      <div className="kpi"><span className="l">Orders</span><b>{o.ord30}</b><Delta cur={o.ord30} prev={o.ordPrev} days={o.range} /><Spark data={o.daily.map((d) => d.n)} /></div>
      <div className="kpi"><span className="l">Estimated profit</span><b>{naira(o.profit)}</b><span className="dl flat">{margin}% of revenue, after costs and fees</span></div>
      <div className="kpi"><span className="l">Average order</span><b>{naira(aov)}</b><Delta cur={aov} prev={aovPrev} days={o.range} /></div>
      <div className="kpi"><span className="l">Customers</span><b>{o.cust}</b><span className="dl flat">{o.custNew} joined recently</span></div>
      <div className="kpi"><span className="l">Needs action</span><b>{o.todo}</b><Link className="dl up" href="/admin/orders?f=action">Open orders →</Link></div>
    </div>

    <div className="grid2">
      <div className="panel"><h3>Revenue by day</h3><AreaChart data={o.daily.map((d) => d.kobo)} labels={o.daily.map((d) => new Date(d.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))} /></div>
      <div className="panel"><h3>Needs your attention</h3>
        <div className="alerts">{o.alerts.length ? o.alerts.map((a) => <Link key={a.text} href={a.href} className={'alert ' + a.level}><i />{a.text}</Link>) : <p className="note">Nothing needs attention. 🎉</p>}</div></div>
    </div>

    <div className="grid3">
      <div className="panel"><h3>Top destinations</h3>{o.dest.length ? <HBars rows={o.dest.map((d) => ({ label: `${d.city}, ${COUNTRIES[d.country]?.name ?? d.country}`, value: d.kobo, text: naira(d.kobo) }))} /> : <p className="note">No paid orders yet.</p>}</div>
      <div className="panel"><h3>Best-selling gifts</h3>{o.gifts.length ? <HBars rows={o.gifts.map((g) => ({ label: g.name, value: g.kobo, text: `${g.qty} sold` }))} /> : <p className="note">No sales yet.</p>}</div>
      <div className="panel"><h3>How customers pay</h3>{o.channels.length ? <HBars rows={o.channels.map((c) => ({ label: c.ch.replace('_', ' '), value: c.kobo, text: `${c.n} · ${naira(c.kobo)}` }))} /> : <p className="note">No payments yet.</p>}</div>
      <div className="panel"><h3>Top customers</h3>{o.topCustomers.length ? <HBars rows={o.topCustomers.map((c) => ({ label: c.email, value: c.kobo, text: naira(c.kobo) }))} /> : <p className="note">No customers have paid yet.</p>}</div>
      <div className="panel"><h3>Orders by status</h3>{o.byStatus.length ? <HBars rows={o.byStatus.map((s) => ({ label: STATUS[s.status] ?? s.status, value: s.n, text: String(s.n) }))} /> : <p className="note">No orders yet.</p>}</div>
    </div>

    <div className="grid2">
      <div className="panel"><h3>Latest orders</h3>
        {o.recent.length ? <div className="tblwrap"><table className="t"><thead><tr><th>Order</th><th>Customer</th><th>To</th><th>Total</th><th>Status</th></tr></thead><tbody>
          {o.recent.map((r) => <tr key={r.number}><td><Link href={`/admin/orders/${r.number}`}>{r.number}</Link></td><td>{r.email}</td><td>{r.city}</td><td>{naira(Number(r.total_kobo))}</td><td><span className={'sttag ' + r.status}>{STATUS[r.status] ?? r.status}</span></td></tr>)}</tbody></table></div> : <p className="note">Orders will appear here as soon as customers pay.</p>}</div>
      <div className="grid" style={{ gridTemplateColumns: '1fr', margin: 0 }}>
        <div className="panel"><h3>Setup progress · {done}/{o.checklist.length}</h3><div className="prog"><i style={{ width: `${(done / o.checklist.length) * 100}%` }} /></div>
          {o.checklist.map((c) => <Link key={c.label} href={c.href} className={'chk' + (c.done ? ' done' : '')}><span className="dot">{c.done ? '✓' : ''}</span>{c.label}</Link>)}</div>
        <div className="panel"><h3>Checkout funnel · {o.range} days</h3><div className="funnel">
          <div className="fn"><span>Carts priced</span><b>{o.funnel.quotes}</b></div><div className="fn"><span>Orders started</span><b>{o.funnel.orders}</b></div><div className="fn"><span>Paid</span><b>{o.funnel.paid}</b></div></div>
          <p className="note" style={{ marginTop: 8 }}>{conv}% of priced carts end in a paid order.</p></div>
      </div>
    </div>
  </>;
}
