'use client';
import Link from 'next/link';
import ThemeSwitcher from './ThemeSwitcher';

const MSG: [string, string?][] = [
  ['Pay in naira by bank transfer'], ['Delivery fee shown upfront'], ['Track every gift from order to doorstep'],
  ['Same day delivery on selected gifts'], ['Add a love note to every gift'], ['Chat with us on WhatsApp', 'https://wa.me/2349035206681'],
];
const Pin = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;

export default function Header({ signedIn, admin }: { signedIn: boolean; admin: boolean }) {
  return (
    <header className="top">
      <div className="annc"><div className="mq" tabIndex={0} aria-label="Deedee Gifts highlights"><div className="track">
        {[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>{MSG.map(([t, u]) => <span key={t}>{u ? <a href={u} target="_blank" rel="noopener noreferrer">{t}</a> : t}<i>✦</i></span>)}</span>)}
      </div></div></div>
      <div className="wrap hrow">
        <Link className="logoimg" href="/" aria-label="Deedee Gifts home"><img src="/logo.png" alt="Deedee Gifts" width={72} height={58} /></Link>
        <nav className="hnav" aria-label="Main">
          <Link className="navl hide-sm" href="/shop">Shop gifts</Link>
          <Link className="navl navtrack" href="/track"><Pin /><span>Track<span className="hide-xs"> order</span></span></Link>
          <ThemeSwitcher />
          {signedIn
            ? <Link className="btn sm hbtn" href={admin ? '/admin' : '/account'}>{admin ? 'Admin' : 'My account'}</Link>
            : <><Link className="navl" href="/login">Sign in</Link><Link className="btn sm hbtn" href="/signup">Sign up</Link></>}
        </nav>
      </div>
    </header>
  );
}
