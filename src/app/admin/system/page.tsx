import { query } from '@/lib/server';

export default async function System() {
  const site = process.env.SITE_URL ?? '';
  const env: [string, boolean, string][] = [
    ['DATABASE_URL', !!process.env.DATABASE_URL, 'Database connection'], ['SITE_URL', !!site, 'Your public address, used for payment return links'],
    ['PAYSTACK_SECRET_KEY', !!process.env.PAYSTACK_SECRET_KEY, 'Needed to take payments'], ['CRON_SECRET', !!process.env.CRON_SECRET, 'Protects the supplier retry job'],
    ['RESEND_API_KEY', !!process.env.RESEND_API_KEY, 'Needed to send order emails (not built yet)'],
  ];
  const [c] = await query(`select (select count(*) from profiles)::int users, (select count(*) from orders)::int orders, (select count(*) from products)::int products, (select count(*) from suppliers)::int suppliers, (select count(*) from webhook_events)::int webhooks`);
  const audit = await query('select a.*, p.email from pricing_audit a left join profiles p on p.id = a.actor order by a.at desc limit 30');
  return <>
    <h1>System</h1><p className="sub">Is everything connected? Values are never shown here, only whether they are set.</p>
    <div className="grid2">
      <div className="panel"><h3>Connections</h3>{env.map(([k, ok, d]) => <div className="row" key={k}><span><span className={ok ? 'okdot' : 'nodot'} />{k}<br /><span className="note">{d}</span></span><b>{ok ? 'Set' : 'Missing'}</b></div>)}</div>
      <div className="panel"><h3>Set up payments</h3><ol style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 8 }}>
        <li>In Paystack, open Settings, then API Keys and Webhooks.</li><li>Set the webhook URL to <b>{site || 'https://your-site'}/api/paystack/webhook</b></li>
        <li>Add your secret key to Vercel as <b>PAYSTACK_SECRET_KEY</b> and redeploy.</li><li>Add <b>CRON_SECRET</b> (any long random text) so failed supplier orders retry safely.</li></ol></div>
    </div>
    <div className="grid2">
      <div className="panel"><h3>Database</h3><dl className="kv"><dt>Accounts</dt><dd>{c.users}</dd><dt>Orders</dt><dd>{c.orders}</dd><dt>Products</dt><dd>{c.products}</dd><dt>Suppliers</dt><dd>{c.suppliers}</dd><dt>Payment events</dt><dd>{c.webhooks}</dd></dl></div>
      <div className="panel"><h3>Activity log</h3>{audit.length ? audit.map((a) => <div className="row" key={a.id}><span><b>{a.table_name}</b> {JSON.stringify(a.change)}<br /><span className="note">{a.email ?? 'system'}</span></span><span className="note">{new Date(a.at).toLocaleString('en-GB')}</span></div>) : <p className="note">No activity yet.</p>}</div>
    </div>
  </>;
}

export const dynamic = 'force-dynamic';
