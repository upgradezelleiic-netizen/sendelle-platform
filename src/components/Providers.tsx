'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export interface CartItem { offerId: string; name: string; qty: number }
interface Ctx { items: CartItem[]; add(i: Omit<CartItem, 'qty'>): void; setQty(id: string, q: number): void; remove(id: string): void; clear(): void; count: number }
const CartCtx = createContext<Ctx>(null as never);
export const useCart = () => useContext(CartCtx);

export default function Providers({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem('sn_cart') ?? '[]')); } catch {} }, []);
  const save = (n: CartItem[]) => { setItems(n); try { localStorage.setItem('sn_cart', JSON.stringify(n)); } catch {} };
  const value: Ctx = {
    items, count: items.reduce((n, i) => n + i.qty, 0),
    add: (i) => save(items.some((x) => x.offerId === i.offerId) ? items.map((x) => (x.offerId === i.offerId ? { ...x, qty: Math.min(20, x.qty + 1) } : x)) : [...items, { ...i, qty: 1 }]),
    setQty: (id, q) => save(items.map((x) => (x.offerId === id ? { ...x, qty: Math.max(1, Math.min(20, q)) } : x))),
    remove: (id) => save(items.filter((x) => x.offerId !== id)),
    clear: () => save([]),
  };
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
