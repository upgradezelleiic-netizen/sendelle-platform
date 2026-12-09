import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { query } from './server';

export interface User { id: string; email: string; fullName: string | null; role: 'customer' | 'vendor' | 'admin' }
const COOKIE = 'sn_session';
const DAYS = 30;
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `s1$${salt.toString('hex')}$${scryptSync(pw, salt, 64).toString('hex')}`;
}
export function checkPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [v, salt, hash] = stored.split('$');
  if (v !== 's1') return false;
  const a = scryptSync(pw, Buffer.from(salt, 'hex'), 64), b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString('hex');
  await query('insert into sessions (token_hash, user_id, expires_at) values ($1,$2, now() + ($3 || \' days\')::interval)', [sha(token), userId, String(DAYS)]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: DAYS * 86400 });
}
export async function endSession() {
  const c = await cookies(); const t = c.get(COOKIE)?.value;
  if (t) await query('delete from sessions where token_hash = $1', [sha(t)]);
  c.delete(COOKIE);
}

/** Current user, or null. Cheap when there is no cookie (no database call). */
export async function getUser(): Promise<User | null> {
  if (!process.env.DATABASE_URL) return null;
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [u] = await query(
    `select p.id, p.email, p.full_name, p.role from sessions s join profiles p on p.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`, [sha(t)]);
  return u ? { id: u.id, email: u.email, fullName: u.full_name, role: u.role } : null;
}
export async function requireUser(): Promise<User> { const u = await getUser(); if (!u) redirect('/login'); return u; }
export async function requireAdmin(): Promise<User> { const u = await requireUser(); if (u.role !== 'admin') redirect('/account'); return u; }

/** Allow 8 failed sign-ins per email per 15 minutes. */
export async function tooManyAttempts(email: string) {
  const [r] = await query("select count(*)::int n from auth_attempts where email = $1 and at > now() - interval '15 minutes'", [email]);
  return r.n >= 8;
}
export const noteFailedAttempt = (email: string) => query('insert into auth_attempts (email) values ($1)', [email]);
