import type { Metadata } from 'next';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import WhatsApp from '@/components/WhatsApp';
import { getDest } from '@/lib/dest';
import { getUser } from '@/lib/auth';
import './globals.css';

export const metadata: Metadata = { title: 'Deedee Gifts: Give More. Spread Happiness.', description: 'Send gifts to the people you love anywhere in the world. Prices in Nigerian naira.' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const d = await getDest();
  const u = await getUser();
  return (
    <html lang="en" suppressHydrationWarning><head>
      <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('sn_theme');if(t)document.documentElement.dataset.theme=t}catch(e){}" }} />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet" />
    </head><body>
      <Providers><Header country={d.country} city={d.city} signedIn={!!u} admin={u?.role === 'admin'} />{children}
        <footer><div className="wrap fgrid">
          <div><img className="flogo" src="/logo-tagline.png" alt="Deedee Gifts. Give More. Spread Happiness." /><p>Send something wonderful to the people you love, anywhere we deliver. You pay in naira.</p></div>
          <div><b>Shop</b><a href="/shop">All gifts</a><a href="/shop?cat=flowers">Flowers</a><a href="/shop?cat=food">Food and Drinks</a><a href="/shop?cat=custom">Customized Gifts</a></div>
          <div><b>Your account</b><a href="/account">Orders &amp; tracking</a><a href="/account?tab=dates">Important dates</a><a href="/signup">Create an account</a></div>
          <div><b>Help</b><a href="https://wa.me/2349035206681" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a><a href="/#how">How it works</a><a href="/#faq">Questions</a></div>
        </div><div className="wrap fine">Prices are in Nigerian naira (NGN) and include delivery to your chosen city. We only show gifts that can be delivered to the destination you pick.</div></footer>
        <WhatsApp />
      </Providers>
    </body></html>
  );
}
