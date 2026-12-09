import Link from 'next/link';
import { listDeliverable } from '@/lib/catalog';
import { getDest } from '@/lib/dest';
import { COUNTRIES } from '@/lib/countries';
import { CAT_STYLE } from '@/lib/ui';
import GiftCard from '@/components/GiftCard';

const FLAG: Record<string, string> = { NG: '🇳🇬', GB: '🇬🇧', US: '🇺🇸', CA: '🇨🇦', AE: '🇦🇪' };
const CATS: [string, string, string][] = [
  ['flowers', 'Flowers', '💐'], ['cakes', 'Cakes', '🎂'], ['chocolates', 'Chocolates', '🍫'], ['hampers', 'Hampers', '🧺'], ['beauty', 'Beauty', '💄'], ['jewelry', 'Jewelry', '💍'],
  ['custom', 'Personalised', '✨'], ['plush', 'Teddies', '🧸'], ['balloons', 'Balloons', '🎈'], ['baby', 'Baby', '🍼'], ['home', 'Home', '🕯️'],
];
const OCC: [string, string, string][] = [
  ['Birthday', '🎉', 'cakes'], ['Anniversary', '❤️', 'flowers'], ["Valentine's Day", '💝', 'chocolates'], ["Mother's Day", '🌷', 'flowers'],
  ['Graduation', '🎓', 'hampers'], ['New baby', '👶', 'baby'], ['Get well', '🌼', 'hampers'], ['Thank you', '🙏', 'chocolates'],
];
const FAQ: [string, string][] = [
  ['Why can I only see some gifts?', 'We only show gifts that a local partner can really deliver to the country and city you picked. If something is on screen, it can reach them, and the price shown includes delivery to that city.'],
  ['Do I pay in naira?', 'Yes. Every price and every charge is in Nigerian naira, and the total is shown before you pay. International cards are also accepted and are charged in naira too.'],
  ['How do I know my gift arrived?', 'Each order has a tracking page that moves from placed to delivered. Create a free account and you can see all your orders and their progress in one place.'],
  ['Can I schedule a gift for a future date?', 'Yes. Pick the delivery date at checkout, and save birthdays and anniversaries in your account so you are reminded in good time.'],
  ['Can I add a personal message?', 'Yes. Write your message at checkout and it goes with the gift. You can send it anonymously if you want it to be a surprise.'],
  ['What if I need help?', 'Tap the green WhatsApp button on any page and chat with us directly.'],
];

