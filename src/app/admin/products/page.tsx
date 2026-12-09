import { query } from '@/lib/server';
import { addProduct, toggleProduct } from '../actions';

export default async function Products() {
  const [prods, sup, countries] = await Promise.all([
    query(`select p.id, p.name, p.category, p.approved, p.perishable, so.cost_minor, so.currency, s.name sup,
             coalesce((select string_agg(d.country_code, ', ') from offer_destinations d where d.offer_id = so.id), '') dest
           from products p left join supplier_offers so on so.product_id = p.id left join suppliers s on s.id = so.supplier_id order by p.created_at desc`),
    query('select id, name, currency from suppliers order by name'), query('select code, name from countries where active order by name'),
  ]);
  return <>
    <p className="sub">A product appears in the shop only when it is approved, its supplier is approved, it ships to the customer's country, and a delivery price exists for their city.</p>
    <table className="t"><thead><tr><th>Gift</th><th>Category</th><th>Supplier cost</th><th>Ships to</th><th>Status</th><th></th></tr></thead><tbody>
      {prods.map((p) => <tr key={p.id}><td>{p.name}{p.perishable && <span className="note"> · fresh</span>}</td><td>{p.category}</td><td>{p.sup ? `${String(p.currency).trim()} ${(Number(p.cost_minor) / 100).toFixed(2)} (${p.sup})` : 'No supplier'}</td><td>{p.dest || '-'}</td><td><span className={'pill ' + (p.approved ? 'ok' : 'warn')}>{p.approved ? 'Approved' : 'Pending'}</span></td>
        <td><form action={toggleProduct}><input type="hidden" name="id" value={p.id} /><button className="chip">{p.approved ? 'Unapprove' : 'Approve'}</button></form></td></tr>)}
      {!prods.length && <tr><td colSpan={6} className="note">No products yet.</td></tr>}</tbody></table>
    {sup.length ? <form action={addProduct} className="box"><h3>Add a gift</h3>
      <div className="inline"><label className="fld">Name<input name="name" required /></label><label className="fld">Category<input name="category" required placeholder="flowers, cakes, hampers..." /></label>
        <label className="fld">Supplier<select name="supplier">{sup.map((s) => <option key={s.id} value={s.id}>{s.name} ({String(s.currency).trim()})</option>)}</select></label>
        <label className="fld">Supplier cost (in their currency)<input name="cost" type="number" step="0.01" min="0" required /></label>
        <label className="fld">Stock (blank = unlimited)<input name="stock" type="number" min="0" /></label>
        <label className="fld">Own margin % (blank = use category)<input name="margin" type="number" step="0.01" min="0" /></label></div>
      <label className="fld">Description<input name="description" /></label>
      <p><b>Ships to</b></p><div className="chips">{countries.map((c) => <label key={c.code} className="chip"><input type="checkbox" name="countries" value={c.code} /> {c.name}</label>)}</div>
      <p><label><input type="checkbox" name="perishable" /> Fresh gift (flowers, cakes: no standard delivery)</label> <label><input type="checkbox" name="same" /> Can be delivered same day</label> <label><input type="checkbox" name="approved" /> Approve now</label></p>
      <button className="btn">Add gift</button></form> : <p className="no">Add a supplier first.</p>}
  </>;
}
