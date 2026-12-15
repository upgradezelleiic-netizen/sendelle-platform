import Link from 'next/link';
import StoreFront, { type ShopParams } from '@/components/StoreFront';
import { getUser } from '@/lib/auth';
import { listReviews } from '@/lib/store';
import { Categories, HappyBand, HappyCustomers, Occasions, TrustStrip, WhyUs } from '@/components/HomeSections';

export const dynamic = 'force-dynamic';

const FAQ: [string, string][] = [
  ['How do I pay?', 'Fill in the order form, transfer the total to our Access Bank account shown on the form, then upload the screenshot of your transfer before you place the order.'],
  ['When is my order confirmed?', 'As soon as we check your transfer. Your tracking page changes from "Waiting for admin to confirm payment" to "Payment confirmed", and then shows when it ships and is delivered.'],
  ['How do I track my order?', 'Tap "Track order" at the top of any page and enter your order number with the phone number or email you used. If you have an account, your orders are also in My account.'],
  ['Can I add a personal message?', 'Yes. Write it in the Love note box on the order form. It is printed on a card that goes with the gift.'],
  ['What if I need help?', 'Tap the green WhatsApp button on any page and text us. Include your order number so we can find it quickly.'],
];

export default async function Home({ searchParams }: { searchParams: Promise<ShopParams> }) {
  const sp = await searchParams;
  const [u, reviews] = await Promise.all([getUser(), listReviews()]);
  return (
    <main>
      <StoreFront sp={sp} base="/" hero admin={u?.role === 'admin'} between={<><TrustStrip /><Categories /></>} />
      <Occasions />
      <HappyCustomers reviews={reviews} />
      <div className="wrap">
        <section className="sec" id="how"><h2>How it works</h2>
          <div className="steps">
            <div className="step"><h3>Pick a gift</h3><p>Tap Get Order on any gift. The price and delivery fee are shown upfront.</p></div>
            <div className="step"><h3>Tell us where</h3><p>Add the recipient's details, delivery address and a love note for the card.</p></div>
            <div className="step"><h3>Pay by transfer</h3><p>Send the total to our Access Bank account and upload your transfer screenshot.</p></div>
            <div className="step"><h3>We confirm and deliver</h3><p>We confirm your payment, prepare the gift and deliver it. Track every step.</p></div>
          </div>
        </section>
      </div>
      <WhyUs />
      <HappyBand />
      <div className="wrap">
        <section className="sec" id="faq"><h2>Questions</h2>{FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
      </div>
    </main>
  );
}
