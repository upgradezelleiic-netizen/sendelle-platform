import { loadRates, loadSettings } from '@/lib/server';
import { quoteOrder, PricingError, type Currency, type Method } from '@/lib/pricing';
import { naira } from '@/lib/format';
import { COUNTRIES } from '@/lib/countries';
import CurrencySelect from './CurrencySelect';

/** Try a price without saving anything: uses your live rates, margins and delivery prices. */
export default async function PriceCalculator({ sp }: { sp: Record<string, string> }) {
  let result: React.ReactNode = null;
  if (sp.calc) {
    try {
      const [s, rs] = await Promise.all([loadSettings(), loadRates(sp.country, sp.city, [])]);
      const q = quoteOrder({
        lines: [{ productId: 'calc', category: (sp.category || 'other').toLowerCase(), qty: Math.max(1, Number(sp.qty) || 1), supplierCostMinor: Math.round(Number(sp.cost) * 100), supplierCurrency: sp.currency as Currency, marginBpsOverride: sp.margin ? Math.round(Number(sp.margin) * 100) : null, perishable: sp.fresh === 'on', sameDayCapable: true }],
        rates: rs, method: sp.method as Method, payer: sp.payer === 'international' ? 'international' : 'local', settings: s,
      });
      const m = q.totalKobo ? Math.round((q.profitKobo / q.totalKobo) * 100) : 0;
      result = <div className="panel" style={{ marginTop: 12 }}><h3>Result</h3><dl className="kv">
        <dt>Gift price (each)</dt><dd>{naira(q.lines[0].unitSellKobo)} <span className="note">(our cost {naira(q.lines[0].unitCostKobo)})</span></dd>
        <dt>Items</dt><dd>{naira(q.itemsKobo)}</dd><dt>Delivery</dt><dd>{naira(q.deliveryKobo)} <span className="note">(our cost {naira(q.deliveryCostKobo)})</span></dd>
        <dt>Payment fee</dt><dd>{naira(q.paymentFeeKobo)}</dd><dt><b>Customer pays</b></dt><dd><b>{naira(q.totalKobo)}</b></dd>
        <dt>Your profit</dt><dd><b>{naira(q.profitKobo)}</b> <span className="note">({m}% of the total)</span></dd><dt>Arrives in</dt><dd>{q.eta.minDays} to {q.eta.maxDays} days</dd></dl></div>;
    } catch (e: any) {
      result = <p className="no" role="alert" style={{ marginTop: 12 }}>{e instanceof PricingError ? e.message : 'Could not price that. Check that an exchange rate and a delivery price exist for it.'}</p>;
    }
  }
  return (
    <form className="box" method="get"><h3>Price calculator</h3><p className="note">Try a gift and destination to see exactly what a customer would pay and what you would earn. Nothing is saved.</p>
      <input type="hidden" name="calc" value="1" />
      <div className="inline">
        <label className="fld">Supplier cost<input name="cost" type="number" step="0.01" min="0" required defaultValue={sp.cost} /></label>
        <label className="fld">Currency<CurrencySelect defaultValue={sp.currency} /></label>
        <label className="fld">Category<input name="category" defaultValue={sp.category} placeholder="flowers" /></label>
        <label className="fld">Own margin % (optional)<input name="margin" type="number" step="0.01" min="0" defaultValue={sp.margin} /></label>
        <label className="fld">Quantity<input name="qty" type="number" min="1" defaultValue={sp.qty || 1} /></label>
      </div>
      <div className="inline" style={{ marginTop: 8 }}>
        <label className="fld">Country<select name="country" defaultValue={sp.country}>{Object.entries(COUNTRIES).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></label>
        <label className="fld">City<input name="city" required defaultValue={sp.city} placeholder="London" /></label>
        <label className="fld">Delivery<select name="method" defaultValue={sp.method}><option value="std">Standard</option><option value="exp">Express</option><option value="same">Same day</option></select></label>
        <label className="fld">Customer pays with<select name="payer" defaultValue={sp.payer}><option value="local">Nigerian card or transfer</option><option value="international">International card</option></select></label>
        <label className="fld"><span><input type="checkbox" name="fresh" defaultChecked={sp.fresh === 'on'} /> Fresh gift</span></label>
        <button className="btn sm">Calculate</button>
      </div>{result}</form>
  );
}
