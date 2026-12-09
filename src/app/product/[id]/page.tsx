import { notFound } from 'next/navigation';
import { getListed } from '@/lib/catalog';
import { getDest } from '@/lib/dest';
import { COUNTRIES, METHOD_LABEL } from '@/lib/countries';
import { naira } from '@/lib/format';
import { thumbStyle } from '@/lib/ui';
import AddToCart from '@/components/AddToCart';

export default async function Product({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getDest();
  const g = await getListed(id, d.country, d.city);
  if (!g) {
    // Not deliverable here (or not found). We say so plainly and never show a price.
    return <main className="wrap page"><h1>Not available for {d.city}</h1><p className="sub">This gift cannot be delivered to {d.city}, {COUNTRIES[d.country].name}. Try another city, or browse what can be.</p><a className="btn" href="/shop">Browse gifts</a></main>;
  }
  return (
    <main className="wrap page"><div className="two">
      <div className="thumb" style={{ ...thumbStyle(g.category), borderRadius: 20, fontSize: '2rem' }}>{g.name}</div>
      <div>
        <span className="note">{g.category}</span>
        <h1>{g.name}</h1>
        <p className="price" style={{ fontSize: '1.8rem' }}>{naira(g.unitKobo)}</p>
        <p>{g.description}</p>
        <div className="box"><h3>Delivery to {d.city}</h3>
          {g.options.map((o) => (
            <div className="row" key={o.method}><span>{METHOD_LABEL[o.method]}<br /><span className="note">{o.method === 'same' ? 'Delivered today' : `${o.minDays} to ${o.maxDays} days`}</span></span><b>{naira(o.deliveryKobo)}</b></div>
          ))}
          {g.perishable && <p className="note">Fresh gift: standard delivery is not offered.</p>}
        </div>
        <AddToCart offerId={g.offerId} name={g.name} />
        <p className="note" style={{ marginTop: 12 }}>No reviews yet. Reviews appear after verified deliveries.</p>
      </div>
    </div></main>
  );
}
