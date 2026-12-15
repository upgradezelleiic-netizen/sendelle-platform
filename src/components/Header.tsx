'use client';
import Link from 'next/link';
import ThemeSwitcher from './ThemeSwitcher';

const MSG: [string, string?][] = [
  ['Pay in naira by bank transfer'], ['Delivery fee shown upfront'], ['Track every gift from order to doorstep'],
  ['Same day delivery on selected gifts'], ['Add a love note to every gift'], ['Chat with us on WhatsApp', 'https://wa.me/2349035206681'],
];

export default function Header({ signedIn, admin }: { signedIn: boolean; admin: boolean }) {
  return (
    <header className="top">
      <div className="ticker"><div className="mq" tabIndex={0} aria-label="Deedee Gifts highlights"><div className="track">
        {[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>{MSG.map(([t, u]) => <span key={t}>{u ? <a href={u} target="_blank" rel="noopener noreferrer">{t}</a> : t}<i>✦</i></span>)}</span>)}
      </div></div><ThemeSwitcher /></div>
      <div className="wrap">
      <Link className="logoimg" href="/" aria-label="Deedee Gifts home"><img src="/logo.png" alt="Deedee Gifts" width={72} height={58} /></Link>
      <nav className="hnav" aria-label="Main">
        <Link className="navl hide-sm" href="/shop">Shop gifts</Link>
        <Link className="navl" href="/track">Track order</Link>
        {signedIn ? <Link className="btn sm" href={admin ? '/admin' : '/account'}>{admin ? 'Admin' : 'My account'}</Link> : <><Link className="navl" href="/login">Sign in</Link><Link className="btn sm gold" href="/signup">Sign up</Link></>}
      </nav>
    </div></header>
  );
}
