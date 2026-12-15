import { query } from '@/lib/server';
import { addCity, bulkRate, saveRate, setCountry, toggleRate } from '../actions';
import CurrencySelect from '@/components/CurrencySelect';

export default async function Delivery() {
  const [countries, cities, rates, sup] = await Promise.all([
    query('select * from countries order by name'), query('select country_code, name from cities where active order by country_code, name'),
    query('select r.*, s.name sup from delivery_rates r left join suppliers s on s.id = r.supplier_id order by r.country_code, r.city, r.method'), query('select id, name from suppliers order by name'),
  ]);
  return <>
    <p className="sub">Customers only see a delivery option for a city when a price exists here. No price means no delivery option, so nothing wrong is ever shown.</p>
    <div className="box"><h3>Countries</h3>{countries.map((c) => <form action={setCountry} className="row" key={c.code}><input type="hidden" name="code" value={c.code} /><input type="hidden" name="active" value={c.active ? '0' : '1'} /><span>{c.name}</span><button className="chip">{c.active ? 'Active: turn off' : 'Off: turn on'}</button></form>)}</div>
    <div className="two">
      <form action={addCity} className="box"><h3>Add a city</h3><div className="inline"><label className="fld">Country<select name="country">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label><label className="fld">City<input name="name" required /></label><button className="btn sm">Add</button></div></form>
      <form action={saveRate} className="box"><h3>Set a delivery price</h3>
        <div className="inline"><label className="fld">City<select name="city">{cities.map((c) => <option key={c.country_code + c.name} value={`${c.country_code}|${c.name}`}>{c.name} ({c.country_code})</option>)}</select></label>
          <label className="fld">Method<select name="method"><option value="std">Standard</option><option value="exp">Express</option><option value="same">Same day</option></select></label>
          <label className="fld">Our cost<input name="cost" type="number" step="0.01" min="0" required /></label><label className="fld">Currency<CurrencySelect /></label>
          <label className="fld">Min days<input name="min" type="number" min="0" required defaultValue={2} /></label><label className="fld">Max days<input name="max" type="number" min="0" required defaultValue={4} /></label>
          <label className="fld">Supplier (blank = all)<select name="supplier"><option value="">All suppliers</option>{sup.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div>
        <button className="btn" style={{ marginTop: 8 }}>Save price</button></form></div>
    <form action={bulkRate} className="box"><h3>Quick start: same price for every city in a country</h3><p className="note">Fills in one delivery price for all active cities of a country. You can then change any single city above.</p>
      <div className="inline"><label className="fld">Country<select name="country">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
        <label className="fld">Method<select name="method"><option value="std">Standard</option><option value="exp">Express</option><option value="same">Same day</option></select></label>
        <label className="fld">Our cost<input name="cost" type="number" step="0.01" min="0" required /></label><label className="fld">Currency<CurrencySelect /></label>
        <label className="fld">Min days<input name="min" type="number" min="0" required defaultValue={2} /></label><label className="fld">Max days<input name="max" type="number" min="0" required defaultValue={4} /></label><button className="btn sm">Apply to all cities</button></div></form>
    <table className="t"><thead><tr><th>City</th><th>Method</th><th>Our cost</th><th>Days</th><th>Applies to</th><th></th></tr></thead><tbody>
      {rates.map((r) => <tr key={r.id}><td>{r.city}, {r.country_code}</td><td>{r.method}</td><td>{String(r.currency).trim()} {(Number(r.cost_minor) / 100).toFixed(2)}</td><td>{r.min_days} to {r.max_days}</td><td>{r.sup ?? 'All suppliers'}</td>
        <td><form action={toggleRate}><input type="hidden" name="id" value={r.id} /><button className="chip">{r.active ? 'Turn off' : 'Turn on'}</button></form></td></tr>)}
      {!rates.length && <tr><td colSpan={6} className="note">No delivery prices yet.</td></tr>}</tbody></table>
  </>;
}

export const dynamic = 'force-dynamic';
