import { auth, fail, json, orderJson, preflight } from '@/lib/api';
import { resellerOrder } from '@/lib/resellers';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const a = await auth(req); if ('res' in a) return a.res;
  const o = await resellerOrder(a.rs.userId, (await params).number);
  if (!o) return fail(404, 'not_found', 'No order with this number on your account.');
  return json({ data: orderJson(o) });
}
