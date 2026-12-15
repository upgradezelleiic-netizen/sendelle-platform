export const naira = (kobo: number) => '₦' + Math.round(kobo / 100).toLocaleString('en-US');
/** ₦35,000.00 — full amount with kobo, used on product cards and the order summary. */
export const naira2 = (kobo: number) => '₦' + (kobo / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
