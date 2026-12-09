import { getDest } from '@/lib/dest';
import { COUNTRIES } from '@/lib/countries';
import CartCheckout from '@/components/CartCheckout';

export default async function Cart() {
  const d = await getDest();
  return <main className="wrap page"><h1>Your cart</h1><p className="sub">Delivering to {d.city}, {COUNTRIES[d.country].name}. You pay in Nigerian naira (NGN).</p><CartCheckout country={d.country} city={d.city} /></main>;
}
