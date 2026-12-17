'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS: [string, string, string, 'orders' | 'products' | 'suppliers' | 'payouts' | 'giftOrders' | 'resellers' | null][] = [
  ['/admin', 'Overview', '📊', null], ['/admin/gift-orders', 'Gift orders', '🧾', 'giftOrders'], ['/admin/gifts', 'Gift products', '🎁', null], ['/admin/addons', 'Add-ons', '✨', null], ['/admin/coupons', 'Coupons', '🏷️', null], ['/admin/delivery-fees', 'Delivery fees', '📍', null], ['/admin/sales', 'Sales', '📈', null], ['/admin/announcements', 'Announcements', '📣', null], ['/admin/reviews', 'Happy customers', '⭐', null], ['/admin/resellers', 'Resellers', '🤝', 'resellers'],
  ['/admin/orders', 'Paystack orders', '💳', 'orders'], ['/admin/customers', 'Customers', '👥', null],
  ['/admin/products', 'Supplier products', '📦', 'products'], ['/admin/suppliers', 'Suppliers', '🏪', 'suppliers'], ['/admin/delivery', 'Delivery', '🚚', null],
  ['/admin/pricing', 'Pricing', '₦', null], ['/admin/payouts', 'Payouts', '💸', 'payouts'], ['/admin/system', 'System', '⚙️', null],
];

export default function AdminNav({ counts }: { counts: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="adm-nav" aria-label="Admin sections">
      {ITEMS.map(([h, l, e, k]) => {
        const on = h === '/admin' ? path === '/admin' : path.startsWith(h);
        return <Link key={h} href={h} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}><span aria-hidden="true">{e}</span>{l}{k && counts[k] > 0 && <em>{counts[k]}</em>}</Link>;
      })}
    </nav>
  );
}
