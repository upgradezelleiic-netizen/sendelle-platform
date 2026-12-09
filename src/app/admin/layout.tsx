import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { sidebarCounts } from '@/lib/admin';
import AdminNav from '@/components/AdminNav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const c = await sidebarCounts();
  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-me"><b>{me.fullName ?? 'Admin'}</b><span className="note">{me.email}</span><Link href="/" className="note">View store</Link></div>
        <AdminNav counts={c} />
      </aside>
      <section className="adm-main">{children}</section>
    </div>
  );
}
