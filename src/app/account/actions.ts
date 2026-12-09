'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { query } from '@/lib/server';

const v = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export async function addDate(f: FormData) {
  const u = await requireUser();
  if (!v(f, 'name') || !/^\d{2}-\d{2}$/.test(v(f, 'month_day'))) return;
  await query('insert into saved_dates (user_id, name, occasion, month_day, country_code, city) values ($1,$2,$3,$4,$5,$6)',
    [u.id, v(f, 'name'), v(f, 'occasion') || 'Birthday', v(f, 'month_day'), v(f, 'country') || null, v(f, 'city') || null]);
  revalidatePath('/account');
}
export async function deleteDate(f: FormData) { const u = await requireUser(); await query('delete from saved_dates where id = $1 and user_id = $2', [v(f, 'id'), u.id]); revalidatePath('/account'); }

export async function addRecipient(f: FormData) {
  const u = await requireUser();
  if (!v(f, 'name') || !v(f, 'address')) return;
  await query('insert into saved_recipients (user_id, name, phone, address, country_code, city) values ($1,$2,$3,$4,$5,$6)',
    [u.id, v(f, 'name'), v(f, 'phone') || null, v(f, 'address'), v(f, 'country') || null, v(f, 'city') || null]);
  revalidatePath('/account');
}
export async function deleteRecipient(f: FormData) { const u = await requireUser(); await query('delete from saved_recipients where id = $1 and user_id = $2', [v(f, 'id'), u.id]); revalidatePath('/account'); }

export async function updateProfile(f: FormData) {
  const u = await requireUser();
  await query('update profiles set full_name = $2, phone = $3 where id = $1', [u.id, v(f, 'name') || null, v(f, 'phone') || null]);
  revalidatePath('/account');
}
