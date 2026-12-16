'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export type PopupData = { id: string; updatedAt: string; title: string; body: string; image: string | null; buttonText: string | null; buttonUrl: string | null };

/** Shows the newest live announcement once per visitor (it shows again if you edit it). Never on admin pages. */
export default function AnnouncementPopup({ a }: { a: PopupData | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const seenKey = a ? `dg_ann_${a.id}_${a.updatedAt}` : '';
  useEffect(() => {
    if (!a || path.startsWith('/admin')) return;
    let seen = false;
    try { seen = localStorage.getItem(seenKey) === '1'; } catch {}
    if (seen) return;
    const t = window.setTimeout(() => setOpen(true), 1400);
    return () => window.clearTimeout(t);
  }, [a, path, seenKey]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  });
  if (!a || !open) return null;
  function close() { setOpen(false); try { localStorage.setItem(seenKey, '1'); } catch {} }
  const ext = !!a.buttonUrl && /^https?:/i.test(a.buttonUrl);
  return (
    <div className="annwrap" role="dialog" aria-modal="true" aria-labelledby="ann-title" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="anncard">
        <button type="button" className="annx" onClick={close} aria-label="Close">✕</button>
        {a.image && <img src={`/api/img/${a.image}`} alt="" />}
        <div className="annbody">
          <span className="eyebrow">📣 Announcement</span>
          <h2 id="ann-title">{a.title}</h2>
          {a.body && a.body.split(/\n+/).map((l, i) => <p key={i}>{l}</p>)}
          <div className="cta">
            {a.buttonText && a.buttonUrl && <a className="btn" href={a.buttonUrl} onClick={close} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{a.buttonText}</a>}
            <button type="button" className="btn ghost2" onClick={close}>{a.buttonText ? 'Maybe later' : 'Got it'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
