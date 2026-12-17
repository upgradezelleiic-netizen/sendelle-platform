'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { naira2 } from '@/lib/format';
import { couponDiscount, zoneFor, type Addon, type CouponRule, type Zone } from '@/lib/giftprice';

/**
 * One shared state for everything on a gift page: the photo showing, the design and size picked,
 * the quantity, the price under the title, the order summary and the Purchase Now bar.
 * Change one and all the others follow.
 */
export type GiftProduct = {
  id: string; name: string; priceKobo: number; deliveryKobo: number;
  images: string[]; pickDesign: boolean; labels: string[]; sizes: { name: string; extraKobo: number }[]; compareKobo: number | null;
};
export type AppliedCoupon = CouponRule & { label: string };
type Ctx = {
  product: GiftProduct; designs: boolean; nameOf: (i: number) => string;
  photo: number; design: number | null; size: number | null; qty: number; auto: boolean;
  setQty: (n: number) => void; setSize: (i: number) => void; showPhoto: (i: number) => void; pickDesign: (i: number | null) => void;
  unitKobo: number; itemsKobo: number; totalKobo: number;
  addons: Addon[]; picked: string[]; toggleAddon: (id: string) => void; addonsKobo: number;
  coupon: AppliedCoupon | null; setCoupon: (c: AppliedCoupon | null) => void; discountKobo: number;
  country: string; setCountry: (c: string) => void; state: string; setState: (s: string) => void;
  zone: Zone | null; deliveryKobo: number;
};
const GiftCtx = createContext<Ctx | null>(null);
export const useGift = () => {
  const c = useContext(GiftCtx);
  if (!c) throw new Error('useGift must be used inside <GiftProvider>');
  return c;
};

export function GiftProvider({ product, addons = [], zones = [], children }: { product: GiftProduct; addons?: Addon[]; zones?: Zone[]; children: ReactNode }) {
  const designs = product.pickDesign && product.images.length > 1;
  const n = product.images.length;
  const [photo, setPhoto] = useState(0);
  // "Default" (null) is picked first: the photos play as a slideshow until the customer picks one
  const [design, setDesign] = useState<number | null>(null);
  const [auto, setAuto] = useState(true);
  // the first size is picked from the start, so the price you see is always the price you pay
  const [size, setSize] = useState<number | null>(product.sizes.length ? 0 : null);
  const [qty, setQtyRaw] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [country, setCountry] = useState('NG');
  const [state, setState] = useState('');

  useEffect(() => {
    if (!auto || n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => { if (!document.hidden) setPhoto((p) => (p + 1) % n); }, 3500);
    return () => window.clearInterval(t);
  }, [auto, n]);

  const unitKobo = product.priceKobo + (size === null ? 0 : product.sizes[size]?.extraKobo ?? 0);
  const itemsKobo = unitKobo * qty;
  const addonsKobo = addons.filter((a) => picked.includes(a.id)).reduce((t, a) => t + a.priceKobo, 0);
  const discountKobo = couponDiscount(coupon, itemsKobo + addonsKobo);
  const zone = zoneFor(zones, country, state);
  const deliveryKobo = product.deliveryKobo + (zone?.extraKobo ?? 0);
  const value: Ctx = {
    product, designs, nameOf: (i) => product.labels[i] || `Design ${i + 1}`,
    photo, design, size, qty, auto,
    setQty: (q) => setQtyRaw(Math.max(1, Math.min(50, q))),
    setSize,
    // a photo the customer opens themselves stops the slideshow; on a gift with designs it also becomes their pick
    showPhoto: (i) => { setPhoto(i); setAuto(false); if (designs) setDesign(i); },
    pickDesign: (i) => {
      setDesign(i);
      if (i === null) setAuto(true); else { setPhoto(i); setAuto(false); }
    },
    unitKobo, itemsKobo, totalKobo: itemsKobo + addonsKobo - discountKobo + deliveryKobo,
    addons, picked, toggleAddon: (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])), addonsKobo,
    coupon, setCoupon, discountKobo, country, setCountry, state, setState, zone, deliveryKobo,
  };
  return <GiftCtx.Provider value={value}>{children}</GiftCtx.Provider>;
}

