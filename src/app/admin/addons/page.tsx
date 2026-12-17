import { listAddons } from '@/lib/store';
import { naira2 } from '@/lib/format';
import UploadForm from '@/components/UploadForm';
import { deleteAddon, saveAddon } from '../extras-actions';

export const dynamic = 'force-dynamic';

export default async function Addons() {
  const addons = await listAddons(true);
  return <>
    <h1>Add-ons</h1>
    <p className="sub">Extras customers can add to any gift when they order: balloons, a teddy, chocolates, a card, wine. Each one is added to their total, and you see what they picked on the order.</p>

    <details className="panel addgift" open={!addons.length}>
      <summary><b>＋ Add an extra</b></summary>
      <UploadForm action={saveAddon} className="gform" submitLabel="Add extra" busyLabel="Saving..." resetOnSuccess>
        <div className="inline">
          <label className="fld">Name<input name="name" required maxLength={80} placeholder="Bunch of balloons" /></label>
          <label className="fld">Price (₦)<input name="price" required inputMode="decimal" placeholder="5000" /></label>
        </div>
        <label className="fld">Photo (optional)<input type="file" name="photo" accept="image/*" data-resize="800" /></label>
        <div className="checks"><label><input type="checkbox" name="active" defaultChecked /> Show to customers</label></div>
      </UploadForm>
    </details>

    {addons.map((a) => (
      <details className="panel gitem" key={a.id}>
        <summary>
          {a.image ? <img src={`/api/img/${a.image}`} alt="" /> : <span className="pnoimg">✨</span>}
          <span className="gsum"><b>{a.name}</b><span className="note">+{naira2(a.priceKobo)}</span></span>
          <span className={'pill ' + (a.active ? 'ok' : 'warn')}>{a.active ? 'Showing' : 'Hidden'}</span>
        </summary>
        <UploadForm action={saveAddon} className="gform" submitLabel="Save changes" busyLabel="Saving...">
          <input type="hidden" name="id" value={a.id} />
          <div className="inline">
            <label className="fld">Name<input name="name" required maxLength={80} defaultValue={a.name} /></label>
            <label className="fld">Price (₦)<input name="price" required inputMode="decimal" defaultValue={a.priceKobo / 100} /></label>
          </div>
          <label className="fld">{a.image ? 'Change photo' : 'Photo (optional)'}<input type="file" name="photo" accept="image/*" data-resize="800" /></label>
          <div className="checks"><label><input type="checkbox" name="active" defaultChecked={a.active} /> Show to customers</label></div>
        </UploadForm>
        <div className="gfoot"><span />
          <form action={deleteAddon} className="delform"><input type="hidden" name="id" value={a.id} /><label><input type="checkbox" name="confirm" required /> Yes, delete</label><button className="chip danger">Delete</button></form>
        </div>
      </details>
    ))}
  </>;
}
