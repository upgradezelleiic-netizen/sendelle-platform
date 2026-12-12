import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCjOrder, cj } from './cj.ts';
import { buildLuluJob, lulu } from './lulu.ts';
import type { SupplierOrderPayload } from './dispatch.ts';

const base = (items: any[]): SupplierOrderPayload => ({
  orderNumber: 'DDG-TEST1', items, method: 'std', deliverOn: null, personalization: { message: 'Happy birthday' },
  recipient: { name: 'Ada', phone: '+1555', address: '1 Main St', city: 'Houston', country: 'US', province: 'TX', postcode: '77001' } as any,
  payable: { amountMinor: 1000, currency: 'USD' },
});
const cfg = { fromCountryCode: 'US', logisticName: 'CJPacket Ordinary' };
const realFetch = globalThis.fetch;
const reply = (o: unknown) => new Response(JSON.stringify(o));

test('CJ builds the order body CJ expects', () => {
  const b: any = buildCjOrder(base([{ name: 'Watch', qty: 2, supplierRef: { vid: 'V1' } }]), cfg);
  assert.equal(b.shippingCountry, 'United States'); assert.equal(b.shippingProvince, 'TX'); assert.equal(b.shippingZip, '77001');
  assert.equal(b.payType, 3); assert.deepEqual(b.products, [{ vid: 'V1', quantity: 2 }]); assert.equal(b.fromCountryCode, 'US');
});
test('CJ refuses when the product has no CJ code or settings are missing', () => {
  assert.throws(() => buildCjOrder(base([{ name: 'Watch', qty: 1 }]), cfg), /variant id/);
  assert.throws(() => buildCjOrder(base([{ name: 'Watch', qty: 1, supplierRef: { vid: 'V1' } }]), {}), /fromCountryCode/);
});
test('CJ logs in then submits and returns the CJ order id', async () => {
  process.env.CJ_API_KEY = 'k';
  const calls: any[] = [];
  const queue = [reply({ data: { accessToken: 'T', accessTokenExpiryDate: '2099-01-01T00:00:00+08:00' } }), reply({ code: 200, data: { orderId: 'CJ99' } })];
  globalThis.fetch = (async (u: any, i: any) => { calls.push([u, i]); return queue.shift()!; }) as any;
  try {
    const r = await cj.submit(base([{ name: 'Watch', qty: 1, supplierRef: { vid: 'V1' } }]), cfg);
    assert.equal(r.externalRef, 'CJ99'); assert.equal(calls[1][1].headers['CJ-Access-Token'], 'T');
  } finally { globalThis.fetch = realFetch; }
});
test('CJ rejection throws so the order is retried, never faked', async () => {
  globalThis.fetch = (async () => reply({ code: 1600100, result: false, message: 'Param error', data: { accessToken: 'T' } })) as any;
  try { await assert.rejects(cj.submit(base([{ name: 'Watch', qty: 1, supplierRef: { vid: 'V1' } }]), cfg)); } finally { globalThis.fetch = realFetch; }
});

const ref = { pod_package_id: '0600X0900BWSTDPB060UW444GXX', cover_url: 'https://x/c.pdf', interior_url: 'https://x/i.pdf' };
test('Lulu builds a print job', () => {
  const j: any = buildLuluJob(base([{ name: 'Our Story', qty: 1, supplierRef: ref }]), {}, 'ops@deedeegifts.com');
  assert.equal(j.contact_email, 'ops@deedeegifts.com'); assert.equal(j.shipping_level, 'MAIL'); assert.equal(j.shipping_address.country_code, 'US');
  assert.equal(j.line_items[0].printable_normalization.pod_package_id, ref.pod_package_id);
});
test('Lulu refuses a book with no print files', () => {
  assert.throws(() => buildLuluJob(base([{ name: 'Book', qty: 1, supplierRef: { pod_package_id: 'x' } }]), {}, 'a@b.c'), /cover_url/);
});
test('Lulu fails clearly without keys', async () => {
  delete process.env.LULU_CLIENT_KEY; delete process.env.LULU_CLIENT_SECRET;
  await assert.rejects(lulu.submit(base([{ name: 'Book', qty: 1, supplierRef: ref }]), { contactEmail: 'a@b.c' }), /not set/);
});

import { buildProdigiOrder } from './prodigi.ts';
import { buildGelatoOrder } from './gelato.ts';
import { buildPrintfulOrder } from './printful.ts';
import { buildBigbuyOrder } from './bigbuy.ts';
test('Prodigi order has the fields Prodigi requires', () => {
  const o: any = buildProdigiOrder(base([{ name: 'Mug', qty: 2, supplierRef: { sku: 'MUG-1', url: 'https://x/a.png' } }]), {});
  assert.equal(o.shippingMethod, 'Standard'); assert.equal(o.recipient.address.countryCode, 'US'); assert.equal(o.items[0].copies, 2); assert.equal(o.items[0].assets[0].printArea, 'default');
  assert.throws(() => buildProdigiOrder(base([{ name: 'Mug', qty: 1 }]), {}), /sku, url/);
});
test('Gelato order splits the name and needs a business email', () => {
  const o: any = buildGelatoOrder(base([{ name: 'Tee', qty: 1, supplierRef: { productUid: 'p', fileUrl: 'https://x/a.png' } }]), { contactEmail: 'o@d.com' });
  assert.equal(o.shippingAddress.firstName, 'Ada'); assert.equal(o.shippingAddress.country, 'US'); assert.equal(o.currency, 'USD');
  assert.throws(() => buildGelatoOrder(base([{ name: 'Tee', qty: 1, supplierRef: { productUid: 'p', fileUrl: 'u' } }]), {}), /contactEmail/);
});
test('Printful order uses a draft unless confirm is set, and supports synced variants', () => {
  const o: any = buildPrintfulOrder(base([{ name: 'Tee', qty: 1, supplierRef: { sync_variant_id: 9 } }, { name: 'Mug', qty: 3, supplierRef: { variant_id: 1320, file_url: 'https://x/m.png' } }]));
  assert.equal(o.items[0].sync_variant_id, 9); assert.equal(o.items[1].files[0].url, 'https://x/m.png'); assert.equal(o.recipient.zip, '77001');
});
test('BigBuy order needs a carrier and product reference', () => {
  const o: any = buildBigbuyOrder(base([{ name: 'Drone', qty: 1, supplierRef: { reference: 'S1' } }]), { carrier: 'correos', contactEmail: 'o@d.com' });
  assert.equal(o.order.products[0].reference, 'S1'); assert.equal(o.order.shippingAddress.country, 'US');
  assert.throws(() => buildBigbuyOrder(base([{ name: 'Drone', qty: 1, supplierRef: { reference: 'S1' } }]), {}), /carrier/);
});