const Chev = ({ left }: { left?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={left ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} /></svg>
);

export function GiftGallery() {
  const { product, photo, showPhoto, designs, design, nameOf, auto } = useGift();
  const thumbs = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const n = product.images.length;

  // keep the highlighted thumbnail in view, without moving the page
  useEffect(() => {
    const row = thumbs.current, t = row?.children[photo] as HTMLElement | undefined;
    if (row && t) row.scrollTo({ left: t.offsetLeft - row.clientWidth / 2 + t.clientWidth / 2, behavior: 'smooth' });
  }, [photo]);

  if (!n) return <div className="pnoimg big">🎁</div>;
  const go = (d: number) => showPhoto((photo + d + n) % n);
  return (
    <div className="gwrap">
      <div className="gstage" aria-roledescription="carousel" aria-label={`${product.name} photos`}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          const x = touch.current; touch.current = null;
          if (x === null || n < 2) return;
          const dx = e.changedTouches[0].clientX - x;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        }}>
        {product.images.map((id, i) => (
          <img key={id} src={`/api/img/${id}`} alt={i === photo ? (designs ? nameOf(i) : product.name) : ''} aria-hidden={i !== photo}
            className={i === photo ? 'on' : ''} loading={i < 2 ? 'eager' : 'lazy'} />
        ))}
        {n > 1 && <>
          <button type="button" className="garrow l" aria-label="Previous photo" onClick={() => go(-1)}><Chev left /></button>
          <button type="button" className="garrow r" aria-label="Next photo" onClick={() => go(1)}><Chev /></button>
          <span className="gcount" aria-live={auto ? 'off' : 'polite'}>{designs && design !== null ? `${nameOf(design)} · ` : ''}{photo + 1} / {n}</span>
          {auto && <span className="gdots" aria-hidden="true">{product.images.map((id, i) => <i key={id} className={i === photo ? 'on' : ''} />)}</span>}
        </>}
      </div>
      {n > 1 && <div className="gthumbs" ref={thumbs}>
        {product.images.map((id, i) => (
          <button key={id} type="button" className={'gthumb' + (i === photo ? ' on' : '')} aria-label={`Show ${designs ? nameOf(i) : `photo ${i + 1}`}`} aria-pressed={i === photo} onClick={() => showPhoto(i)}>
            <img src={`/api/img/${id}`} alt="" loading="lazy" />
          </button>
        ))}
      </div>}
    </div>
  );
}

/** The design and size choices, shown right under the photos like a normal shop. */
export function GiftPickers() {
  const { product, designs, nameOf, design, pickDesign, size, setSize } = useGift();
  if (!designs && !product.sizes.length) return null;
  return (
    <div className="gpick" id="options">
      {designs && <div className="gpsec">
        <h3>Select design <em>· {design === null ? 'Default' : nameOf(design)}</em></h3>
        <div className="designs" role="radiogroup" aria-label="Design">
          <button type="button" role="radio" aria-checked={design === null} className={'design dflt' + (design === null ? ' on' : '')} onClick={() => pickDesign(null)}>
            <span className="dno" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg></span>
            <span>Default</span>{design === null && <i className="dtick" aria-hidden="true">✓</i>}
          </button>
          {product.images.map((img, i) => (
            <button key={img} type="button" role="radio" aria-checked={design === i} className={'design' + (design === i ? ' on' : '')} onClick={() => pickDesign(i)}>
              <img src={`/api/img/${img}`} alt="" loading="lazy" />
              <span>{nameOf(i)}</span>{design === i && <i className="dtick" aria-hidden="true">✓</i>}
            </button>
          ))}
        </div>
      </div>}
      {product.sizes.length > 0 && <div className="gpsec">
        <h3>Select size <em>· {product.sizes[size ?? 0].name}</em></h3>
        <div className="sizes" role="radiogroup" aria-label="Size">
          {product.sizes.map((x, i) => (
            <button key={x.name} type="button" role="radio" aria-checked={size === i} className={'sizeopt' + (size === i ? ' on' : '')} onClick={() => setSize(i)}>
              <b>{x.name}</b>{x.extraKobo > 0 && <span>+{naira2(x.extraKobo)}</span>}
            </button>
          ))}
        </div>
      </div>}
    </div>
  );
}

/** The price under the title: always the price of what is picked right now. */
export function GiftPrice() {
  const { product, unitKobo, qty, totalKobo, size, deliveryKobo, zone, addonsKobo, discountKobo } = useGift();
  const was = product.compareKobo ? product.compareKobo + (size === null ? 0 : product.sizes[size]?.extraKobo ?? 0) : null;
  const off = was ? Math.round(((was - unitKobo) / was) * 100) : 0;
  return (
    <div className="gprice">
      <div className="gpline"><b key={unitKobo}>{naira2(unitKobo)}</b>{was && <><s>{naira2(was)}</s><em className="saletag">−{off}%</em></>}</div>
      <span>{size !== null ? `${product.sizes[size].name} · ` : ''}+ {naira2(deliveryKobo)} delivery{zone ? ` to ${zone.name}` : ''}</span>
      <span className="gtotal">You pay <b>{naira2(totalKobo)}</b>{qty > 1 ? ` for ${qty}` : ''}{addonsKobo ? ' with extras' : ''}{discountKobo ? ' after your coupon' : ''}, delivery included</span>
    </div>
  );
}
