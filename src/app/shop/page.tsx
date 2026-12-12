import { listDeliverable } from '@/lib/catalog';
import { getDest } from '@/lib/dest';
import { COUNTRIES } from '@/lib/countries';
import GiftCard from '@/components/GiftCard';
import Link from 'next/link';
import { CATEGORIES, catLabel } from '@/lib/categories';

export default async function Shop({ searchParams }: { searchParams: Promise<{ cat?: string; budget?: string }> }) {
  const { cat, budget } = await searchParams;
  const d = await getDest();
  const all = await listDeliverable(d.country, d.city);
  const have = new Set(all.map((g) => g.category));
  const cats = [...CATEGORIES.map((c) => c.id).filter((c) => have.has(c)), ...[...have].filter((c) => !CATEGORIES.some((x) => x.id === c))];
  const max = Number(budget) > 0 ? Number(budget) * 100 : null;
  const gifts = all.filter((g) => (!cat || g.category === cat) && (max === null || g.unitKobo <= max));
  return (
    <main className="wrap page">
      <h1>Shop gifts</h1>
      <p className="sub">{gifts.length} gift{gifts.length === 1 ? '' : 's'} that can be delivered to {d.city}, {COUNTRIES[d.country].name}. Prices in naira.</p>
      <div className="chips" style={{ marginTop: 12 }}>
        <Link className="chip" href="/shop" aria-current={!cat && !budget ? 'true' : undefined}>All</Link>
        <Link className="chip" href="/shop?budget=40000">Items below ₦40k</Link>
        {cats.map((c) => <Link key={c} className="chip" href={`/shop?cat=${c}`} aria-current={cat === c ? 'true' : undefined}>{catLabel(c)}</Link>)}
      </div>
      {gifts.length ? <div className="grid">{gifts.map((g) => <GiftCard key={g.offerId} g={g} />)}</div> : <div className="empty">Nothing matches that here. Try a bigger budget or another category.</div>}
    </main>
  );
}
