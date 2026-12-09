'use client';
import { useActionState } from 'react';
import Link from 'next/link';
import { login, signup, type FormState } from '@/app/auth-actions';

export default function AuthForm({ mode, next }: { mode: 'login' | 'signup'; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === 'login' ? login : signup, {});
  const s = mode === 'signup';
  return (
    <form action={action} className="box" style={{ maxWidth: 440, margin: '0 auto' }}>
      <h2>{s ? 'Create your account' : 'Welcome back'}</h2>
      <input type="hidden" name="next" value={next} />
      {s && <label className="fld">Full name<input name="name" required autoComplete="name" /></label>}
      <label className="fld">Email<input name="email" type="email" required autoComplete="email" /></label>
      {s && <label className="fld">Phone (optional)<input name="phone" type="tel" autoComplete="tel" /></label>}
      <label className="fld">Password{s && ' (8+ characters)'}<input name="password" type="password" required minLength={s ? 8 : 1} autoComplete={s ? 'new-password' : 'current-password'} /></label>
      {state.error && <p className="no" role="alert">{state.error}</p>}
      <button className="btn" style={{ width: '100%', marginTop: 8 }} disabled={pending}>{pending ? 'Please wait...' : s ? 'Create account' : 'Sign in'}</button>
      <p className="note" style={{ marginTop: 12 }}>{s ? <>Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></> : <>New here? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></>}</p>
    </form>
  );
}
