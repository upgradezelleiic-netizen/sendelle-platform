import Link from 'next/link';
import { designName, listProducts, type StoreProduct } from '@/lib/store';
import { CATEGORIES, catLabel } from '@/lib/categories';
import { naira2 } from '@/lib/format';
import UploadForm from '@/components/UploadForm';
import { deleteStoreImage, deleteStoreProduct, makeCoverImage, saveStoreProduct } from '../store-actions';

export const dynamic = 'force-dynamic';

function Fields({ p }: { p?: StoreProduct }) {
  const known = !p || CATEGORIES.some((c) => c.id === p.category);
  return <>
    {p && <input type="hidden" name="id" value={p.id} />}
    <div className="inline">
      <label className="fld">Gift name<input name="name" required defaultValue={p?.name} placeholder="Artificial Flower With Light" /></label>
      <label className="fld">Category<select name="category" defaultValue={p?.category ?? 'flowers'}>
        {!known && <option value={p!.category}>{catLabel(p!.category)}</option>}
        {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select></label>
    </div>
    <div className="inline">
      <label className="fld">Price (₦)<input name="price" required inputMode="decimal" defaultValue={p ? p.priceKobo / 100 : ''} placeholder="35000" /></label>
      <label className="fld">Delivery fee (₦)<input name="delivery" required inputMode="decimal" defaultValue={p ? p.deliveryKobo / 100 : ''} placeholder="1000" /></label>
      <label className="fld">Delivery time<input name="delivery_text" defaultValue={p?.deliveryText ?? '2-10 days'} placeholder="2-10 days" /></label>
    </div>
    <label className="fld">Old price (₦, optional) <span className="note">Fill this to put the gift on sale: customers see it crossed out next to the price.</span><input name="compare" inputMode="decimal" defaultValue={p?.compareKobo ? p.compareKobo / 100 : ''} placeholder="e.g. 45000" /></label>
    <label className="fld">Description<textarea name="description" rows={4} defaultValue={p?.description} placeholder="What is in the gift, size, colours, what the recipient gets..." /></label>
    <label className="fld">Sizes or options with extra price (optional, one per line)
      <textarea name="sizes" rows={3} defaultValue={p?.sizes.map((x) => `${x.name} = ${x.extraKobo / 100}`).join('\n')} placeholder={'2PCS = 0\n4PCS = 20000\n6PCS = 35000'} />
      <span className="note">Write the name, then = and how much to add to the price. Customers must pick one, and the price updates.</span></label>
    {p && p.images.length > 1 && <fieldset className="dnames"><legend>Design names (customers see these when they choose)</legend>
      {p.images.map((id, i) => <label key={id}><img src={`/api/img/${id}`} alt="" /><input name={`label_${id}`} defaultValue={p.labels[i]} maxLength={40} placeholder={`Design ${i + 1}, e.g. White`} /></label>)}
    </fieldset>}
    <label className="fld">{p ? 'Add more photos' : 'Photos (the first one is the cover)'}<input type="file" name="photos" accept="image/*" multiple data-resize="1400" required={!p} /></label>
    <div className="checks">
      <label><input type="checkbox" name="same_day" defaultChecked={p?.sameDay} /> Same day delivery</label>
      <label title="Each photo becomes a design the customer can pick, e.g. different colours"><input type="checkbox" name="pick_design" defaultChecked={p?.pickDesign} /> Customers choose a design from the photos</label>
      <label><input type="checkbox" name="active" defaultChecked={p ? p.active : true} /> Show in shop</label>
      <label className="fld inlinefld">Featured order<input name="featured" type="number" min="0" max="999" defaultValue={p?.featured ?? 0} title="Higher numbers show first" /></label>
    </div>
  </>;
}

export default async function Gifts({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const gifts = await listProducts({ all: true, q, sort: 'featured' });
  return <>
    <h1>Gift products</h1>
    <p className="sub">These are the gifts on your home page. Add photos, a description, the price and the delivery fee. Customers order with the Get Order button.</p>

    <details className="panel addgift" open={!gifts.length}>
      <summary><b>＋ Add a new gift</b></summary>
      <UploadForm action={saveStoreProduct} className="gform" submitLabel="Add gift to shop" busyLabel="Uploading photos..." resetOnSuccess><Fields /></UploadForm>
    </details>

    <form className="toolbar"><input type="search" name="q" defaultValue={q} placeholder="Search your gifts" /><button className="btn sm">Search</button></form>

    {gifts.map((p) => (
      <details className="panel gitem" key={p.id}>
        <summary>
          {p.images[0] ? <img src={`/api/img/${p.images[0]}`} alt="" /> : <span className="pnoimg">🎁</span>}
          <span className="gsum"><b>{p.name}</b><span className="note">{catLabel(p.category)} · {naira2(p.priceKobo)} + {naira2(p.deliveryKobo)} delivery · {p.images.length} photo{p.images.length === 1 ? '' : 's'}{p.sizes.length ? ` · ${p.sizes.length} sizes` : ''}{p.compareKobo ? ' · 🏷️ on sale' : ''}</span></span>
          <span className={'pill ' + (p.active ? 'ok' : 'warn')}>{p.active ? 'In shop' : 'Hidden'}</span>
        </summary>
        {p.images.length > 0 && <div className="gphotos">{p.images.map((id, i) => (
          <div key={id} className="gph"><img src={`/api/img/${id}`} alt="" />
            {p.pickDesign && <span className="pill">{designName(p, i)}</span>}{i === 0 ? <span className="pill ok">Cover</span> : <form action={makeCoverImage}><input type="hidden" name="image" value={id} /><input type="hidden" name="product" value={p.id} /><button className="chip">Make cover</button></form>}
            <form action={deleteStoreImage}><input type="hidden" name="image" value={id} /><button className="chip">Remove</button></form>
          </div>))}</div>}
        <UploadForm action={saveStoreProduct} className="gform" submitLabel="Save changes" busyLabel="Saving..."><Fields p={p} /></UploadForm>
        <div className="gfoot"><Link href={`/gift/${p.id}`} target="_blank">View in shop ↗</Link>
          <form action={deleteStoreProduct} className="delform"><input type="hidden" name="id" value={p.id} /><label><input type="checkbox" name="confirm" required /> Yes, delete this gift</label><button className="chip danger">Delete</button></form>
        </div>
      </details>
    ))}
    {!gifts.length && q && <div className="empty">No gifts match “{q}”.</div>}
  </>;
}
