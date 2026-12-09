import { cookies } from 'next/headers';
import { COUNTRIES } from './countries';

/** Destination comes from a cookie so server pages can filter by country and city. Validated every time. */
export async function getDest(): Promise<{ country: string; city: string }> {
  const raw = (await cookies()).get('dest')?.value ?? '';
  const [country, city] = decodeURIComponent(raw).split('|');
  if (COUNTRIES[country]?.cities.includes(city)) return { country, city };
  return { country: 'GB', city: 'London' };
}
