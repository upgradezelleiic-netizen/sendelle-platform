import { NextResponse } from 'next/server';
import { getOrderByNumber, samePhone } from '@/lib/store';

/** Checks order number + phone/email, then opens the order with its private key. Same answer for "no such order" and "wrong contact". */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const n = (url.searchParams.get('n') ?? '').trim().toUpperCase().slice(0, 20);
  const c = (url.searchParams.get('c') ?? '').trim().slice(0, 160);
  const o = n && c ? await getOrderByNumber(n) : null;
  const ok = !!o && (o.senderEmail.toLowerCase() === c.toLowerCase() || samePhone(o.senderPhone, c) || samePhone(o.recipientPhone, c));
  const to = ok ? `/track/${o!.number}?k=${o!.accessKey}` : `/track?${new URLSearchParams({ n, c, miss: '1' })}`;
  return NextResponse.redirect(new URL(to, url.origin), 303);
}
