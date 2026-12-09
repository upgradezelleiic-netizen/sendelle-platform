'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { login, signup, type FormState } from '@/app/auth-actions';

function strength(pw: string) {
  let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}
const LABEL = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];

export default function AuthForm({ mode, next }: { mode: 'login' | 'signup'; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === 'login' ? login : signup, {});
  const [pw, setPw] = useState(''); const [show, setShow] = useState(false);
  const s = mode === 'signup'; const st = strength(pw);
  return (
    <form action={action} className="authform" noValidate={false}>
      <h1>{s ? 'Create your account' : 'Welcome back'}</h1>
      <p className="sub">{s ? 'Save dates, keep recipients and track every gift in one place.' : 'Sign in to track your gifts and manage your dates.'}</p>
      <input type="hidden" name="next" value={next} />
      {s && <label className="af">Full name<input name="name" required autoComplete="name" placeholder="Your name" /></label>}
      <label className="af">Email address<input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" /></label>
      {s && <label className="af">Phone <em>(optional)</em><input name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+234 ..." /></label>}
      <label className="af">Password
        <span className="pwrow"><input name="password" type={show ? 'text' : 'password'} required minLength={s ? 8 : 1} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={s ? 'new-password' : 'current-password'} placeholder={s ? 'At least 8 characters' : 'Your password'} />
          <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button></span></label>
      {s && pw && <div className="meter" aria-live="polite"><span className={'bar s' + st}><i /><i /><i /><i /></span><small>{LABEL[st]}</small></div>}
      {state.error && <p className="aerr" role="alert">{state.error}</p>}
      <button className="btn big" disabled={pending}>{pending ? 'Please wait...' : s ? 'Create my account' : 'Sign in'}</button>
      <p className="alt">{s ? <>Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></> : <>New to Deedee Gifts? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></>}</p>
      <p className="alt"><Link href="/shop">Continue browsing without an account</Link></p>
    </form>
  );
}
