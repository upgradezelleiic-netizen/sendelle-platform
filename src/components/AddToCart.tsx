'use client';
import { useState } from 'react';
import { useCart } from './Providers';

export default function AddToCart({ offerId, name, small }: { offerId: string; name: string; small?: boolean }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return <button className={'btn' + (small ? ' sm' : '')} onClick={() => { add({ offerId, name }); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Added' : 'Add to Cart'}</button>;
}
