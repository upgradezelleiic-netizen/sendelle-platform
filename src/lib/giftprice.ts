/**
 * Price rules shared by the order form (live total) and the server (the real charge),
 * so the amount a customer sees is always the amount the order is saved with.
 */
export interface Addon { id: string; name: string; priceKobo: number; image: string | null }
export interface Zone { id: string; name: string; country: string; states: string[]; extraKobo: number }
export interface CouponRule { code: string; kind: 'percent' | 'amount'; value: number; minKobo: number }

export const NG_STATES = [
  'Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti',
  'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun',
  'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

export const TIME_SLOTS: [string, string][] = [
  ['', 'Any time of the day'], ['morning', 'Morning (9am – 12pm)'], ['afternoon', 'Afternoon (12pm – 4pm)'], ['evening', 'Evening (4pm – 8pm)'],
];
export const slotLabel = (v: string | null | undefined) => TIME_SLOTS.find(([k]) => k === (v ?? ''))?.[1] ?? 'Any time of the day';

const norm = (s: string) => s.toLowerCase().replace(/\(fct\)|state|[^a-z]/g, '');

/**
 * The extra delivery charge for an address. A zone for the exact country and state wins,
 * then a zone for the whole country (no states listed), then the "every other country" zone (country "*").
 */
export function zoneFor(zones: Zone[], countryCode: string, state: string): Zone | null {
  const c = countryCode.toUpperCase(), st = norm(state);
  const inCountry = zones.filter((z) => z.country === c);
  return (st && inCountry.find((z) => z.states.some((x) => norm(x) === st)))
    || inCountry.find((z) => z.states.length === 0)
    || (c !== 'NG' ? zones.find((z) => z.country === '*') : undefined)
    || null;
}

/** Discount in kobo for a subtotal (gift + add-ons, never delivery). */
export function couponDiscount(c: CouponRule | null, subtotalKobo: number): number {
  if (!c || subtotalKobo < c.minKobo) return 0;
  const d = c.kind === 'percent' ? Math.round((subtotalKobo * Math.min(100, c.value)) / 100 / 100) * 100 : c.value;
  return Math.max(0, Math.min(subtotalKobo, d));
}
export const couponText = (c: CouponRule) => (c.kind === 'percent' ? `${c.value}% off` : `₦${(c.value / 100).toLocaleString('en-US')} off`);
