import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProduct, productReviews, relatedProducts, BANK } from '@/lib/store';
import { getUser } from '@/lib/auth';
import { COUNTRIES } from '@/lib/countries';
import { catLabel } from '@/lib/categories';
import { naira2 } from '@/lib/format';
import OrderForm from '@/components/OrderForm';
import ProductCard, { Clock } from '@/components/ProductCard';

const ago = (t: string) => {
  const d = Math.floor((Date.now() - new Date(t).getTime()) / 86400000);
  if (d < 1) return 'today'; if (d < 2) return 'yesterday'; if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30); if (m < 12) return `${m} month${m > 1 ? 's' : ''} ago`;
  const y = Math.floor(d / 365); return `${y} year${y > 1 ? 's' : ''} ago`;
};
const Stars = ({ n }: { n: number }) => <span className="stars" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}<span className="off">{'★'.repeat(5 - n)}</span></span>;

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await getProduct((await params).id);
  if (!p) return {};
  const description = (p.description || `${p.name}, delivered with your love note. Pay in naira by bank transfer.`).slice(0, 160);
  return { title: `${p.name} · Deedee Gifts`, description, alternates: { canonical: `/gift/${p.id}` },
    openGraph: { title: p.name, description, url: `/gift/${p.id}`, images: p.images[0] ? [{ url: `/api/img/${p.images[0]}` }] : ['/logo-tagline.png'] } };
}

export default async function Gift({ params }: { params: Promise<{ id: string }> }) {
  const p = await getProduct((await params).id);
  if (!p || !p.active) notFound();
  const [u, reviews, related] = await Promise.all([getUser(), productReviews(p.id), relatedProducts(p)]);
  const countries = Object.entries(COUNTRIES).map(([k, c]) => [k, c.name] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));

  return (
    <main className="wrap page gift">
      <p className="crumb"><Link href="/#gifts">← All gifts</Link></p>
      <div className="gtwo">
        <div className="gleft">
          <div className="gallery" tabIndex={0} aria-label={`${p.images.length} photo${p.images.length === 1 ? '' : 's'}, swipe to see more`}>
            {p.images.length ? p.images.map((id, i) => <img key={id} src={`/api/img/${id}`} alt={i === 0 ? p.name : ''} loading={i ? 'lazy' : 'eager'} />) : <div className="pnoimg big">🎁</div>}
          </div>
          {p.images.length > 1 && <p className="ghint">{p.pickDesign ? `${p.images.length} designs to choose from. Swipe to see them, then pick yours in the order form.` : `Swipe to see all ${p.images.length} photos`}</p>}
          <div className="ginfo">
            <span className="pcat">{catLabel(p.category)}</span>
            <h1>{p.name}</h1>
            <div className="gprice"><b>{p.sizes.some((x) => x.extraKobo > 0) ? 'From ' : ''}{naira2(p.priceKobo)}</b><span>+ {naira2(p.deliveryKobo)} delivery</span></div>
            {reviews.count > 0 && <a className="grate" href="#reviews"><Stars n={Math.round(reviews.avg)} /> {reviews.avg.toFixed(1)} · {reviews.count} review{reviews.count > 1 ? 's' : ''}</a>}
            <span className={'ptag inline' + (p.sameDay ? ' same' : '')}><Clock />{p.sameDay ? 'Same day delivery' : `Delivery in ${p.deliveryText}`}</span>
            {p.description && <div className="gdesc">{p.description.split(/\n+/).map((line, i) => <p key={i}>{line}</p>)}</div>}
          </div>
        </div>
        <div className="gright" id="order">
          <h2>Get this order</h2>
          <OrderForm product={{ id: p.id, name: p.name, priceKobo: p.priceKobo, deliveryKobo: p.deliveryKobo, images: p.images, pickDesign: p.pickDesign, labels: p.labels, sizes: p.sizes }} bank={BANK}
            prefill={{ name: u?.fullName ?? '', email: u?.email ?? '' }} countries={countries} />
        </div>
      </div>

      <section className="greviews" id="reviews">
        <h2>Customer reviews</h2>
        {reviews.count > 0 ? <>
          <div className="rvsum"><span className="big">★ {reviews.avg.toFixed(1)}</span><span className="note">{reviews.count} review{reviews.count > 1 ? 's' : ''}</span></div>
          <div className="rvlist">{reviews.list.map((r) => (
            <article key={r.id} className="rvitem">
              <span className="rvavatar" aria-hidden="true">{r.name.charAt(0).toUpperCase()}</span>
              <div><div className="rvhead"><b>{r.name}</b>{r.verified && <span className="vbadge">Verified purchase</span>}</div>
                <div className="rvmeta"><Stars n={r.rating} /><span className="note">{ago(r.createdAt)}</span></div>
                <p>{r.text}</p>
                {r.image && <img src={`/api/img/${r.image}`} alt="" loading="lazy" className="rvimg" />}</div>
            </article>))}</div>
        </> : <p className="note">No reviews yet. Customers can review this gift from their tracking page once it is delivered.</p>}
      </section>

      {related.length > 0 && <section className="related">
        <h2>You might also like</h2>
        <div className="relrow">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
      </section>}
    </main>
  );
}
