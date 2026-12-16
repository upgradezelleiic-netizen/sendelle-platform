import { auth, json, preflight } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function GET(req: Request) {
  const a = await auth(req); if ('res' in a) return a.res;
  return json({ data: { business_name: a.rs.businessName, balance: a.rs.balanceKobo / 100, currency: 'NGN', discount_percent: a.rs.discountBps / 100 } });
}
