'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { COUNTRIES } from '@/lib/countries';
import { useCart } from './Providers';

export default function Header({ country, city, signedIn, admin }: { country: string; city: string; signedIn: boolean; admin: boolean }) {
  const router = useRouter();
  const { count } = useCart();
  const set = (c: string, ct: string) => { document.cookie = `dest=${encodeURIComponent(`${c}|${ct}`)};path=/;max-age=31536000;samesite=lax`; router.refresh(); };
  return (
    <header className="top"><div className="wrap">
      <Link className="logo" href="/">Sendelle.</Link>
      <Link href="/shop">Shop gifts</Link>
      <label className="note" htmlFor="dc">Sending to</label>
      <select id="dc" className="sel" value={country} onChange={(e) => set(e.target.value, COUNTRIES[e.target.value].cities[0])}>
        {Object.entries(COUNTRIES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
      </select>
      <select className="sel" aria-label="City" value={city} onChange={(e) => set(country, e.target.value)}>
        {COUNTRIES[country].cities.map((c) => <option key={c}>{c}</option>)}
      </select>
      {signedIn ? <Link href={admin ? '/admin' : '/account'}>{admin ? 'Admin' : 'My account'}</Link> : <Link href="/login">Sign in</Link>}
      <Link className="btn sm" href="/cart">Cart ({count})</Link>
    </div></header>
  );
}
