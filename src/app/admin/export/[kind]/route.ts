import { NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { query } from '@/lib/server';

const csv = (rows: (string | number | null)[][]) => rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');

export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const u = await getUser();
  if (u?.role !== 'admin') return new NextResponse('forbidden', { status: 403 });
  const { kind } = await params; let rows: (string | number | null)[][];
  if (kind === 'orders') {
    const d = await query("select number, status, created_at, email, city, country_code, method, total_kobo from orders order by created_at desc");
    rows = [['order', 'status', 'date', 'email', 'city', 'country', 'method', 'total_ngn'], ...d.map((r) => [r.number, r.status, new Date(r.created_at).toISOString(), r.email, r.city, r.country_code, r.method, Number(r.total_kobo) / 100])];
  } else if (kind === 'customers') {
    const d = await query("select p.email, p.full_name, p.phone, p.role, p.created_at, count(o.id)::int n from profiles p left join orders o on o.customer_id = p.id where p.email is not null group by p.id order by p.created_at desc");
    rows = [['email', 'name', 'phone', 'role', 'joined', 'orders'], ...d.map((r) => [r.email, r.full_name, r.phone, r.role, new Date(r.created_at).toISOString(), r.n])];
  } else if (kind === 'payouts') {
    const d = await query("select p.id, s.name, p.method, p.currency, p.amount_minor from supplier_payouts p join suppliers s on s.id = p.supplier_id where p.status <> 'paid' order by p.created_at");
    rows = [['payout_id', 'supplier', 'method', 'currency', 'amount'], ...d.map((r) => [r.id, r.name, r.method, String(r.currency).trim(), (Number(r.amount_minor) / 100).toFixed(2)])];
  } else return new NextResponse('not found', { status: 404 });
  return new NextResponse(csv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
