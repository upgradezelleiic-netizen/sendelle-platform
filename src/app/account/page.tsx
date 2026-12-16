import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { query } from '@/lib/server';
import { loadOrders } from '@/lib/orders';
import { COUNTRIES } from '@/lib/countries';
import { naira } from '@/lib/format';
import Tracker from '@/components/Tracker';
import { logout } from '@/app/auth-actions';
import { ordersForUser, SHORT_LABEL } from '@/lib/store';
import { naira2 } from '@/lib/format';
import { addDate, addRecipient, deleteDate, deleteRecipient, updateProfile } from './actions';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATUS: Record<string, string> = { pending_payment: 'Awaiting payment', paid: 'Paid', processing: 'Being prepared', dispatched: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };

function daysUntil(md: string) {
  const [m, d] = md.split('-').map(Number); const now = new Date(); now.setHours(0, 0, 0, 0);
  let t = new Date(now.getFullYear(), m - 1, d); if (t < now) t = new Date(now.getFullYear() + 1, m - 1, d);
  return Math.round((+t - +now) / 86400000);
}

export default async function Account({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const u = await requireUser();
  const { tab = 'overview' } = await searchParams;
  const [gifts, orders, dates, recips] = await Promise.all([
    ordersForUser(u.id, u.email),
    loadOrders('o.customer_id = $1', [u.id]),
    query('select * from saved_dates where user_id = $1', [u.id]),
    query('select * from saved_recipients where user_id = $1 order by name', [u.id]),
  ]);
  const placed = orders.filter((o) => o.status !== 'pending_payment' && o.status !== 'cancelled');
  const active = placed.filter((o) => o.status !== 'delivered' && o.status !== 'refunded');
  const spent = placed.reduce((n, o) => n + o.totalKobo, 0);
  const upcoming = dates.map((d) => ({ ...d, days: daysUntil(d.month_day) })).sort((a, b) => a.days - b.days);
  const giftList = gifts.map((o) => <Link key={o.id} href={`/track/${o.number}`} className="olist"><span><b>{o.number}</b><br /><span className="note">{o.productName} × {o.qty} · to {o.recipientName} · {naira2(o.totalKobo)}</span></span><span className={'stag ' + o.status}>{SHORT_LABEL[o.status]}</span></Link>);
  const tabs = [['overview', 'Overview'], ['orders', 'Orders & tracking'], ['dates', 'Important dates'], ['recipients', 'Saved recipients'], ['profile', 'Profile']];

  return (
    <main className="wrap page">
      <div className="row"><div><h1>Hello{u.fullName ? `, ${u.fullName.split(' ')[0]}` : ''}</h1><p className="sub">{u.email}</p></div>
        <form action={logout}><button className="btn sm">Sign out</button></form></div>
      {u.role === 'admin' && <p><Link className="btn sm" href="/admin">Open admin dashboard</Link></p>}
      <p><Link className="chip" href="/reseller">🤝 Reseller dashboard · sell our gifts and earn</Link></p>
      <nav className="tabs" aria-label="Account sections">{tabs.map(([k, l]) => <Link key={k} href={`/account?tab=${k}`} className={tab === k ? 'on' : ''}>{l}</Link>)}</nav>

      {tab === 'overview' && <>
        {gifts.length > 0 && <div className="box"><h3>Your gift orders</h3>{giftList.slice(0, 5)}{gifts.length > 5 && <Link href="/account?tab=orders">See all</Link>}</div>}
        <div className="stats">
          <div className="stat"><span className="note">Gift orders</span><b>{gifts.length + placed.length}</b></div>
          <div className="stat"><span className="note">On the way</span><b>{active.length}</b></div>
          <div className="stat"><span className="note">Total spent</span><b>{naira(spent)}</b></div>
          <div className="stat"><span className="note">Dates saved</span><b>{dates.length}</b></div>
        </div>
        <div className="two">
          <div className="box"><h3>Next occasions</h3>
            {upcoming.length ? upcoming.slice(0, 4).map((d) => <div className="row" key={d.id}><span>{d.name} · {d.occasion}</span><span className="pill warn">{d.days === 0 ? 'Today' : `in ${d.days} days`}</span></div>) : <p className="note">Save birthdays and anniversaries and we will show them here.</p>}
            <Link href="/account?tab=dates">Manage dates</Link></div>
          <div className="box"><h3>Latest order</h3>
            {placed[0] ? <><div className="row"><b>{placed[0].number}</b><span className="pill">{STATUS[placed[0].status]}</span></div><Tracker o={placed[0]} /></> : <p className="note">{gifts.length ? <Link href="/account?tab=orders">See your gift orders</Link> : <>No orders yet. <Link href="/shop">Find a gift</Link></>}</p>}</div>
        </div>
      </>}

      {tab === 'orders' && gifts.length > 0 && <div className="box"><h3>Your gift orders</h3>{giftList}</div>}
      {tab === 'orders' && (orders.length ? orders.map((o) => (
        <div className="box" key={o.id}>
          <div className="row"><b><Link href={`/orders/${o.number}`}>{o.number}</Link></b><span className="pill">{STATUS[o.status]}</span></div>
          <p className="note">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')} · to {o.recipient.name}, {o.city} · {naira(o.totalKobo)} · {new Date(o.createdAt).toLocaleDateString('en-GB')}</p>
          <Tracker o={o} />
        </div>)) : !gifts.length && <div className="empty">No orders yet. <Link href="/shop">Browse gifts</Link></div>)}

      {tab === 'dates' && <div className="two">
        <div className="box"><h3>Your dates</h3>
          {upcoming.length ? upcoming.map((d) => <form action={deleteDate} className="row" key={d.id}><input type="hidden" name="id" value={d.id} /><span>{d.name} · {d.occasion} · {MONTHS[Number(d.month_day.slice(0, 2)) - 1]} {Number(d.month_day.slice(3))}</span><span><span className="pill warn">{d.days === 0 ? 'Today' : `${d.days}d`}</span> <button className="chip">Remove</button></span></form>) : <p className="note">Nothing saved yet.</p>}</div>
        <form action={addDate} className="box"><h3>Add a date</h3>
          <label className="fld">Who is it for?<input name="name" required /></label>
          <label className="fld">Occasion<select name="occasion"><option>Birthday</option><option>Anniversary</option><option>Graduation</option><option>Other</option></select></label>
          <label className="fld">Month and day<input name="month_day" required pattern="\d{2}-\d{2}" placeholder="MM-DD, e.g. 03-14" /></label>
          <button className="btn">Save date</button></form></div>}

      {tab === 'recipients' && <div className="two">
        <div className="box"><h3>Saved recipients</h3>
          {recips.length ? recips.map((r) => <form action={deleteRecipient} className="row" key={r.id}><input type="hidden" name="id" value={r.id} /><span><b>{r.name}</b><br /><span className="note">{r.address}{r.city ? `, ${r.city}` : ''}{r.country_code ? `, ${COUNTRIES[r.country_code]?.name ?? r.country_code}` : ''}</span></span><button className="chip">Remove</button></form>) : <p className="note">Nobody saved yet.</p>}</div>
        <form action={addRecipient} className="box"><h3>Add a recipient</h3>
          <label className="fld">Full name<input name="name" required /></label>
          <label className="fld">Phone<input name="phone" /></label>
          <label className="fld">Address<input name="address" required /></label>
          <label className="fld">Country<select name="country">{Object.entries(COUNTRIES).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></label>
          <label className="fld">City<input name="city" /></label>
          <button className="btn">Save recipient</button></form></div>}

      {tab === 'profile' && <form action={updateProfile} className="box" style={{ maxWidth: 480 }}><h3>Your details</h3>
        <label className="fld">Full name<input name="name" defaultValue={u.fullName ?? ''} /></label>
        <label className="fld">Email<input value={u.email} readOnly /></label>
        <label className="fld">Phone<input name="phone" defaultValue={(await query('select phone from profiles where id = $1', [u.id]))[0]?.phone ?? ''} /></label>
        <button className="btn">Save</button></form>}
    </main>
  );
}
