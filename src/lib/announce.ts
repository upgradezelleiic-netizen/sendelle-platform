import 'server-only';
import { query } from './server';
import { ensureStore, hasDb } from './store';

export interface TickerMsg { id: string; text: string; url: string | null; position: number; active: boolean }
export type Audience = 'everyone' | 'customers' | 'resellers';
export interface Announcement {
  id: string; title: string; body: string; image: string | null; buttonText: string | null; buttonUrl: string | null; audience: Audience;
  startsAt: string | null; endsAt: string | null; active: boolean; createdAt: string; updatedAt: string;
}
const toA = (r: any): Announcement => ({
  id: r.id, title: r.title, body: r.body, image: r.image, buttonText: r.button_text, buttonUrl: r.button_url, audience: r.audience,
  startsAt: r.starts_at, endsAt: r.ends_at, active: r.active, createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function listTicker(all = false): Promise<TickerMsg[]> {
  if (!hasDb()) return [];
  try {
    await ensureStore();
    return (await query('select * from store_ticker where ($1::boolean or active) order by position, created_at', [all]))
      .map((r) => ({ id: r.id, text: r.text, url: r.url, position: r.position, active: r.active }));
  } catch { return []; }
}
export async function listAnnouncements(): Promise<Announcement[]> {
  await ensureStore();
  return (await query('select * from store_announcements order by created_at desc limit 100')).map(toA);
}
/** Live announcements (switched on, inside their dates) for these audiences, newest first. */
export async function liveAnnouncements(audiences: Audience[]): Promise<Announcement[]> {
  if (!hasDb() || !audiences.length) return [];
  try {
    await ensureStore();
    return (await query(`select * from store_announcements where active and audience = any($1::text[])
      and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) order by coalesce(starts_at, created_at) desc limit 10`, [audiences])).map(toA);
  } catch { return []; }
}
export const liveState = (a: Announcement, now = Date.now()) =>
  !a.active ? 'Off' : a.startsAt && Date.parse(a.startsAt) > now ? 'Scheduled' : a.endsAt && Date.parse(a.endsAt) <= now ? 'Ended' : 'Live';
