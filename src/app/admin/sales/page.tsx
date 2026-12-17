import { ensureStore, hasDb } from '@/lib/store';
import { query } from '@/lib/server';
import { naira, naira2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PAID = `o.status in ('confirmed','shipped','delivered')`;
const TZ = `'Africa/Lagos'`;

export default async function Sales() {
  if (!hasDb()) return <h1>Sales</h1>;
  await ensureStore();
  const [[t], days, months, best, resellers, coupons, extras] = await Promise.all([
    query(`select
      coalesce(sum(total_kobo) filter (where (created_at at time zone ${TZ})::date = (now() at time zone ${TZ})::date), 0) as today_k,
      count(*) filter (where (created_at at time zone ${TZ})::date = (now() at time zone ${TZ})::date) as today_n,
      coalesce(sum(total_kobo) filter (where created_at > now() - interval '7 days'), 0) as week_k, count(*) filter (where created_at > now() - interval '7 days') as week_n,
      coalesce(sum(total_kobo) filter (where date_trunc('month', created_at at time zone ${TZ}) = date_trunc('month', now() at time zone ${TZ})), 0) as month_k,
      count(*) filter (where date_trunc('month', created_at at time zone ${TZ}) = date_trunc('month', now() at time zone ${TZ})) as month_n,
      coalesce(sum(total_kobo), 0) as all_k, count(*) as all_n
      from store_orders o where ${PAID}`),
    query(`select d::date as day, count(o.id) as n, coalesce(sum(o.total_kobo), 0) as k
      from generate_series((now() at time zone ${TZ})::date - 29, (now() at time zone ${TZ})::date, interval '1 day') d
      left join store_orders o on (o.created_at at time zone ${TZ})::date = d::date and ${PAID}
      group by d order by d`),
    query(`select to_char(date_trunc('month', created_at at time zone ${TZ}), 'Mon YYYY') as m, date_trunc('month', created_at at time zone ${TZ}) as ms, count(*) as n, sum(total_kobo) as k
      from store_orders o where ${PAID} and created_at > now() - interval '12 months' group by 1, 2 order by 2 desc`),
    query(`select product_name as name, sum(qty) as q, count(*) as n, sum(total_kobo) as k from store_orders o where ${PAID} group by 1 order by k desc limit 10`),
    query(`select coalesce(r.business_name, 'Reseller') as name, count(*) as n, sum(o.total_kobo) as k, sum(coalesce(o.retail_unit_kobo, o.unit_kobo) * o.qty - o.unit_kobo * o.qty) as earn
      from store_orders o left join store_resellers r on r.user_id = o.reseller_id where o.reseller_id is not null and ${PAID} group by 1 order by k desc limit 10`),
    query(`select coupon_code as code, count(*) as n, sum(discount_kobo) as d, sum(total_kobo) as k from store_orders o where ${PAID} and coupon_code is not null group by 1 order by n desc limit 10`),
    query(`select a->>'name' as name, count(*) as n, sum((a->>'priceKobo')::bigint) as k from store_orders o, jsonb_array_elements(o.addons) a where ${PAID} group by 1 order by k desc limit 10`),
  ]);
  const max = Math.max(1, ...days.map((d) => Number(d.k)));
  const card = (label: string, k: unknown, n: unknown) => <div className="kpi"><span>{label}</span><b>{naira(Number(k))}</b><small>{Number(n)} order{Number(n) === 1 ? '' : 's'}</small></div>;
  return <>
    <h1>Sales</h1>
    <p className="sub">Money from orders you have confirmed (confirmed, shipped and delivered). Orders still waiting for a payment check are not counted.</p>
    <div className="kpis">{card('Today', t.today_k, t.today_n)}{card('Last 7 days', t.week_k, t.week_n)}{card('This month', t.month_k, t.month_n)}{card('All time', t.all_k, t.all_n)}</div>

    <section className="panel" style={{ marginTop: 16 }}>
      <h3>Last 30 days</h3>
      <div className="sbars" role="img" aria-label="Sales per day for the last 30 days">
        {days.map((d) => { const k = Number(d.k), day = new Date(d.day); return (
          <div key={String(d.day)} className="sbar" title={`${day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}: ${naira(k)} · ${d.n} orders`}>
            <i style={{ height: `${Math.max(k ? 4 : 0, (k / max) * 100)}%` }} /><span>{day.getUTCDate()}</span>
          </div>); })}
      </div>
    </section>

    <div className="sgrid">
      <section className="panel"><h3>By month</h3>
        <table className="tbl"><thead><tr><th>Month</th><th>Orders</th><th>Sales</th></tr></thead><tbody>
          {months.map((m) => <tr key={m.m}><td>{m.m}</td><td>{Number(m.n)}</td><td><b>{naira2(Number(m.k))}</b></td></tr>)}
          {!months.length && <tr><td colSpan={3} className="note">No confirmed orders yet.</td></tr>}</tbody></table></section>
      <section className="panel"><h3>Best-selling gifts</h3>
        <table className="tbl"><thead><tr><th>Gift</th><th>Sold</th><th>Sales</th></tr></thead><tbody>
          {best.map((b) => <tr key={b.name}><td>{b.name}</td><td>{Number(b.q)}</td><td><b>{naira2(Number(b.k))}</b></td></tr>)}
          {!best.length && <tr><td colSpan={3} className="note">No sales yet.</td></tr>}</tbody></table></section>
      <section className="panel"><h3>Top resellers</h3>
        <table className="tbl"><thead><tr><th>Reseller</th><th>Orders</th><th>Paid you</th></tr></thead><tbody>
          {resellers.map((r) => <tr key={r.name}><td>{r.name}</td><td>{Number(r.n)}</td><td><b>{naira2(Number(r.k))}</b></td></tr>)}
          {!resellers.length && <tr><td colSpan={3} className="note">No reseller sales yet.</td></tr>}</tbody></table></section>
      <section className="panel"><h3>Extras sold</h3>
        <table className="tbl"><thead><tr><th>Extra</th><th>Times</th><th>Sales</th></tr></thead><tbody>
          {extras.map((x) => <tr key={x.name}><td>{x.name}</td><td>{Number(x.n)}</td><td><b>{naira2(Number(x.k))}</b></td></tr>)}
          {!extras.length && <tr><td colSpan={3} className="note">No extras sold yet.</td></tr>}</tbody></table></section>
      <section className="panel"><h3>Coupons used</h3>
        <table className="tbl"><thead><tr><th>Code</th><th>Orders</th><th>Discount given</th></tr></thead><tbody>
          {coupons.map((c) => <tr key={c.code}><td>{c.code}</td><td>{Number(c.n)}</td><td>{naira2(Number(c.d))}</td></tr>)}
          {!coupons.length && <tr><td colSpan={3} className="note">No coupons used yet.</td></tr>}</tbody></table></section>
    </div>
  </>;
}
