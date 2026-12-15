import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { sidebarCounts } from '@/lib/admin';
import AdminNav from '@/components/AdminNav';
import { logout } from '@/app/auth-actions';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const c = await sidebarCounts();
  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-me">
          <span className="adm-who"><b>{me.fullName ?? 'Admin'}</b><span className="note">{me.email}</span></span>
          <span className="adm-acts"><Link href="/" className="chip">🏠 View store</Link><form action={logout}><button className="chip out">↪ Sign out</button></form></span>
        </div>
        <form action="/admin/search" className="adm-search"><input type="search" name="q" placeholder="Search everything" aria-label="Search the admin area" /></form>
        <AdminNav counts={c} />
      </aside>
      <section className="adm-main">{children}</section>
    </div>
  );
}
