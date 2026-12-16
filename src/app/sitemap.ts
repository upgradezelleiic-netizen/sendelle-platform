import type { MetadataRoute } from 'next';
import { listProducts } from '@/lib/store';
import { CATEGORIES } from '@/lib/categories';

const SITE = 'https://www.deedeegifts.store';
export const dynamic = 'force-dynamic';

/** Every public page plus one entry per gift, so search engines can find new products. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const gifts = await listProducts({}).catch(() => []);
  return [
    { url: `${SITE}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    ...CATEGORIES.map((c) => ({ url: `${SITE}/shop?cat=${c.id}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...gifts.map((g) => ({ url: `${SITE}/gift/${g.id}`, lastModified: new Date(g.createdAt), changeFrequency: 'weekly' as const, priority: 0.8,
      images: g.images.slice(0, 3).map((i) => `${SITE}/api/img/${i}`) })),
    { url: `${SITE}/reseller`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE}/reseller/docs`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE}/track`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE}/signup`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE}/login`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
  ];
}
