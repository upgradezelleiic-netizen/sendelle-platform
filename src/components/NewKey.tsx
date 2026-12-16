'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { newKey } from '@/app/reseller/actions';

/** Creates an API key and shows it once, with a copy button. */
export default function NewKey() {
  const [key, setKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="newkey">
      <form className="toolbar" onSubmit={(e) => {
        e.preventDefault(); const fd = new FormData(e.currentTarget); setErr(null);
        start(async () => { const r = await newKey(fd); if (r.error) setErr(r.error); else { setKey(r.key ?? null); setCopied(false); router.refresh(); } });
      }}>
        <input name="label" placeholder="Name this key (e.g. My website)" maxLength={60} />
        <button className="btn sm" disabled={pending}>{pending ? 'Creating...' : '＋ Create API key'}</button>
      </form>
      {err && <p className="aerr">{err}</p>}
      {key && (
        <div className="keybox" role="status">
          <b>Your new API key. Copy it now: it is shown only once.</b>
          <code>{key}</code>
          <button type="button" className={'copy' + (copied ? ' done' : '')} onClick={async () => { try { await navigator.clipboard.writeText(key); setCopied(true); } catch {} }}>{copied ? 'Copied' : 'Copy key'}</button>
          <span className="note">Keep it secret. Anyone with this key can place orders from your wallet. If it leaks, revoke it and create a new one.</span>
        </div>
      )}
    </div>
  );
}
