import 'server-only';
import { query } from './server';

export const STAGES = ['Order placed', 'Payment confirmed', 'Sent to our delivery partner', 'Being prepared', 'Dispatched', 'Out for delivery', 'Delivered'];

export interface OrderView {
  id: string; number: string; status: string; totalKobo: number; city: string; country: string; method: string; createdAt: string; deliverOn: string | null;
  recipient: { name?: string; address?: string }; items: { name: string; qty: number }[]; events: { stage: number; note: string | null; at: string }[]; stage: number;
}

export async function loadOrders(where: string, params: unknown[]): Promise<OrderView[]> {
  const rows = await query(
    `select o.*, coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty)) from order_items i where i.order_id = o.id), '[]') items,
            coalesce((select jsonb_agg(jsonb_build_object('stage', e.stage, 'note', e.note, 'at', e.at) order by e.at) from order_events e where e.order_id = o.id), '[]') events
     from orders o where ${where} order by o.created_at desc limit 200`, params);
  return rows.map((o) => ({
    id: o.id, number: o.number, status: o.status, totalKobo: Number(o.total_kobo), city: o.city, country: o.country_code, method: o.method,
    createdAt: o.created_at, deliverOn: o.deliver_on, recipient: o.recipient, items: o.items, events: o.events,
    stage: o.events.reduce((m: number, e: any) => Math.max(m, e.stage), -1),
  }));
}
