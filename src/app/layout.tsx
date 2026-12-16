import type { Metadata } from 'next';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import WhatsApp from '@/components/WhatsApp';
import Effects from '@/components/Effects';
import { getUser } from '@/lib/auth';
import { listTicker, liveAnnouncements, type Audience } from '@/lib/announce';
import { getReseller } from '@/lib/resellers';
import AnnouncementPopup from '@/components/AnnouncementPopup';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.deedeegifts.store'),
  title: 'Deedee Gifts: Give More. Spread Happiness.',
  description: 'Send gifts to the people you love. Flowers, cakes, chocolates, jewelry and customized gifts. Pay in naira by bank transfer and track your order.',
  openGraph: { type: 'website', siteName: 'Deedee Gifts', url: '/', title: 'Deedee Gifts: Give More. Spread Happiness.',
    description: 'Send a gift. Make their day. Pay in naira and track every step.', images: [{ url: '/logo-tagline.png', width: 420, height: 407, alt: 'Deedee Gifts' }] },
  twitter: { card: 'summary', title: 'Deedee Gifts', description: 'Send a gift. Make their day.', images: ['/logo-tagline.png'] },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  const rs = u ? await getReseller(u.id).catch(() => null) : null;
  const aud: Audience[] = ['everyone', ...(u ? ['customers' as const] : []), ...(rs?.status === 'approved' ? ['resellers' as const] : [])];
  const [ticker, anns] = await Promise.all([listTicker(), liveAnnouncements(aud)]);
  const pop = anns[0] ?? null;
  return (
    <html lang="en" suppressHydrationWarning><head>
      <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('sn_theme');if(t)document.documentElement.dataset.theme=t}catch(e){}" }} />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet" />
    </head><body>
      <div className="sprog" aria-hidden="true" /><Effects />
      <Providers><Header signedIn={!!u} admin={u?.role === 'admin'} ticker={ticker.map((t) => ({ text: t.text, url: t.url }))} />{children}
        <footer><div className="wrap fgrid">
          <div><img className="flogo" src="/logo-tagline.png" alt="Deedee Gifts. Give More. Spread Happiness." /><p>Send something wonderful to the people you love. Pay in naira by bank transfer and track every step.</p></div>
          <div><b>Shop</b><a href="/shop">All gifts</a><a href="/shop?speed=same">Same day gifts</a><a href="/shop?cat=flowers">Flowers</a><a href="/shop?cat=food">Food and Drinks</a></div>
          <div><b>Your account</b><a href="/track">Track an order</a><a href="/account">My account</a><a href="/signup">Create an account</a></div>
          <div><b>Help</b><a href="https://wa.me/2349035206681" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a><a href="/#how">How it works</a><a href="/reseller">Become a reseller</a><a href="/reseller/docs">Reseller API</a><a href="/#faq">Questions</a></div>
        </div><div className="wrap fine">Prices are in Nigerian naira (NGN). The delivery fee is shown on every gift and added to your total before you pay.</div></footer>
        <WhatsApp />
        <AnnouncementPopup a={pop && { id: pop.id, updatedAt: String(pop.updatedAt), title: pop.title, body: pop.body, image: pop.image, buttonText: pop.buttonText, buttonUrl: pop.buttonUrl }} />
      </Providers>
    </body></html>
  );
}
