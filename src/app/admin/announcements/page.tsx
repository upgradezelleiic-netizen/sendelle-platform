import { listAnnouncements, listTicker, liveState, type Announcement } from '@/lib/announce';
import UploadForm from '@/components/UploadForm';
import { deleteAnnouncement, deleteTicker, moveTicker, saveAnnouncement, saveTicker, toggleAnnouncement } from '../store-actions';

export const dynamic = 'force-dynamic';

/** Shows a stored time as the "YYYY-MM-DDTHH:mm" a datetime-local field wants, in Lagos time. */
const local = (t: string | null) => (t ? new Date(Date.parse(t) + 3600_000).toISOString().slice(0, 16) : '');
const when = (t: string) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });
const AUD: Record<string, string> = { everyone: 'Everyone', customers: 'Signed-in customers', resellers: 'Resellers' };
const STATE_PILL: Record<string, string> = { Live: 'ok', Scheduled: 'warn', Ended: '', Off: '' };

function AnnFields({ a }: { a?: Announcement }) {
  return <>
    {a && <input type="hidden" name="id" value={a.id} />}
    <label className="fld">Title<input name="title" required maxLength={120} defaultValue={a?.title} placeholder="e.g. Valentine's orders are open 💝" /></label>
    <label className="fld">Message<textarea name="body" rows={3} maxLength={1000} defaultValue={a?.body} placeholder="e.g. Order by Feb 10 for delivery on Valentine's Day. Same day delivery on selected gifts." /></label>
    <div className="inline">
      <label className="fld">Button text (optional)<input name="button_text" maxLength={40} defaultValue={a?.buttonText ?? ''} placeholder="Shop Valentine's gifts" /></label>
      <label className="fld">Button link<input name="button_url" defaultValue={a?.buttonUrl ?? ''} placeholder="/shop?cat=valentine-women" /></label>
    </div>
    <div className="inline">
      <label className="fld">Who sees it<select name="audience" defaultValue={a?.audience ?? 'everyone'}>
        <option value="everyone">Everyone (popup on the website)</option><option value="customers">Signed-in customers only</option><option value="resellers">Resellers (popup + reseller dashboard)</option>
      </select></label>
      <label className="fld">Starts (optional)<input type="datetime-local" name="starts_at" defaultValue={local(a?.startsAt ?? null)} /></label>
      <label className="fld">Ends (optional)<input type="datetime-local" name="ends_at" defaultValue={local(a?.endsAt ?? null)} /></label>
    </div>
    <label className="fld">{a?.image ? 'Replace picture (optional)' : 'Picture (optional)'}<input type="file" name="image" accept="image/*" data-resize="1200" /></label>
    <div className="checks">
      <label><input type="checkbox" name="active" defaultChecked={a ? a.active : true} /> Switched on</label>
      {a?.image && <label><input type="checkbox" name="remove_image" /> Remove picture</label>}
    </div>
  </>;
}

export default async function Announcements() {
  const [ticker, anns] = await Promise.all([listTicker(true), listAnnouncements()]);
  return <>
    <h1>Announcements</h1>
    <p className="sub">Change the moving messages at the top of the website, and show popup announcements to customers or resellers. Times are Lagos time.</p>

    <section className="panel" style={{ margin: '14px 0' }}>
      <h3>Top bar messages</h3>
      <p className="note">These scroll across the top of every page. Add a link to make a message clickable. Turn all of them off to hide the bar.</p>
      <div className="tkl">{ticker.map((t, i) => (
        <div key={t.id} className={'tkrow' + (t.active ? '' : ' off')}>
          <span className="tkmove">
            <form action={moveTicker}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="dir" value="up" /><button className="chip" disabled={i === 0} aria-label="Move up">↑</button></form>
            <form action={moveTicker}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="dir" value="down" /><button className="chip" disabled={i === ticker.length - 1} aria-label="Move down">↓</button></form>
          </span>
          <form action={saveTicker} className="tkedit"><input type="hidden" name="id" value={t.id} />
            <input name="text" defaultValue={t.text} maxLength={140} required aria-label="Message" />
            <input name="url" defaultValue={t.url ?? ''} placeholder="Link (optional)" aria-label="Link" />
            <label className="tkon"><input type="checkbox" name="active" defaultChecked={t.active} /> On</label>
            <button className="chip">Save</button>
          </form>
          <form action={deleteTicker}><input type="hidden" name="id" value={t.id} /><button className="chip danger" aria-label="Delete message">✕</button></form>
        </div>
      ))}</div>
      {!ticker.length && <p className="note">No messages. The top bar is hidden until you add one.</p>}
      <form action={saveTicker} className="tkedit tkadd">
        <input name="text" required maxLength={140} placeholder="New message, e.g. Free delivery in Benin City this week 🚚" aria-label="New message" />
        <input name="url" placeholder="Link (optional)" aria-label="Link" />
        <button className="btn sm">＋ Add</button>
      </form>
    </section>

    <details className="panel addgift" open={!anns.length}>
      <summary><b>＋ New popup announcement</b></summary>
      <p className="note" style={{ marginTop: 8 }}>It pops up once for each visitor. Set dates to switch it on and off by itself, for example for a holiday sale.</p>
      <UploadForm action={saveAnnouncement} className="gform" submitLabel="Create announcement" busyLabel="Saving..." resetOnSuccess><AnnFields /></UploadForm>
    </details>

    {anns.map((a) => {
      const st = liveState(a);
      return (
        <details key={a.id} className="panel gitem">
          <summary>
            {a.image ? <img src={`/api/img/${a.image}`} alt="" /> : <span className="pnoimg">📣</span>}
            <span className="gsum"><b>{a.title}</b><span className="note">{AUD[a.audience]}{a.startsAt ? ` · from ${when(a.startsAt)}` : ''}{a.endsAt ? ` · until ${when(a.endsAt)}` : ''}</span></span>
            <span className={'pill ' + STATE_PILL[st]}>{st}</span>
          </summary>
          <UploadForm action={saveAnnouncement} className="gform" submitLabel="Save changes" busyLabel="Saving..."><AnnFields a={a} /></UploadForm>
          <div className="gfoot">
            <form action={toggleAnnouncement}><input type="hidden" name="id" value={a.id} /><button className="chip">{a.active ? 'Switch off' : 'Switch on'}</button></form>
            <form action={deleteAnnouncement} className="delform"><input type="hidden" name="id" value={a.id} /><label><input type="checkbox" name="confirm" required /> Yes, delete</label><button className="chip danger">Delete</button></form>
          </div>
        </details>
      );
    })}
  </>;
}
