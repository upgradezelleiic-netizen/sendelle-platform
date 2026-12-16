import { auth, fail, json, preflight, productJson } from '@/lib/api';
import { getProduct } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await auth(req); if ('res' in a) return a.res;
  const p = await getProduct((await params).id);
  if (!p || !p.active) return fail(404, 'not_found', 'No gift with this id.');
  return json({ data: productJson(p, a.rs) });
}
