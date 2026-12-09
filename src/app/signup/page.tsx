import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '/account' } = await searchParams;
  if (await getUser()) redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/account');
  return <main className="wrap page"><AuthForm mode="signup" next={next} /></main>;
}
