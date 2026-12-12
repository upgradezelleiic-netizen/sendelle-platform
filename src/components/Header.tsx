'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { COUNTRIES, flag } from '@/lib/countries';
import { useCart } from './Providers';
import ThemeSwitcher from './ThemeSwitcher';

const MSG: [string, string?][] = [
  ['Prices in naira, delivery included'], ['Only gifts that can really reach them'], ['Track every gift from order to doorstep'],
  ['Schedule birthdays and anniversaries ahead'], ['Add a personal message to every gift'], ['Chat with us on WhatsApp', 'https://wa.me/2349035206681'],
];

export default function Header({ country, city, signedIn, admin }: { country: string; city: string; signedIn: boolean; admin: boolean }) {
  const router = useRouter();
  const { count } = useCart();
  const set = (c: string, ct: string) => { document.cookie = `dest=${encodeURIComponent(`${c}|${ct}`)};path=/;max-age=31536000;samesite=lax`; router.refresh(); };
  return (
    <header className="top">
      <div className="ticker"><div className="mq" tabIndex={0} aria-label="Deedee Gifts highlights"><div className="track">
        {[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>{MSG.map(([t, u]) => <span key={t}>{u ? <a href={u} target="_blank" rel="noopener noreferrer">{t}</a> : t}<i>✦</i></span>)}</span>)}
      </div></div><ThemeSwitcher /></div>
      <div className="wrap">
      <Link className="logoimg" href="/" aria-label="Deedee Gifts home"><img src="/logo.png" alt="Deedee Gifts" width={72} height={58} /></Link>
      <Link className="navl" href="/shop">Shop gifts</Link>
      <div className="dest">
      <label className="note" htmlFor="dc">Sending to</label>
      <select id="dc" className="sel" value={country} onChange={(e) => set(e.target.value, COUNTRIES[e.target.value].cities[0])}>
        {Object.entries(COUNTRIES).map(([k, v]) => <option key={k} value={k}>{flag(k)} {v.name}</option>)}
      </select>
      <select className="sel" aria-label="City" value={city} onChange={(e) => set(country, e.target.value)}>
        {COUNTRIES[country].cities.map((c) => <option key={c}>{c}</option>)}
      </select>
      </div>
      {signedIn ? <Link className="navl" href={admin ? '/admin' : '/account'}>{admin ? 'Admin' : 'My account'}</Link> : <><Link className="navl" href="/login">Sign in</Link><Link className="btn sm gold" href="/signup">Sign up</Link></>}
      <Link className="btn sm" href="/cart">Cart ({count})</Link>
    </div></header>
  );
}
