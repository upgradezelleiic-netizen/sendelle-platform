'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { login, signup, type FormState } from '@/app/auth-actions';

function strength(pw: string) {
  let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}
const LABEL = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];

const I = {
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8a7 7 0 0 1 14 0" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>,
  phone: <path d="M6.6 3h2.6l1.4 4-2 1.3a12 12 0 0 0 5.1 5.1l1.3-2 4 1.4v2.6A2.6 2.6 0 0 1 16.4 18 13.4 13.4 0 0 1 4 5.6 2.6 2.6 0 0 1 6.6 3z" />,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
};
const Icon = ({ d }: { d: React.ReactNode }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;

/** A text field whose label floats up when the field is focused or filled. */
function Field({ icon, label, hint, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { icon: React.ReactNode; label: string; hint?: string }) {
  return (
    <label className="ff">
      <span className="ffi"><Icon d={icon} /></span>
      <input placeholder=" " {...p} />
      <span className="ffl">{label}{hint && <em> {hint}</em>}</span>
    </label>
  );
}

export default function AuthForm({ mode, next }: { mode: 'login' | 'signup'; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === 'login' ? login : signup, {});
  const [pw, setPw] = useState(''); const [show, setShow] = useState(false); const [caps, setCaps] = useState(false); const [tries, setTries] = useState(0);
  const [v, setV] = useState({ name: '', email: '', phone: '' });
  const bind = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) });
  const s = mode === 'signup'; const st = strength(pw);
  const capsCheck = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.('CapsLock') ?? false);

  return (
    <form action={action} className={'authform' + (state.error ? ' has-err' : '')} onSubmit={() => setTries(tries + 1)}>
      <div className="auth-badge" aria-hidden="true">{s ? '🎁' : '👋'}</div>
      <h1>{s ? 'Create your account' : 'Welcome back'}</h1>
      <p className="sub">{s ? 'Save dates, keep recipients and track every gift in one place.' : 'Sign in to track your gifts and manage your dates.'}</p>
      <input type="hidden" name="next" value={next} />

      <div className="ffs">
        {s && <Field icon={I.user} label="Full name" name="name" {...bind('name')} required autoComplete="name" />}
        <Field icon={I.mail} label="Email address" name="email" {...bind('email')} type="email" required autoComplete="email" inputMode="email" />
        {s && <Field icon={I.phone} label="Phone" hint="(optional)" name="phone" {...bind('phone')} type="tel" autoComplete="tel" inputMode="tel" />}
        <label className="ff pw">
          <span className="ffi"><Icon d={I.lock} /></span>
          <input name="password" type={show ? 'text' : 'password'} required minLength={s ? 8 : 1} value={pw} placeholder=" "
            onChange={(e) => setPw(e.target.value)} onKeyUp={capsCheck} onKeyDown={capsCheck} onBlur={() => setCaps(false)}
            autoComplete={s ? 'new-password' : 'current-password'} />
          <span className="ffl">{s ? 'Create a password' : 'Password'}</span>
          <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}><Icon d={show ? I.eyeOff : I.eye} /></button>
        </label>
      </div>
      {caps && <p className="capswarn" role="status">⇪ Caps Lock is on</p>}
      {s && pw && <div className="meter" aria-live="polite"><span className={'bar s' + st}><i /><i /><i /><i /></span><small>{LABEL[st]}</small></div>}
      {s && !pw && <p className="note pwhint">At least 8 characters. Mix letters, numbers and a symbol for a strong password.</p>}

      {state.error && <p key={tries} className="aerr" role="alert">{state.error}</p>}
      <button className={'btn big' + (pending ? ' loading' : '')} disabled={pending}>
        {pending ? <><span className="spin" aria-hidden="true" />{s ? 'Creating your account...' : 'Signing you in...'}</> : s ? 'Create my account' : 'Sign in'}
      </button>

      <div className="or"><span>or</span></div>
      <p className="alt">{s ? <>Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></> : <>New to Deedee Gifts? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></>}</p>
      <div className="alt-links"><Link href="/shop">Browse gifts</Link><span aria-hidden="true">·</span><Link href="/track">Track an order</Link></div>
      {s && <p className="note fine-print">You can still order without an account. An account keeps all your orders and dates in one place.</p>}
    </form>
  );
}
