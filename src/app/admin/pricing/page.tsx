import { query } from '@/lib/server';
import { saveCategoryMargin, saveFx, saveSettings } from '../actions';
import CurrencySelect from '@/components/CurrencySelect';
import PriceCalculator from '@/components/PriceCalculator';

export default async function Pricing({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const [[s], fx, cm, audit] = await Promise.all([
    query('select * from pricing_settings where id = 1'), query("select * from fx_rates where currency <> 'NGN' order by currency"),
    query('select * from category_margins order by category'), query('select * from pricing_audit order by at desc limit 10'),
  ]);
  return <>
    <p className="sub">Every price on the site is computed from these numbers. Changes apply to new quotes immediately and are logged below.</p>
    <div className="two">
      <div className="box"><h3>Exchange rates (naira per 1 unit)</h3>
        {fx.length ? <table className="t"><thead><tr><th>Currency</th><th>₦ per unit</th><th>Updated</th></tr></thead><tbody>{fx.map((r) => <tr key={r.currency}><td>{String(r.currency).trim()}</td><td>{Number(r.ngn_per_unit).toLocaleString()}</td><td>{new Date(r.updated_at).toLocaleString('en-GB')}</td></tr>)}</tbody></table> : <p className="no">No rates yet. Gifts priced in a foreign currency cannot be sold until you add its rate.</p>}
        <form action={saveFx} className="inline" style={{ marginTop: 10 }}><label className="fld">Currency<CurrencySelect skipNgn /></label><label className="fld">₦ per 1 unit<input name="rate" type="number" step="0.0001" min="0" required /></label><button className="btn sm">Save rate</button></form></div>
      <form action={saveSettings} className="box"><h3>Margins and rounding</h3>
        <label className="fld">FX safety buffer (%)<input name="buffer" type="number" step="0.01" min="0" defaultValue={s.fx_buffer_bps / 100} /></label>
        <label className="fld">Default profit margin on gifts (%)<input name="margin" type="number" step="0.01" min="0" defaultValue={s.default_margin_bps / 100} /></label>
        <label className="fld">Margin on delivery (%)<input name="dmargin" type="number" step="0.01" min="0" defaultValue={s.delivery_margin_bps / 100} /></label>
        <label className="fld">Round prices up to nearest (₦)<input name="round" type="number" step="1" min="1" defaultValue={s.round_to_kobo / 100} /></label>
        <button className="btn">Save</button></form>
    </div>
    <div className="box"><h3>Margin by category</h3>
      {cm.map((c) => <div className="row" key={c.category}><span>{c.category}</span><span>{c.margin_bps / 100}%</span></div>)}
      <form action={saveCategoryMargin} className="inline"><label className="fld">Category<input name="category" required placeholder="flowers" /></label><label className="fld">Margin (%)<input name="margin" type="number" step="0.01" min="0" required /></label><button className="btn sm">Save</button></form></div>
    <PriceCalculator sp={sp} />
    <div className="box"><h3>Recent changes</h3>{audit.length ? audit.map((a) => <div className="row" key={a.id}><span>{a.table_name}: {JSON.stringify(a.change)}</span><span className="note">{new Date(a.at).toLocaleString('en-GB')}</span></div>) : <p className="note">No changes yet.</p>}</div>
  </>;
}
