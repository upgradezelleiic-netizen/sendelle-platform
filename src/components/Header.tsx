'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import ThemeSwitcher from './ThemeSwitcher';

const Pin = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;

const Search = () => <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;

export type Tick = { text: string; url: string | null };

export default function Header({ signedIn, admin, ticker }: { signedIn: boolean; admin: boolean; ticker: Tick[] }) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  return (
    <header className="top">
      {ticker.length > 0 && <div className="annc"><div className="mq" tabIndex={0} aria-label="Deedee Gifts highlights"><div className="track">
        {[0, 1].map((k) => <span key={k} aria-hidden={k > 0}>{ticker.map((t, i) => <span key={i}>{t.url
          ? <a href={t.url} tabIndex={k > 0 ? -1 : undefined} {...(/^https?:/i.test(t.url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{t.text}</a>
          : t.text}<i>✦</i></span>)}</span>)}
      </div></div></div>}
      <div className="wrap hrow">
        <Link className="logoimg" href="/" aria-label="Deedee Gifts home"><img src="/logo.png" alt="Deedee Gifts" width={72} height={58} /></Link>
        <form className="hsearch desk" action="/shop" role="search"><Search /><input type="search" name="q" placeholder="Search for gifts..." aria-label="Search gifts" enterKeyHint="search" /></form>
        <nav className="hnav" aria-label="Main">
          <Link className="navl hide-sm" href="/shop">Shop gifts</Link>
          <button type="button" className="hsbtn" aria-label="Search gifts" aria-expanded={open} onClick={() => setOpen(!open)}><Search /></button>
          <Link className="navl navtrack" href="/track"><Pin /><span>Track<span className="hide-xs"> order</span></span></Link>
          <ThemeSwitcher />
          {signedIn
            ? <Link className="btn sm hbtn" href={admin ? '/admin' : '/account'}>{admin ? 'Admin' : 'My account'}</Link>
            : <><Link className="navl" href="/login">Sign in</Link><Link className="btn sm hbtn" href="/signup">Sign up</Link></>}
        </nav>
      </div>
      {open && <form className="hsbar wrap" action="/shop" role="search"><Search /><input ref={input} type="search" name="q" placeholder="Search for gifts..." aria-label="Search gifts" enterKeyHint="search" /><button className="btn sm">Search</button></form>}
    </header>
  );
}
