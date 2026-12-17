'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { naira2 } from '@/lib/format';

/**
 * One shared state for everything on a gift page: the photo showing, the design and size picked,
 * the quantity, the price under the title, the order summary and the Purchase Now bar.
 * Change one and all the others follow.
 */
export type GiftProduct = {
  id: string; name: string; priceKobo: number; deliveryKobo: number;
  images: string[]; pickDesign: boolean; labels: string[]; sizes: { name: string; extraKobo: number }[];
};
type Ctx = {
  product: GiftProduct; designs: boolean; nameOf: (i: number) => string;
  photo: number; design: number | null; size: number | null; qty: number;
  setQty: (n: number) => void; setSize: (i: number) => void; showPhoto: (i: number) => void; pickDesign: (i: number) => void;
  unitKobo: number; itemsKobo: number; totalKobo: number;
};
const GiftCtx = createContext<Ctx | null>(null);
export const useGift = () => {
  const c = useContext(GiftCtx);
  if (!c) throw new Error('useGift must be used inside <GiftProvider>');
  return c;
};

export function GiftProvider({ product, children }: { product: GiftProduct; children: ReactNode }) {
  const designs = product.pickDesign && product.images.length > 1;
  const [photo, setPhoto] = useState(0);
  // the first design and the first size are picked from the start, so the price you see is always the price you pay
  const [design, setDesign] = useState<number | null>(designs ? 0 : null);
  const [size, setSize] = useState<number | null>(product.sizes.length ? 0 : null);
  const [qty, setQtyRaw] = useState(1);
  const unitKobo = product.priceKobo + (size === null ? 0 : product.sizes[size]?.extraKobo ?? 0);
  const itemsKobo = unitKobo * qty;
  const value: Ctx = {
    product, designs, nameOf: (i) => product.labels[i] || `Design ${i + 1}`,
    photo, design, size, qty,
    setQty: (n) => setQtyRaw(Math.max(1, Math.min(50, n))),
    setSize,
    // swiping the photos changes the design when the gift has designs, and the other way round
    showPhoto: (i) => { setPhoto(i); if (designs) setDesign(i); },
    pickDesign: (i) => { setDesign(i); setPhoto(i); },
    unitKobo, itemsKobo, totalKobo: itemsKobo + product.deliveryKobo,
  };
  return <GiftCtx.Provider value={value}>{children}</GiftCtx.Provider>;
}

const Chev = ({ left }: { left?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={left ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} /></svg>
);

export function GiftGallery() {
  const { product, photo, showPhoto, designs, nameOf } = useGift();
  const ref = useRef<HTMLDivElement>(null);
  const fromScroll = useRef(false);
  const n = product.images.length;

  // a picked design (or an arrow) slides the gallery to that photo
  useEffect(() => {
    const g = ref.current, img = g?.children[photo] as HTMLElement | undefined;
    if (fromScroll.current) { fromScroll.current = false; return; }
    if (g && img && Math.abs(g.scrollLeft - img.offsetLeft) > 4) g.scrollTo({ left: img.offsetLeft, behavior: 'smooth' });
  }, [photo]);

  // a swipe that settles on a photo picks it
  useEffect(() => {
    const g = ref.current;
    if (!g || n < 2) return;
    let t: number | undefined;
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        let best = 0, dist = Infinity;
        Array.from(g.children).forEach((c, i) => { const d = Math.abs((c as HTMLElement).offsetLeft - g.scrollLeft); if (d < dist) { dist = d; best = i; } });
        if (best !== photo) { fromScroll.current = true; showPhoto(best); }
      }, 120);
    };
    g.addEventListener('scroll', onScroll, { passive: true });
    return () => { g.removeEventListener('scroll', onScroll); window.clearTimeout(t); };
  });

  if (!n) return <div className="pnoimg big">🎁</div>;
  return (
    <div className="gwrap">
      <div className="gallery" ref={ref} tabIndex={0} aria-label={`${n} photo${n === 1 ? '' : 's'}, swipe to see more`}>
        {product.images.map((id, i) => <img key={id} src={`/api/img/${id}`} alt={i === 0 ? product.name : designs ? nameOf(i) : ''} loading={i ? 'lazy' : 'eager'} />)}
      </div>
      {n > 1 && <>
        <button type="button" className="garrow l" aria-label="Previous photo" onClick={() => showPhoto((photo - 1 + n) % n)}><Chev left /></button>
        <button type="button" className="garrow r" aria-label="Next photo" onClick={() => showPhoto((photo + 1) % n)}><Chev /></button>
        <span className="gcount" aria-live="polite">{designs ? `${nameOf(photo)} · ` : ''}{photo + 1} / {n}</span>
      </>}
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
        <h3>Select design <em>· {nameOf(design ?? 0)}</em></h3>
        <div className="designs" role="radiogroup" aria-label="Design">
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
  const { product, unitKobo, qty, totalKobo, size } = useGift();
  return (
    <div className="gprice">
      <b key={unitKobo}>{naira2(unitKobo)}</b>
      <span>{size !== null ? `${product.sizes[size].name} · ` : ''}+ {naira2(product.deliveryKobo)} delivery</span>
      <span className="gtotal">You pay <b>{naira2(totalKobo)}</b>{qty > 1 ? ` for ${qty}` : ''}, delivery included</span>
    </div>
  );
}
