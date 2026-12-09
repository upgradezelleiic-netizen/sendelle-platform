import Link from 'next/link';
import AddToCart from './AddToCart';
import { naira } from '@/lib/format';
import { thumbStyle } from '@/lib/ui';
import type { Listed } from '@/lib/catalog';

export default function GiftCard({ g }: { g: Listed }) {
  const fastest = g.options.find((o) => o.method === 'same') ? 'Same day available' : `Arrives in ${g.options[0].minDays} to ${g.options[0].maxDays} days`;
  return (
    <article className="card">
      <Link href={`/product/${g.offerId}`} className="thumb" style={thumbStyle(g.category)}>{g.name}</Link>
      <div className="in">
        <span className="note">{g.category}</span>
        <h3><Link href={`/product/${g.offerId}`} style={{ textDecoration: 'none' }}>{g.name}</Link></h3>
        <div className="price">{naira(g.unitKobo)}</div>
        <div className="note ok">Can be delivered to your destination</div>
        <div className="note">{fastest}</div>
        <div style={{ marginTop: 'auto', paddingTop: 8 }}><AddToCart offerId={g.offerId} name={g.name} small /></div>
      </div>
    </article>
  );
}
