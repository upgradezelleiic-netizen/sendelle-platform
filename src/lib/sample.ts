import type { Currency, DeliveryRate, Method, PricingSettings } from './pricing';

/**
 * SAMPLE DATA. Used only when SUPABASE_URL is not set, so the site runs before the database exists.
 * Prices and suppliers here are placeholders. The real catalog lives in Supabase.
 */
export const SAMPLE_SETTINGS: PricingSettings = {
  fx: { NGN: 1, USD: 1550, GBP: 1960, EUR: 1680, CAD: 1130, AED: 422 },
  fxBufferBps: 0, defaultMarginBps: 3000, categoryMarginBps: { luxury: 2000 }, deliveryMarginBps: 1500, roundToKobo: 10000,
  localFee: { pctBps: 150, flatKobo: 10000, flatWaiveBelowKobo: 250000, capKobo: 200000 },
  internationalFee: { pctBps: 390, flatKobo: 0, flatWaiveBelowKobo: 0, capKobo: 100000000 },
};

export interface SampleOffer {
  id: string; name: string; category: string; description: string; supplierId: string;
  costMinor: number; currency: Currency; countries: string[]; perishable: boolean; sameDay: boolean;
}
const SUP: Record<string, { id: string; currency: Currency }> = {
  NG: { id: 'lagos', currency: 'NGN' }, GB: { id: 'london', currency: 'GBP' }, US: { id: 'nyc', currency: 'USD' },
  CA: { id: 'toronto', currency: 'CAD' }, AE: { id: 'dubai', currency: 'AED' },
};
/** One product, supplied locally in each country at a local cost (major units, per country). */
const P: [string, string, string, string, Record<string, number>, boolean, boolean][] = [
  ['rose-bouquet', 'Red Rose Bouquet, 12 stems', 'flowers', 'Long stem roses, hand tied by a local florist.', { NG: 32000, GB: 32, US: 38, CA: 45, AE: 140 }, true, true],
  ['orchid', 'Tropical Orchid Plant', 'flowers', 'A potted orchid in a ceramic pot.', { NG: 38000, GB: 38, US: 44, CA: 52, AE: 160 }, true, true],
  ['fudge-cake', 'Chocolate Fudge Cake', 'cakes', 'A rich 8 inch cake from a local bakery.', { NG: 26000, GB: 28, US: 34, CA: 40, AE: 120 }, true, true],
  ['belgian-box', 'Belgian Chocolate Box, 16 pieces', 'chocolates', 'Hand finished pralines in a gold box.', { NG: 20000, GB: 20, US: 24, CA: 28, AE: 85 }, false, true],
  ['celebration-hamper', 'Celebration Hamper', 'hampers', 'Sweet and savory treats in a woven basket.', { NG: 65000, GB: 68, US: 80, CA: 95, AE: 280 }, false, false],
  ['parfum-her', 'Eau de Parfum for Her, 50ml', 'beauty', 'Floral and amber fragrance in a gift box.', { NG: 52000, GB: 52, US: 60, CA: 70, AE: 220 }, false, false],
  ['name-necklace', 'Gold Name Necklace', 'jewelry', 'Your name in gold plated script.', { NG: 33000, GB: 34, US: 40, CA: 48, AE: 150 }, false, false],
  ['rose-watch', 'Classic Rose Gold Watch', 'jewelry', 'Stainless steel, rose gold dial.', { NG: 85000, GB: 85, US: 100, CA: 120, AE: 380 }, false, false],
  ['photo-mug', 'Personalized Photo Mug', 'custom', 'Ceramic mug printed with your photo.', { NG: 12000, GB: 13, US: 15, CA: 18, AE: 55 }, false, false],
  ['teddy-60', 'Teddy Bear, 60 cm', 'plush', 'A soft bear with a satin ribbon.', { NG: 17000, GB: 17, US: 20, CA: 24, AE: 75 }, false, true],
  ['balloons', 'Birthday Balloon Bouquet', 'balloons', 'Seven helium balloons with ribbon.', { NG: 20000, GB: 20, US: 24, CA: 28, AE: 85 }, true, true],
  ['spa-set', 'Skincare Spa Set', 'beauty', 'Body butter, bath salts, candle, eye mask.', { NG: 40000, GB: 41, US: 48, CA: 56, AE: 180 }, false, false],
  ['baby-set', 'Newborn Baby Gift Set', 'baby', 'Muslin blanket, bodysuit and rattle.', { NG: 34000, GB: 34, US: 40, CA: 48, AE: 150 }, false, false],
  ['candles', 'Scented Candle Trio', 'home', 'Three soy candles in amber, fig and cedar.', { NG: 22000, GB: 23, US: 27, CA: 32, AE: 100 }, false, false],
];
export const SAMPLE_OFFERS: (SampleOffer & { costByCountry: Record<string, number> })[] = P.map(([id, name, category, description, costs, perishable, sameDay]) => ({
  id, name, category, description, supplierId: '', costMinor: 0, currency: 'NGN' as Currency, countries: Object.keys(costs), perishable, sameDay, costByCountry: costs,
}));
export function sampleCost(offer: { costByCountry: Record<string, number> }, country: string): { costMinor: number; currency: Currency; supplierId: string } {
  const s = SUP[country];
  return { costMinor: Math.round(offer.costByCountry[country] * 100), currency: s.currency, supplierId: s.id };
}

