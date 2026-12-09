import Link from 'next/link';
import { listDeliverable } from '@/lib/catalog';
import { getDest } from '@/lib/dest';
import { COUNTRIES } from '@/lib/countries';
import GiftCard from '@/components/GiftCard';

export default async function Home() {
  const d = await getDest();
  const gifts = (await listDeliverable(d.country, d.city)).slice(0, 8);
  return (
    <>
      <section className="hero"><div className="wrap">
        <div className="eyebrow">Gifts without borders</div>
        <h1>Make Someone&apos;s Day, No Matter Where They Are.</h1>
        <p>Choose a gift, pick the city, and a local partner delivers it. You pay in naira, and you only see gifts that can really reach them.</p>
        <Link className="btn" style={{ background: '#d9bb82', color: '#3a0f1b' }} href="/shop">Explore gifts for {d.city}</Link>
      </div></section>
      <main className="wrap page">
        <h2>Gifts that can be delivered to {d.city}, {COUNTRIES[d.country].name}</h2>
        <p className="sub">Change the destination at the top and this list changes with it.</p>
        {gifts.length ? <div className="grid">{gifts.map((g) => <GiftCard key={g.offerId} g={g} />)}</div> : <div className="empty">Nothing can be delivered to this city yet.</div>}
      </main>
    </>
  );
}
