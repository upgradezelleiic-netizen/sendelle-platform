import { getUser } from '@/lib/auth';
import { loadImage } from '@/lib/store';

/** Product photos are public. Payment screenshots are only visible to admins. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const img = await loadImage(id);
  if (!img) return new Response('Not found', { status: 404 });
  if (img.kind === 'proof') {
    const u = await getUser();
    if (u?.role !== 'admin') return new Response('Not found', { status: 404 });
  }
  return new Response(new Uint8Array(img.data), {
    headers: {
      'Content-Type': img.mime,
      'Cache-Control': img.kind === 'proof' ? 'private, no-store' : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