const r = (method: Method, cost: number, currency: Currency, min: number, max: number): DeliveryRate => ({ method, costMinor: cost * 100, currency, minDays: min, maxDays: max });
/** Delivery partner rates by country and city (major units). A missing method means not offered there. */
export const SAMPLE_RATES: Record<string, DeliveryRate[]> = {
  'NG|Lagos': [r('std', 3500, 'NGN', 2, 4), r('exp', 6500, 'NGN', 1, 2), r('same', 9000, 'NGN', 0, 0)],
  'NG|Abuja': [r('std', 5000, 'NGN', 2, 4), r('exp', 8500, 'NGN', 1, 2), r('same', 11000, 'NGN', 0, 0)],
  'NG|Port Harcourt': [r('std', 5500, 'NGN', 2, 4), r('exp', 9500, 'NGN', 1, 2)],
  'NG|Ibadan': [r('std', 4500, 'NGN', 2, 4), r('exp', 8000, 'NGN', 1, 2)],
  'NG|Kano': [r('std', 7000, 'NGN', 3, 5)],
  'GB|London': [r('std', 9, 'GBP', 2, 3), r('exp', 18, 'GBP', 1, 2), r('same', 24, 'GBP', 0, 0)],
  'GB|Manchester': [r('std', 11, 'GBP', 2, 3), r('exp', 20, 'GBP', 1, 2)],
  'GB|Birmingham': [r('std', 11, 'GBP', 2, 3), r('exp', 20, 'GBP', 1, 2)],
  'US|New York': [r('std', 12, 'USD', 3, 5), r('exp', 24, 'USD', 1, 2)],
  'US|Los Angeles': [r('std', 14, 'USD', 3, 5), r('exp', 26, 'USD', 1, 2)],
  'US|Houston': [r('std', 14, 'USD', 3, 5), r('exp', 26, 'USD', 1, 2)],
  'CA|Toronto': [r('std', 14, 'CAD', 3, 5), r('exp', 28, 'CAD', 1, 3)],
  'CA|Vancouver': [r('std', 16, 'CAD', 3, 5), r('exp', 30, 'CAD', 1, 3)],
  'AE|Dubai': [r('std', 25, 'AED', 2, 3), r('exp', 50, 'AED', 1, 2), r('same', 65, 'AED', 0, 0)],
  'AE|Abu Dhabi': [r('std', 30, 'AED', 2, 3), r('exp', 55, 'AED', 1, 2)],
};
