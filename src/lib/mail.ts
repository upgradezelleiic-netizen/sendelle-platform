import 'server-only';
import { slotLabel } from './giftprice';
import { choiceText, type StoreOrder } from './store';

/**
 * Emails go out through Resend (resend.com). Nothing is sent until RESEND_API_KEY is set in Vercel,
 * so the shop keeps working without it.
 *   RESEND_API_KEY      your Resend API key
 *   MAIL_FROM           e.g. "Deedee Gifts <orders@deedeegifts.store>" (needs the domain verified in Resend)
 *   ADMIN_ALERT_EMAILS  who gets new-order alerts, comma separated (default: the owner email)
 */
const SITE = 'https://www.deedeegifts.store';
const FROM = () => process.env.MAIL_FROM || 'Deedee Gifts <onboarding@resend.dev>';
const ADMINS = () => (process.env.ADMIN_ALERT_EMAILS || 'divinefearless4@gmail.com').split(',').map((s) => s.trim()).filter(Boolean);
export const mailReady = () => !!process.env.RESEND_API_KEY;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const ngn = (k: number) => '₦' + (k / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function send(to: string[], subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to.length) return false;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM(), to, subject, html }),
    });
    if (!r.ok) console.error('email failed', r.status, (await r.text()).slice(0, 300));
    return r.ok;
  } catch (e) {
    console.error('email failed', e);
    return false;
  } finally { clearTimeout(t); }
}

const shell = (title: string, body: string, button?: [string, string]) => `<!doctype html><html><body style="margin:0;background:#f6f1fc;font-family:Arial,Helvetica,sans-serif;color:#1f0f33">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="text-align:center;margin-bottom:16px"><img src="${SITE}/logo.png" alt="Deedee Gifts" width="90" style="height:auto"></div>
<div style="background:#fff;border-radius:18px;padding:24px;border:1px solid #e8dcf7">
<h1 style="font-size:22px;margin:0 0 12px">${title}</h1>${body}
${button ? `<p style="margin:22px 0 4px"><a href="${button[1]}" style="display:inline-block;background:#6a14c4;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:12px">${button[0]}</a></p>` : ''}
</div><p style="text-align:center;color:#6c5b86;font-size:12px;margin-top:16px">Deedee Gifts · Give More. Spread Happiness. · <a href="${SITE}" style="color:#6c5b86">deedeegifts.store</a></p>
</div></body></html>`;

function summary(o: StoreOrder) {
  const row = (a: string, b: string, bold = false) => `<tr><td style="padding:6px 0;color:#6c5b86">${a}</td><td style="padding:6px 0;text-align:right;${bold ? 'font-weight:bold;font-size:17px' : ''}">${b}</td></tr>`;
  const choice = choiceText(o);
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">
${row(esc(`${o.productName}${choice ? ` (${choice})` : ''} × ${o.qty}`), ngn(o.unitKobo * o.qty))}
${o.addons.map((a) => row(esc(`+ ${a.name}`), ngn(a.priceKobo))).join('')}
${o.discountKobo ? row(esc(`Coupon ${o.couponCode ?? ''}`), '−' + ngn(o.discountKobo)) : ''}
${row(`Delivery${o.zoneName ? ` (${esc(o.zoneName)})` : ''}`, ngn(o.deliveryKobo))}
${row('Total', ngn(o.totalKobo), true)}</table>
<p style="font-size:14px;color:#6c5b86;margin:14px 0 0">To <b style="color:#1f0f33">${esc(o.recipientName)}</b>, ${esc([o.city, o.state, o.country].filter(Boolean).join(', '))}${o.deliverOn ? ` · ${esc(o.deliverOn)}` : ''} · ${esc(slotLabel(o.timeSlot))}${o.anonymous ? ' · sent anonymously' : ''}</p>`;
}
const trackUrl = (o: StoreOrder) => `${SITE}/track/${o.number}?k=${o.accessKey}`;

/** To you (the admin) the moment an order comes in. */
export function alertNewOrder(o: StoreOrder) {
  const who = o.resellerId ? `🤝 ${esc(o.resellerName ?? 'Reseller')} (paid from wallet)` : `${esc(o.senderName)} · ${esc(o.senderPhone)}`;
  return send(ADMINS(), `🎁 New order ${o.number} · ${ngn(o.totalKobo)}`, shell(`New order ${o.number}`,
    `<p style="margin:0 0 14px">${who}</p>${summary(o)}${o.walletPaid ? '' : '<p style="margin:14px 0 0">Check the payment screenshot and approve it.</p>'}`,
    ['Open in your dashboard', `${SITE}/admin/gift-orders?s=all&q=${o.number}`]));
}

/** To the customer right after they order. */
export function sendReceipt(o: StoreOrder) {
  if (o.resellerId) return Promise.resolve(false);
  return send([o.senderEmail], `We got your order ${o.number} 🎁`, shell(`Thank you, ${esc(o.senderName.split(' ')[0])}!`,
    `<p style="margin:0 0 14px">We received your order and payment screenshot. We are checking your payment now, and you will get an email when it is confirmed.</p>${summary(o)}`,
    ['Track your order', trackUrl(o)]));
}

const STATUS_MAIL: Partial<Record<StoreOrder['status'], [string, string]>> = {
  confirmed: ['Payment confirmed ✓', 'Your payment is confirmed and we are preparing your gift.'],
  shipped: ['Your gift is on the way 🚚', 'Your gift has left us and is on its way.'],
  delivered: ['Delivered 🎉', 'Your gift has been delivered. Thank you for choosing Deedee Gifts!'],
  rejected: ['We could not confirm your payment', 'We could not find your transfer. Please message us on WhatsApp so we can sort it out.'],
};

/** To the customer each time you move their order along. */
export function sendStatus(o: StoreOrder) {
  const m = STATUS_MAIL[o.status];
  if (!m) return Promise.resolve(false);
  const photo = o.status === 'delivered' && o.deliveryPhoto ? `<p style="margin:14px 0 0"><img src="${SITE}/api/img/${o.deliveryPhoto}" alt="Your gift being delivered" style="width:100%;border-radius:14px"></p>` : '';
  const note = o.adminNote ? `<p style="margin:12px 0 0;padding:12px;border-radius:12px;background:#fdf1c8"><b>Message from us:</b> ${esc(o.adminNote)}</p>` : '';
  const ask = o.status === 'delivered' && !o.resellerId ? '<p style="margin:14px 0 0">How was it? You can rate your gift from your tracking page.</p>' : '';
  return send([o.senderEmail], `${m[0]} · order ${o.number}`, shell(m[0], `<p style="margin:0 0 14px">${m[1]}</p>${note}${photo}${ask}<div style="margin-top:16px">${summary(o)}</div>`,
    [o.status === 'delivered' && !o.resellerId ? 'See photo & rate your gift' : 'Track your order', trackUrl(o)]));
}
