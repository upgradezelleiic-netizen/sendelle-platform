export const naira = (kobo: number) => '₦' + Math.round(kobo / 100).toLocaleString('en-US');
