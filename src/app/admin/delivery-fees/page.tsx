import { listZones } from '@/lib/store';
import { naira2 } from '@/lib/format';
import { NG_STATES, type Zone } from '@/lib/giftprice';
import UploadForm from '@/components/UploadForm';
import { deleteZone, saveZone } from '../extras-actions';

export const dynamic = 'force-dynamic';

function ZoneFields({ z }: { z?: Zone }) {
  return <>
    {z && <input type="hidden" name="id" value={z.id} />}
    <div className="inline">
      <label className="fld">Area name<input name="name" required maxLength={60} defaultValue={z?.name} placeholder="Abuja, or Other states, or Outside Nigeria" /></label>
      <label className="fld">Extra delivery charge (₦)<input name="extra" required inputMode="decimal" defaultValue={z ? z.extraKobo / 100 : ''} placeholder="3000" /></label>
      <label className="fld">Where<select name="where" defaultValue={z?.country === '*' ? '*' : 'NG'}><option value="NG">In Nigeria</option><option value="*">Outside Nigeria (all other countries)</option></select></label>
    </div>
    <fieldset className="statepick"><legend>States in this area (only for “In Nigeria”). Tick none to cover every Nigerian state you have not put in another area.</legend>
      {NG_STATES.map((st) => <label key={st}><input type="checkbox" name="states" value={st} defaultChecked={z?.states.includes(st)} /> {st}</label>)}
    </fieldset>
  </>;
}

export default async function DeliveryFees() {
  const zones = await listZones();
  return <>
    <h1>Delivery fees by location</h1>
    <p className="sub">Each gift has its own delivery fee (for example for Lagos). Here you add an <b>extra charge</b> for other places. The customer sees the new delivery fee as soon as they pick their state or country, before paying.</p>
    <div className="panel note" style={{ margin: '10px 0' }}>Example: “Abuja” with Abuja (FCT) ticked, +₦2,000 · “Other states” with no state ticked, +₦3,500 · “Outside Nigeria”, +₦25,000. Lagos is not listed, so it uses the gift's normal fee.</div>

    <details className="panel addgift" open={!zones.length}>
      <summary><b>＋ Add an area</b></summary>
      <UploadForm action={saveZone} className="gform" submitLabel="Save area" busyLabel="Saving..." resetOnSuccess><ZoneFields /></UploadForm>
    </details>

    {zones.map((z) => (
      <details className="panel gitem" key={z.id}>
        <summary><span className="pnoimg">🚚</span>
          <span className="gsum"><b>{z.name}</b><span className="note">+{naira2(z.extraKobo)} · {z.country === '*' ? 'every country outside Nigeria' : z.states.length ? z.states.join(', ') : 'every other Nigerian state'}</span></span>
        </summary>
        <UploadForm action={saveZone} className="gform" submitLabel="Save changes" busyLabel="Saving..."><ZoneFields z={z} /></UploadForm>
        <div className="gfoot"><span />
          <form action={deleteZone} className="delform"><input type="hidden" name="id" value={z.id} /><label><input type="checkbox" name="confirm" required /> Yes, delete</label><button className="chip danger">Delete</button></form>
        </div>
      </details>
    ))}
  </>;
}
