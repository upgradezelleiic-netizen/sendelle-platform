import { auth, json, preflight, productJson } from '@/lib/api';
import { listProducts } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** GET /api/v1/products?category=flowers&q=rose&same_day=true */
export async function GET(req: Request) {
  const a = await auth(req); if ('res' in a) return a.res;
  const u = new URL(req.url);
  const list = await listProducts({ q: u.searchParams.get('q') ?? '', cat: u.searchParams.get('category') ?? '', speed: u.searchParams.get('same_day') === 'true' ? 'same' : '' });
  return json({ data: list.map((p) => productJson(p, a.rs)), count: list.length, your_discount_percent: a.rs.discountBps / 100 });
}
