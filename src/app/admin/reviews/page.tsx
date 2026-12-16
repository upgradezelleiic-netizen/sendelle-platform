import { listProducts, listReviews } from '@/lib/store';
import UploadForm from '@/components/UploadForm';
import { addReview, deleteReview, toggleReview } from '../store-actions';

export const dynamic = 'force-dynamic';

export default async function Reviews() {
  const [reviews, gifts] = await Promise.all([listReviews(true), listProducts({ all: true })]);
  return <>
    <h1>Happy customers</h1>
    <p className="sub">Customers can review a gift from their tracking page once it is delivered; those show on the gift page with “Verified purchase”. You can also add real feedback yourself, for example a WhatsApp message. Reviews show in Happy customers on your homepage. Only add what a customer really said.</p>

    <div className="panel" style={{ margin: '14px 0' }}>
      <h3>＋ Add a review</h3>
      <UploadForm action={addReview} className="gform" submitLabel="Add to homepage" busyLabel="Saving..." resetOnSuccess>
        <div className="inline">
          <label className="fld">Customer name<input name="name" required placeholder="e.g. Chioma A." /></label>
          <label className="fld">City (optional)<input name="city" placeholder="Lagos" /></label>
          <label className="fld">Stars<select name="rating" defaultValue="5"><option value="5">★★★★★ 5</option><option value="4">★★★★ 4</option><option value="3">★★★ 3</option><option value="2">★★ 2</option><option value="1">★ 1</option></select></label>
        </div>
        <label className="fld">Which gift (optional, shows the review on that gift's page)<select name="product" defaultValue=""><option value="">Not about one gift</option>{gifts.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <label className="fld">What they said<textarea name="text" required rows={3} maxLength={600} placeholder="Paste their message here" /></label>
        <label className="fld">Photo (optional, e.g. the gift being received)<input type="file" name="photo" accept="image/*" data-resize="1000" /></label>
      </UploadForm>
    </div>

    {reviews.map((r) => (
      <div className="panel rvadmin" key={r.id}>
        {r.image ? <img src={`/api/img/${r.image}`} alt="" /> : <span className="rvavatar">{r.name.charAt(0).toUpperCase()}</span>}
        <div className="rvbody">
          <b>{r.name}</b>{r.city && <span className="note"> · {r.city}</span>} <span className="stars">{'★'.repeat(r.rating)}</span>{r.verified && <span className="vbadge">✓ Verified purchase</span>}{r.productName && <span className="note"> · {r.productName}</span>}
          <p>“{r.text}”</p>
          <div className="gfoot">
            <form action={toggleReview}><input type="hidden" name="id" value={r.id} /><button className="chip">{r.active ? 'Hide' : 'Show'}</button></form>
            <form action={deleteReview} className="delform"><input type="hidden" name="id" value={r.id} /><label><input type="checkbox" name="confirm" required /> Yes, delete</label><button className="chip danger">Delete</button></form>
          </div>
        </div>
        <span className={'pill ' + (r.active ? 'ok' : 'warn')}>{r.active ? 'Showing' : 'Hidden'}</span>
      </div>
    ))}
    {!reviews.length && <div className="empty">No reviews yet. When a customer sends you a nice message, add it here.</div>}
  </>;
}
