import { CATEGORIES } from '@/lib/categories';
import { loadSettings, query } from '@/lib/server';
import { sellPriceKobo, type Currency } from '@/lib/pricing';
import { naira } from '@/lib/format';
import { addProduct, editProduct, toggleProduct } from '../actions';

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const [prods, sup, countries, s] = await Promise.all([
    query(`select p.*, so.cost_minor, so.currency, so.stock, so.active, so.supplier_ref, s.name as sup,
             coalesce((select array_agg(d.country_code) from offer_destinations d where d.offer_id = so.id), '{}') as dest
           from products p left join supplier_offers so on so.product_id = p.id left join suppliers s on s.id = so.supplier_id
           where ($1 = '' or p.name ilike $2 or p.category ilike $2) order by p.created_at desc`, [q, `%${q}%`]),
    query('select id, name, currency from suppliers order by name'), query('select code, name, active from countries order by name'),
    loadSettings().catch(() => null),
  ]);
  return <>
    <h1>Products</h1>
    <p className="sub">A product appears in the shop only when it is approved, its supplier is approved, it ships to the customer's country, and a delivery price exists for their city.</p>
    <form className="toolbar"><input type="search" name="q" defaultValue={q} placeholder="Search gifts or categories" /><button className="btn sm">Search</button></form>
    {prods.map((p) => {
      const cur = String(p.currency ?? '').trim() as Currency;
      let price = '';
      if (s && p.cost_minor != null) { try { price = naira(sellPriceKobo({ category: p.category, supplierCostMinor: Number(p.cost_minor), supplierCurrency: cur, marginBpsOverride: p.margin_bps_override }, s)); } catch { price = 'Needs exchange rate'; } }
      return (
        <details className="panel" key={p.id} style={{ marginBottom: 10 }}>
          <summary style={{ cursor: 'pointer', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <span><b>{p.name}</b> <span className="note">· {p.category}{p.perishable ? ' · fresh' : ''} · {p.sup ?? 'No supplier'}</span></span>
            <span><span className="note">Cost {cur} {(Number(p.cost_minor ?? 0) / 100).toFixed(2)} → sells for </span><b>{price || '-'}</b> <span className={'pill ' + (p.approved ? 'ok' : 'warn')}>{p.approved ? 'Approved' : 'Pending'}</span></span>
          </summary>
          <form action={editProduct} style={{ marginTop: 12 }}><input type="hidden" name="id" value={p.id} />
            <div className="inline"><label className="fld">Name<input name="name" defaultValue={p.name} required /></label><label className="fld">Category<select name="category" defaultValue={p.category} required>{!CATEGORIES.some((c) => c.id === p.category) && <option value={p.category}>{p.category}</option>}{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
              <label className="fld">Supplier cost ({cur})<input name="cost" type="number" step="0.01" min="0" defaultValue={(Number(p.cost_minor ?? 0) / 100).toFixed(2)} required /></label>
              <label className="fld">Stock (blank = unlimited)<input name="stock" type="number" min="0" defaultValue={p.stock ?? ''} /></label>
              <label className="fld">Own margin %<input name="margin" type="number" step="0.01" min="0" defaultValue={p.margin_bps_override != null ? p.margin_bps_override / 100 : ''} /></label></div>
            <label className="fld">Description<input name="description" defaultValue={p.description ?? ''} /></label>
            <label className="fld">Supplier product code (JSON, for CJ or Lulu)<textarea name="ref" rows={2} defaultValue={p.supplier_ref ? JSON.stringify(p.supplier_ref) : ''} placeholder='{"vid":"CJ variant id"}' /></label>
            <label className="fld">Photo links (https, one per line)<textarea name="images" rows={2} defaultValue={(p.images ?? []).join('\n')} /></label>
            <p><b>Ships to</b></p><div className="chips">{countries.map((c) => <label key={c.code} className="chip"><input type="checkbox" name="countries" value={c.code} defaultChecked={(p.dest ?? []).includes(c.code)} /> {c.name}</label>)}</div>
            <p><label><input type="checkbox" name="perishable" defaultChecked={p.perishable} /> Fresh gift</label> <label><input type="checkbox" name="same" defaultChecked={p.same_day_capable} /> Same day possible</label> <label><input type="checkbox" name="active" defaultChecked={p.active ?? true} /> Supplier can fulfil it now</label></p>
            <button className="btn sm">Save changes</button></form>
          <form action={toggleProduct} style={{ marginTop: 8 }}><input type="hidden" name="id" value={p.id} /><button className="chip">{p.approved ? 'Unapprove (hide from shop)' : 'Approve (show in shop)'}</button></form>
        </details>);
    })}
    {!prods.length && <div className="empty">No products yet. Add your first gift below.</div>}
    {sup.length ? <form action={addProduct} className="box"><h3>Add a gift</h3>
      <div className="inline"><label className="fld">Name<input name="name" required /></label><label className="fld">Category<select name="category" required defaultValue="">{<option value="" disabled>Choose…</option>}{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="fld">Supplier<select name="supplier">{sup.map((x) => <option key={x.id} value={x.id}>{x.name} ({String(x.currency).trim()})</option>)}</select></label>
        <label className="fld">Supplier cost (in their currency)<input name="cost" type="number" step="0.01" min="0" required /></label>
        <label className="fld">Stock (blank = unlimited)<input name="stock" type="number" min="0" /></label>
        <label className="fld">Own margin % (blank = use category)<input name="margin" type="number" step="0.01" min="0" /></label></div>
      <label className="fld">Description<input name="description" /></label>
      <label className="fld">Supplier product code (JSON, only for CJ or Lulu suppliers)<textarea name="ref" rows={2} placeholder='{"vid":"CJ variant id"}' /></label>
      <p><b>Ships to</b></p><div className="chips">{countries.filter((c) => c.active).map((c) => <label key={c.code} className="chip"><input type="checkbox" name="countries" value={c.code} /> {c.name}</label>)}</div>
      <p><label><input type="checkbox" name="perishable" /> Fresh gift (flowers, cakes: no standard delivery)</label> <label><input type="checkbox" name="same" /> Can be delivered same day</label> <label><input type="checkbox" name="approved" /> Approve now</label></p>
      <button className="btn">Add gift</button></form> : <p className="no">Add a supplier first.</p>}
  </>;
}
