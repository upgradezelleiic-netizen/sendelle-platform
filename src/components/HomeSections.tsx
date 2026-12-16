import Link from 'next/link';
import { CATEGORIES } from '@/lib/categories';
import { WHATSAPP, type Review } from '@/lib/store';

const OCCASIONS: [string, string, string][] = [
  ['Birthday', '🎂', 'food'], ['Anniversary', '💞', 'flowers'], ["Valentine's Day", '💝', 'valentine-women'], ['Just because', '🌸', 'flowers'],
  ["I'm sorry", '🥺', 'letters'], ['Graduation', '🎓', 'books'], ['New baby', '🍼', 'more'], ['Get well soon', '🌼', 'food'],
  ['Thank you', '🙏', 'custom'], ["Mother's Day", '👩‍👧', 'flowers'], ["Father's Day", '👔', 'fashion'], ['Wedding', '💍', 'jewelry'],
];
const TRUST: [string, string, string][] = [
  ['₦', 'Pay in naira', 'Simple bank transfer'], ['🚚', 'Delivery fee upfront', 'No surprises at checkout'],
  ['📍', 'Track every step', 'From placed to delivered'], ['💌', 'Love note card', 'Your words, printed'],
];

export function TrustStrip() {
  return <section className="wrap tstrip" aria-label="Why order with us">{TRUST.map(([i, t, s]) => <div key={t}><span className="ti" aria-hidden="true">{i}</span><span><b>{t}</b><small>{s}</small></span></div>)}</section>;
}

export function Categories() {
  return (
    <section className="wrap sec hcats"><div className="sechead"><div><h2>Shop by category</h2><p className="sub">Something for every kind of love.</p></div><Link className="btn sm" href="/shop">All gifts</Link></div>
      <div className="cats">{CATEGORIES.map((c, i) => (
        <Link key={c.id} href={`/shop?cat=${c.id}#gifts`} className={'cat c' + (i % 6)}><span className="ic" aria-hidden="true">{c.emoji}</span><b>{c.label}</b><small>{c.examples}</small></Link>
      ))}</div>
    </section>
  );
}

export function Occasions() {
  return (
    <section className="wrap sec"><h2>Gifts for every occasion</h2><p className="sub">Big days, small wins, and every “I’m thinking of you”.</p>
      <div className="occmq" aria-label="Occasions">
        <div className="occtrack">{[0, 1].map((k) => (
          <div className="occ" key={k} aria-hidden={k === 1}>{OCCASIONS.map(([l, e, c]) => <Link key={l} href={`/shop?cat=${c}#gifts`} tabIndex={k === 1 ? -1 : undefined}><span aria-hidden="true">{e}</span>{l}</Link>)}</div>
        ))}</div>
      </div>
    </section>
  );
}

const Stars = ({ n }: { n: number }) => <span className="stars" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}<span aria-hidden="true">{'★'.repeat(5 - n)}</span></span>;

/** Real reviews added by the admin. Until there are some, an honest invitation instead. */
export function HappyCustomers({ reviews }: { reviews: Review[] }) {
  const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hello Deedee Gifts, I want to share how my gift went!')}`;
  return (
    <section className="wrap sec happy"><h2>Made someone happy 💛</h2>
      {reviews.length ? <>
        <p className="sub">Real words from people who sent and received our gifts.</p>
        <div className="rvrow">{reviews.map((r) => (
          <figure key={r.id} className="rvcard">
            {r.image && <img src={`/api/img/${r.image}`} alt="" loading="lazy" />}
            <Stars n={r.rating} />
            <blockquote>“{r.text}”</blockquote>
            <figcaption><span className="rvavatar sm" aria-hidden="true">{r.name.charAt(0).toUpperCase()}</span><span><b>{r.name}</b>{r.city && <small>{r.city}</small>}</span></figcaption>
          </figure>
        ))}</div>
      </> : (
        <div className="happyinvite">
          <div className="hearts" aria-hidden="true"><span>💝</span><span>🎁</span><span>💐</span></div>
          <h3>Your happy moment could be next</h3>
          <p>Every gift we deliver comes with a smile. After your gift arrives, send us a photo or a few words on WhatsApp and we will share the love here.</p>
          <div className="cta center"><Link className="btn" href="/shop">Send a gift</Link><a className="btn ghost2" href={wa} target="_blank" rel="noopener noreferrer">Share your moment</a></div>
        </div>
      )}
    </section>
  );
}

export function WhyUs() {
  return (
    <section className="wrap sec"><h2>Why people choose Deedee Gifts</h2>
      <div className="why">
        <div><span className="e">💸</span><b>Clear prices in naira</b><p>The gift price and delivery fee are shown before you order. You pay exactly the total you see.</p></div>
        <div><span className="e">🔒</span><b>Payment checked by a person</b><p>We confirm every transfer by hand before your gift is prepared, and tell you on your tracking page.</p></div>
        <div><span className="e">📍</span><b>Live order tracking</b><p>Follow your gift from order placed to payment confirmed, shipped and delivered.</p></div>
        <div><span className="e">💌</span><b>A personal touch</b><p>Add a love note and we print it on a card that goes with the gift.</p></div>
        <div><span className="e">⚡</span><b>Same day on selected gifts</b><p>Look for the Same day badge when you need it there today.</p></div>
        <div><span className="e">💬</span><b>Real help on WhatsApp</b><p>Text us any time with your order number and a real person will help.</p></div>
      </div>
    </section>
  );
}

export function HappyBand() {
  return (
    <section className="wrap"><div className="band band2 hband">
      <div><div className="eyebrow">Make someone happy today</div><h2>A small gift can make a big day</h2>
        <p>Pick a gift, add your note, and we deliver the smile for you.</p>
        <div className="cta"><Link className="btn gold" href="/shop">Shop gifts</Link><Link className="btn ghost" href="/track">Track an order</Link></div></div>
      <img src="/model-2.png" alt="" width={760} height={709} loading="lazy" />
    </div></section>
  );
}
