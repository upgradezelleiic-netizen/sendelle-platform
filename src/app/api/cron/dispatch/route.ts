import { NextResponse } from 'next/server';
import { dispatchQueued } from '@/lib/suppliers/dispatch';

/** Call every few minutes (Vercel Cron or Supabase scheduled function). Retries failed supplier submissions. */
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse('forbidden', { status: 403 });
  await dispatchQueued();
  return NextResponse.json({ ok: true });
}
