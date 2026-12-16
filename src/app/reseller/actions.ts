'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { query } from '@/lib/server';
import { ensureStore, saveImage } from '@/lib/store';
import { createApiKey, getReseller, requestTopup, revokeApiKey } from '@/lib/resellers';
import type { ActionResult } from '@/app/store-actions';

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);

export async function applyReseller(f: FormData): Promise<ActionResult> {
  const u = await requireUser();
  await ensureStore();
  const name = s(f, 'business_name', 120), phone = s(f, 'phone', 40);
  if (!name || phone.replace(/\D/g, '').length < 7) return { error: 'Add your business name and a full phone number.' };
  const cur = await getReseller(u.id);
  if (cur && cur.status !== 'rejected') return { error: 'You have already applied.' };
  await query(`insert into store_resellers (user_id, business_name, phone, website, about, status) values ($1,$2,$3,$4,$5,'pending')
    on conflict (user_id) do update set business_name = excluded.business_name, phone = excluded.phone, website = excluded.website, about = excluded.about, status = 'pending'`,
    [u.id, name, phone, s(f, 'website', 200) || null, s(f, 'about', 800) || null]);
  revalidatePath('/reseller');
  return { ok: 'Application sent. We will review it shortly.' };
}

export async function topUp(f: FormData): Promise<ActionResult> {
  const u = await requireUser();
  const rs = await getReseller(u.id);
  if (rs?.status !== 'approved') return { error: 'Your reseller account is not active yet.' };
  const amount = Math.round(Number(s(f, 'amount').replace(/[,₦\s]/g, '')) * 100);
  if (!Number.isFinite(amount) || amount < 100000) return { error: 'Enter the amount you sent (at least ₦1,000).' };
  const proof = f.get('proof');
  if (!(proof instanceof File) || proof.size === 0) return { error: 'Upload the screenshot of your transfer.' };
  try {
    const img = await saveImage(proof, 'proof', null);
    await requestTopup(u.id, amount, img);
  } catch (e: any) { return { error: e?.message ? String(e.message) : 'Upload failed. Try again.' }; }
  revalidatePath('/reseller');
  return { ok: 'Top-up sent. Your wallet is credited as soon as we confirm the transfer.' };
}

export async function newKey(f: FormData): Promise<{ key?: string; error?: string }> {
  const u = await requireUser();
  const rs = await getReseller(u.id);
  if (rs?.status !== 'approved') return { error: 'Your reseller account is not active.' };
  const key = await createApiKey(u.id, s(f, 'label', 60));
  revalidatePath('/reseller');
  return { key };
}

export async function dropKey(f: FormData) {
  const u = await requireUser();
  await revokeApiKey(u.id, s(f, 'id', 40));
  revalidatePath('/reseller');
}
