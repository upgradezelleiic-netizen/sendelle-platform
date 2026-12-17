import Link from 'next/link';
import { naira2 } from '@/lib/format';
import { catLabel } from '@/lib/categories';
import type { StoreProduct } from '@/lib/store';

export const Clock = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
export const Arrow = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export default function ProductCard({ p, eager }: { p: StoreProduct; eager?: boolean }) {
  const href = `/gift/${p.id}`;
  return (
    <article className="pcard">
      <Link href={href} className="pimg" aria-label={p.name}>
        {p.images[0] ? <img src={`/api/img/${p.images[0]}`} alt="" loading={eager ? 'eager' : 'lazy'} /> : <span className="pnoimg">🎁</span>}
        <span className={'ptag' + (p.sameDay ? ' same' : '')}><Clock />{p.sameDay ? 'Same day' : p.deliveryText}</span>
        {p.compareKobo && <span className="salebadge">−{Math.round(((p.compareKobo - p.priceKobo) / p.compareKobo) * 100)}%</span>}
        {p.images.length > 1 && <span className="pcount">{p.images.length} {p.pickDesign ? "designs" : "photos"}</span>}
      </Link>
      <div className="pbody">
        <span className="pcat">{catLabel(p.category)}</span>
        <h3><Link href={href}>{p.name}</Link></h3>
        <div className="pprice">{p.sizes.some((x) => x.extraKobo > 0) ? <small>From </small> : null}{naira2(p.priceKobo)}{p.compareKobo && <s className="was">{naira2(p.compareKobo)}</s>}</div>
        <div className="pdel">+ {naira2(p.deliveryKobo)} delivery</div>
        <Link href={href} className="pbtn">Get Order <Arrow /></Link>
      </div>
    </article>
  );
}
