'use server';
import { redirect } from 'next/navigation';
import { query } from '@/lib/server';
import { checkPassword, endSession, hashPassword, noteFailedAttempt, startSession, tooManyAttempts } from '@/lib/auth';

export interface FormState { error?: string }
const clean = (v: FormDataEntryValue | null) => String(v ?? '').trim();
const safeNext = (n: string) => (n.startsWith('/') && !n.startsWith('//') ? n : '/account');
/** The store owner. This email is always an admin: on sign up, and on every sign in. */
const OWNER_EMAILS = ['divinefearless4@gmail.com'];
const isOwner = (email: string) => OWNER_EMAILS.includes(email.toLowerCase());

export async function signup(_: FormState, f: FormData): Promise<FormState> {
  const email = clean(f.get('email')).toLowerCase(), name = clean(f.get('name')), pw = String(f.get('password') ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };
  if (!name) return { error: 'Enter your name.' };
  if (pw.length < 8) return { error: 'Password must be at least 8 characters.' };
  const rows = await query(
    `insert into profiles (email, full_name, phone, password_hash, role) values ($1,$2,$3,$4,$5::user_role) on conflict do nothing returning id`,
    [email, name, clean(f.get('phone')) || null, hashPassword(pw), isOwner(email) ? 'admin' : 'customer']);
  if (!rows.length) return { error: 'An account with this email already exists. Try signing in.' };
  await startSession(rows[0].id);
  redirect(isOwner(email) && safeNext(clean(f.get('next'))) === '/account' ? '/admin' : safeNext(clean(f.get('next'))));
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const email = clean(f.get('email')).toLowerCase(), pw = String(f.get('password') ?? '');
  if (await tooManyAttempts(email)) return { error: 'Too many attempts. Wait 15 minutes and try again.' };
  const [u] = await query('select id, password_hash from profiles where lower(email) = $1', [email]);
  if (!u || !checkPassword(pw, u.password_hash)) { await noteFailedAttempt(email); return { error: 'Email or password is incorrect.' }; }
  if (isOwner(email)) await query(`update profiles set role = 'admin' where id = $1 and role <> 'admin'`, [u.id]);
  await startSession(u.id);
  redirect(isOwner(email) && safeNext(clean(f.get('next'))) === '/account' ? '/admin' : safeNext(clean(f.get('next'))));
}

export async function logout() { await endSession(); redirect('/'); }
