import Link from 'next/link';
import { listProducts, productCategories } from '@/lib/store';
import { catLabel } from '@/lib/categories';
import ProductCard, { Arrow } from './ProductCard';
import SortSelect from './SortSelect';

export type ShopParams = { q?: string; cat?: string; speed?: string; sort?: string };

/** The gift grid with search, category chips, delivery speed and sort. Used on the home page and /shop. */
export default async function StoreFront({ sp, base, hero, admin, between }: { sp: ShopParams; base: string; hero?: boolean; admin?: boolean; between?: React.ReactNode }) {
  const q = (sp.q ?? '').slice(0, 80), cat = sp.cat ?? '', speed = sp.speed === 'same' || sp.speed === 'days' ? sp.speed : '', sort = sp.sort ?? 'featured';
  const [gifts, cats, all] = await Promise.all([listProducts({ q, cat, speed, sort }), productCategories(), listProducts({})]);
  const keep = (over: Partial<ShopParams>) => {
    const p = new URLSearchParams(Object.entries({ q, cat, speed, sort: sort === 'featured' ? '' : sort, ...over }).filter(([, v]) => v) as [string, string][]);
    const qs = p.toString();
    return `${base}${qs ? `?${qs}` : ''}#gifts`;
  };
  const cover = all.find((g) => g.images.length)?.images[0];
  const total = all.length;
  const empty = total === 0;
  const filtering = !!(q || cat || speed);

  return (
    <>
      {admin && (
        <div className="wrap adminbar"><span>👑 You are signed in as admin</span>
          <span><Link href="/admin/gifts" className="chip">＋ Add a gift</Link><Link href="/admin/gift-orders" className="chip">🧾 Gift orders</Link><Link href="/admin" className="chip">Dashboard</Link></span></div>
      )}
      {hero && (
        <section className="wrap shero">
          <div className="shero-l"><span className="spark s1" aria-hidden="true">✦</span><span className="spark s2" aria-hidden="true">✦</span><span className="spark s3" aria-hidden="true">♥</span>
            <div className="eyebrow">Give more. Spread happiness.</div>
            <h1>Send a gift.<br /><em className="shimmer">Make their day.</em></h1>
            <p>Birthdays, anniversaries, apologies and small wins. Pick a gift, tell us where it is going, and we deliver it with your note.</p>
            <a href="#gifts" className="shero-go">Find their something special <Arrow /></a>
          </div>
          <div className="shero-r">
            <img src={cover ? `/api/img/${cover}` : '/model-1.png'} alt="" fetchPriority="high" className={cover ? '' : 'model'} />
            <span>Delivered with love, wherever they are.</span>
          </div>
        </section>
      )}

      {between}
      <section className="wrap shop" id="gifts">
        {hero ? <h2 className="shop-h">Something for someone special</h2> : <h1 className="shop-h">Shop gifts</h1>}
        <p className="sub">{total ? `${total} gift${total === 1 ? '' : 's'} to make their day.` : 'New gifts are on the way.'}</p>

        {!empty && <>
        <form className="ssearch" action={base} role="search">
          {cat && <input type="hidden" name="cat" value={cat} />}{speed && <input type="hidden" name="speed" value={speed} />}{sort !== 'featured' && <input type="hidden" name="sort" value={sort} />}
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" name="q" defaultValue={q} placeholder="Find a thoughtful gift" aria-label="Search gifts" enterKeyHint="search" />
        </form>

        {cats.length > 0 && (
          <nav className="scats" aria-label="Gift categories">
            <Link href={keep({ cat: '' })} className={!cat ? 'on' : ''} scroll={false}>All gifts</Link>
            {cats.map((c) => <Link key={c} href={keep({ cat: c })} className={cat === c ? 'on' : ''} scroll={false}>{catLabel(c)}</Link>)}
          </nav>
        )}

        <div className="sbar">
          <nav className="seg" aria-label="Delivery speed">
            <Link href={keep({ speed: '' })} className={!speed ? 'on' : ''} scroll={false}>Any delivery</Link>
            <Link href={keep({ speed: 'same' })} className={speed === 'same' ? 'on' : ''} scroll={false}>Same day</Link>
            <Link href={keep({ speed: 'days' })} className={speed === 'days' ? 'on' : ''} scroll={false}>24 hours – days</Link>
          </nav>
          <SortSelect base={base} value={sort} params={Object.fromEntries(Object.entries({ q, cat, speed }).filter(([, v]) => v))} />
        </div>
        </>}

        {gifts.length ? (
          <div className="pgrid">{gifts.map((g, i) => <ProductCard key={g.id} p={g} eager={i < 4} />)}</div>
        ) : empty ? (
          admin ? (
            <div className="shopempty">
              <div className="se-ic" aria-hidden="true">🎁</div>
              <h3>Your shop is empty</h3>
              <p>Add your first gift with photos, a price and a delivery fee. It shows here straight away with a Get Order button.</p>
              <Link href="/admin/gifts" className="btn big">＋ Add your first gift</Link>
              <ol><li>Open <b>Admin → Gift products</b></li><li>Tap <b>Add a new gift</b>, upload photos, set the price</li><li>Tap <b>Add gift to shop</b></li></ol>
            </div>
          ) : (
            <div className="shopempty">
              <div className="se-ic" aria-hidden="true">🎁</div>
              <h3>Beautiful gifts are coming soon</h3>
              <p>We are adding flowers, cakes, chocolates, jewelry and more. Want to send something today? Message us and we will help you choose.</p>
              <a href="https://wa.me/2349035206681?text=Hello%20Deedee%20Gifts%2C%20I%20want%20to%20send%20a%20gift." target="_blank" rel="noopener noreferrer" className="btn big wa-btn">💬 Order on WhatsApp</a>
            </div>
          )
        ) : (
          <div className="empty">Nothing matches that yet. <Link href={base + '#gifts'}>See all gifts</Link></div>
        )}
      </section>
    </>
  );
}
