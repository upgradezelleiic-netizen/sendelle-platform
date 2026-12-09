import { createHmac, timingSafeEqual } from 'node:crypto';

const BASE = 'https://api.paystack.co';
const headers = () => ({ Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' });

export async function initializeTransaction(p: { email: string; amountKobo: number; reference: string; callbackUrl: string; metadata: Record<string, unknown> }) {
  const res = await fetch(`${BASE}/transaction/initialize`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ email: p.email, amount: p.amountKobo, currency: 'NGN', reference: p.reference, callback_url: p.callbackUrl, metadata: p.metadata }),
  });
  const j = await res.json();
  if (!res.ok || !j.status) throw new Error(`Paystack initialize failed: ${j.message ?? res.status}`);
  return j.data as { authorization_url: string; access_code: string; reference: string };
}

/** Always confirm with Paystack's API. The webhook body alone is not proof of payment. */
export async function verifyTransaction(reference: string) {
  const res = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, { headers: headers(), cache: 'no-store' });
  const j = await res.json();
  if (!res.ok || !j.status) throw new Error(`Paystack verify failed: ${j.message ?? res.status}`);
  return j.data as { status: string; amount: number; currency: string; reference: string; channel: string; id: number };
}

export function validSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!).update(rawBody).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** NGN supplier payouts via Paystack Transfers. Foreign suppliers use Wise or a manual batch (see payouts.ts). */
export async function createTransferRecipient(p: { name: string; accountNumber: string; bankCode: string }) {
  const res = await fetch(`${BASE}/transferrecipient`, { method: 'POST', headers: headers(), body: JSON.stringify({ type: 'nuban', name: p.name, account_number: p.accountNumber, bank_code: p.bankCode, currency: 'NGN' }) });
  const j = await res.json();
  if (!j.status) throw new Error(j.message);
  return j.data.recipient_code as string;
}
export async function transfer(p: { amountKobo: number; recipient: string; reference: string; reason: string }) {
  const res = await fetch(`${BASE}/transfer`, { method: 'POST', headers: headers(), body: JSON.stringify({ source: 'balance', amount: p.amountKobo, recipient: p.recipient, reference: p.reference, reason: p.reason }) });
  const j = await res.json();
  if (!j.status) throw new Error(j.message);
  return j.data as { transfer_code: string; status: string };
}
