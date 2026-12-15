import StoreFront, { type ShopParams } from '@/components/StoreFront';
import { getUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Shop({ searchParams }: { searchParams: Promise<ShopParams> }) {
  return <main className="page-top"><StoreFront sp={await searchParams} base="/shop" admin={(await getUser())?.role === 'admin'} /></main>;
}
