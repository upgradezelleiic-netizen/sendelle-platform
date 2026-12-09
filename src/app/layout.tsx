import type { Metadata } from 'next';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import WhatsApp from '@/components/WhatsApp';
import { getDest } from '@/lib/dest';
import { getUser } from '@/lib/auth';
import './globals.css';

export const metadata: Metadata = { title: 'Sendelle: Gifts Without Borders', description: 'Send gifts to the people you love anywhere in the world. Prices in Nigerian naira.' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const d = await getDest();
  const u = await getUser();
  return (
    <html lang="en"><head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet" />
    </head><body>
      <Providers><Header country={d.country} city={d.city} signedIn={!!u} admin={u?.role === 'admin'} />{children}
        <footer><div className="wrap">Sendelle. Prices are in Nigerian naira (NGN) and include delivery to your chosen city. Gifts shown can be delivered to the destination you picked.</div></footer>
        <WhatsApp />
      </Providers>
    </body></html>
  );
}
