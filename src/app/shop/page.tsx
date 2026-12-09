import { listDeliverable } from '@/lib/catalog';
import { getDest } from '@/lib/dest';
import { COUNTRIES } from '@/lib/countries';
import GiftCard from '@/components/GiftCard';
import Link from 'next/link';

export default async function Shop({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat } = await searchParams;
  const d = await getDest();
  const all = await listDeliverable(d.country, d.city);
  const cats = [...new Set(all.map((g) => g.category))];
  const gifts = cat ? all.filter((g) => g.category === cat) : all;
  return (
    <main className="wrap page">
      <h1>Shop gifts</h1>
      <p className="sub">{gifts.length} gift{gifts.length === 1 ? '' : 's'} that can be delivered to {d.city}, {COUNTRIES[d.country].name}. Prices in naira.</p>
      <div className="chips" style={{ marginTop: 12 }}>
        <Link className="chip" href="/shop">All</Link>
        {cats.map((c) => <Link key={c} className="chip" href={`/shop?cat=${c}`}>{c}</Link>)}
      </div>
      {gifts.length ? <div className="grid">{gifts.map((g) => <GiftCard key={g.offerId} g={g} />)}</div> : <div className="empty">Nothing in this category can be delivered to {d.city}.</div>}
    </main>
  );
}
