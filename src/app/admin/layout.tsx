import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';

const LINKS = [['/admin', 'Overview'], ['/admin/orders', 'Orders'], ['/admin/pricing', 'Pricing'], ['/admin/suppliers', 'Suppliers'], ['/admin/products', 'Products'], ['/admin/delivery', 'Delivery'], ['/admin/users', 'Users']];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <main className="wrap page"><h1>Admin</h1><nav className="tabs" aria-label="Admin sections">{LINKS.map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}</nav>{children}</main>;
}
