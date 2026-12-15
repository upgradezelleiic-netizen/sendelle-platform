import { query } from '@/lib/server';
import { addSupplier, editSupplier, setSupplierStatus } from '../actions';
import CurrencySelect from '@/components/CurrencySelect';

export default async function Suppliers() {
  const [sup, countries] = await Promise.all([query('select * from suppliers order by created_at desc'), query('select code, name from countries order by name')]);
  return <>
    <p className="sub">A supplier's gifts are only sold after the supplier is approved. Settlement uses the supplier's own currency and payout method.</p>
    <table className="t"><thead><tr><th>Name</th><th>Currency</th><th>Payout</th><th>Orders via</th><th>Status</th><th></th></tr></thead><tbody>
      {sup.map((s) => <tr key={s.id}><td>{s.name}</td><td>{String(s.currency).trim()}</td><td>{s.payout_method}</td><td>{s.integration}</td><td><span className={'pill ' + (s.status === 'approved' ? 'ok' : 'warn')}>{s.status}</span></td>
        <td><form action={setSupplierStatus} className="inline"><input type="hidden" name="id" value={s.id} /><select name="status" defaultValue={s.status}><option>pending</option><option>approved</option><option>suspended</option></select><button className="chip">Update</button></form>
          <details><summary className="note">Edit details</summary><form action={editSupplier} className="inline" style={{ marginTop: 6 }}><input type="hidden" name="id" value={s.id} />
            <label className="fld">Name<input name="name" defaultValue={s.name} required /></label><label className="fld">Currency<CurrencySelect defaultValue={String(s.currency).trim()} /></label>
            <label className="fld">Payout<select name="payout" defaultValue={s.payout_method}><option value="paystack_transfer">Paystack transfer</option><option value="wise">Wise</option><option value="bank_manual">Manual bank</option></select></label>
            <label className="fld">Orders via<select name="integration" defaultValue={s.integration}><option value="portal">Portal (they see it in the dashboard)</option><option value="cj">CJ Dropshipping</option><option value="lulu">Lulu (books)</option><option value="prodigi">Prodigi (prints, mugs)</option><option value="gelato">Gelato (prints, mugs)</option><option value="printful">Printful (shirts, mugs)</option><option value="bigbuy">BigBuy (Europe)</option><option value="api">Other API</option></select></label><label className="fld">API settings (JSON, no keys)<textarea name="config" rows={3} defaultValue={s.integration_config ? JSON.stringify(s.integration_config) : ''} placeholder='{"fromCountryCode":"US","logisticName":"CJPacket Ordinary"}' /></label><button className="chip">Save</button></form></details></td></tr>)}
      {!sup.length && <tr><td colSpan={6} className="note">No suppliers yet.</td></tr>}</tbody></table>
    <form action={addSupplier} className="box"><h3>Add a supplier</h3>
      <div className="inline"><label className="fld">Name<input name="name" required /></label>
        <label className="fld">Country<select name="country">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
        <label className="fld">Their currency<CurrencySelect /></label>
        <label className="fld">We pay them by<select name="payout"><option value="paystack_transfer">Paystack transfer (NGN)</option><option value="wise">Wise (foreign currency)</option><option value="bank_manual">Manual bank payment</option></select></label>
        <label className="fld">Orders reach them via<select name="integration"><option value="portal">Order portal / dashboard</option><option value="cj">CJ Dropshipping (API)</option><option value="lulu">Lulu books (API)</option><option value="prodigi">Prodigi (API)</option><option value="gelato">Gelato (API)</option><option value="printful">Printful (API)</option><option value="bigbuy">BigBuy Europe (API)</option><option value="api">Other API</option></select></label></div>
      <label className="fld">API settings (JSON, optional, never put keys here)<textarea name="config" rows={2} placeholder='{"fromCountryCode":"US","logisticName":"CJPacket Ordinary"}' /></label>
      <button className="btn" style={{ marginTop: 10 }}>Add supplier (starts as pending)</button></form>
  </>;
}

export const dynamic = 'force-dynamic';
