import type { MetadataRoute } from 'next';

/** Let search engines index the shop; keep admin, accounts and private order pages out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/api/', '/track/', '/orders/', '/cart'] }],
    sitemap: 'https://www.deedeegifts.store/sitemap.xml',
    host: 'https://www.deedeegifts.store',
  };
}