export default async function Home() {
  const d = await getDest();
  const gifts = (await listDeliverable(d.country, d.city)).slice(0, 8);
  const country = COUNTRIES[d.country].name;
  return (
    <>
      <section className="hero2"><div className="wrap">
        <div>
          <div className="eyebrow">Gifts without borders</div>
          <h1>Send love to anyone, <em>anywhere</em>.</h1>
          <p className="lead">Choose a gift, pick the city, and a trusted local partner delivers it with your message. You pay in naira, and you only ever see gifts that can really reach them.</p>
          <div className="cta"><Link className="btn gold" href="/shop">Shop gifts for {d.city}</Link><Link className="btn ghost" href="#how">How it works</Link></div>
          <ul className="trust"><li>Prices in naira</li><li>Delivery price shown upfront</li><li>Track every step</li><li>Schedule ahead</li></ul>
        </div>
        <form className="finder" action="/shop" aria-label="Gift finder">
          <h2>Find the perfect gift</h2><p>Sending to {d.city}, {country}. Change it at the top of the page.</p>
          <label className="fld">What kind of gift?<select name="cat" defaultValue=""><option value="">Anything</option>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="fld">Your budget<select name="budget" defaultValue=""><option value="">Any budget</option><option value="30000">Up to ₦30,000</option><option value="60000">Up to ₦60,000</option><option value="100000">Up to ₦100,000</option><option value="200000">Up to ₦200,000</option></select></label>
          <button className="btn" style={{ width: '100%', marginTop: 16 }}>Show me gifts</button>
        </form>
      </div></section>

      <main className="wrap">
        <section className="sec"><h2>We deliver to</h2><p className="sub">More cities are added all the time.</p>
          <div className="countries">{Object.entries(COUNTRIES).map(([k, c]) => <div className="country" key={k}><span className="f">{FLAG[k]}</span><div><b>{c.name}</b><small>{c.cities.slice(0, 3).join(', ')}{c.cities.length > 3 ? ' and more' : ''}</small></div></div>)}</div></section>

        <section className="sec"><h2>Shop by category</h2>
          <div className="cats">{CATS.map(([k, l, e]) => { const [a, b] = CAT_STYLE[k] ?? ['#5e1527', '#2f0912']; return <Link key={k} href={`/shop?cat=${k}`} className="cat" style={{ background: `linear-gradient(140deg,${a},${b})` }}><span className="ic" aria-hidden="true">{e}</span><b>{l}</b><small>Shop now</small></Link>; })}</div></section>

        <section className="sec"><h2>Gifts for every occasion</h2>
          <div className="occ">{OCC.map(([l, e, c]) => <Link key={l} href={`/shop?cat=${c}`}><span aria-hidden="true">{e}</span>{l}</Link>)}</div></section>

        <section className="sec"><div className="sechead"><div><h2>Ready to send to {d.city}</h2><p className="sub">Every gift here can be delivered to {d.city}, {country}.</p></div>{gifts.length > 0 && <Link className="btn sm" href="/shop">See all</Link>}</div>
          {gifts.length ? <div className="grid">{gifts.map((g) => <GiftCard key={g.offerId} g={g} />)}</div> : (
            <div className="soon"><div><b>We are stocking {d.city} right now.</b><p className="note" style={{ margin: '4px 0 0' }}>Try another city at the top, or tell us what you would love to send and we will help you directly.</p></div>
              <a className="btn" href="https://wa.me/2349035206681?text=Hello%20Sendelle%2C%20I%20want%20to%20send%20a%20gift" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a></div>)}</section>

        <section className="sec" id="how"><h2>How it works</h2>
          <div className="steps">
            <div className="step"><h3>Pick where it is going</h3><p>Choose the country and city. We show only gifts that can be delivered there.</p></div>
            <div className="step"><h3>Choose a gift</h3><p>Browse by category or occasion. The price you see already includes delivery.</p></div>
            <div className="step"><h3>Add your message</h3><p>Write a note, pick a delivery date, and pay securely in naira.</p></div>
            <div className="step"><h3>We deliver and you track</h3><p>A local partner delivers it. Watch every step from your account.</p></div>
          </div></section>

        <section className="sec"><h2>Why people choose Sendelle</h2>
          <div className="why">
            <div><span className="e">✅</span><b>Honest availability</b><p>No gift is shown for a place we cannot deliver to.</p></div>
            <div><span className="e">₦</span><b>Naira first</b><p>See prices and pay in naira. No surprise exchange rates at checkout.</p></div>
            <div><span className="e">📍</span><b>Live tracking</b><p>Know when your gift is prepared, dispatched and delivered.</p></div>
            <div><span className="e">🗓️</span><b>Never miss a date</b><p>Save birthdays and anniversaries and schedule gifts ahead.</p></div>
            <div><span className="e">💌</span><b>Personal touch</b><p>Add a message, or send it as a surprise.</p></div>
            <div><span className="e">💬</span><b>Real help</b><p>Chat with us on WhatsApp whenever you need.</p></div>
          </div></section>

        <section className="band"><h2>Never forget an important date again</h2><p>Create a free account to save birthdays and anniversaries, keep your recipients' addresses, and track every gift you send.</p>
          <div className="cta"><Link className="btn gold" href="/signup">Create free account</Link><Link className="btn ghost" href="/shop">Start shopping</Link></div></section>

        <section className="sec" id="faq"><h2>Questions</h2>{FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
      </main>
    </>
  );
}
