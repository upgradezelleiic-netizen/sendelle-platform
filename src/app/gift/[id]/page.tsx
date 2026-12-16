import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProduct, BANK } from '@/lib/store';
import { getUser } from '@/lib/auth';
import { COUNTRIES } from '@/lib/countries';
import { catLabel } from '@/lib/categories';
import { naira2 } from '@/lib/format';
import OrderForm from '@/components/OrderForm';
import { Clock } from '@/components/ProductCard';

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
  const u = await getUser();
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
            <div className="gprice"><b>{naira2(p.priceKobo)}</b><span>+ {naira2(p.deliveryKobo)} delivery</span></div>
            <span className={'ptag inline' + (p.sameDay ? ' same' : '')}><Clock />{p.sameDay ? 'Same day delivery' : `Delivery in ${p.deliveryText}`}</span>
            {p.description && <div className="gdesc">{p.description.split(/\n+/).map((line, i) => <p key={i}>{line}</p>)}</div>}
          </div>
        </div>
        <div className="gright" id="order">
          <h2>Get this order</h2>
          <OrderForm product={{ id: p.id, name: p.name, priceKobo: p.priceKobo, deliveryKobo: p.deliveryKobo, images: p.images, pickDesign: p.pickDesign }} bank={BANK}
            prefill={{ name: u?.fullName ?? '', email: u?.email ?? '' }} countries={countries} />
        </div>
      </div>
    </main>
  );
}
