import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';
import AuthSide from '@/components/AuthSide';

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '/account' } = await searchParams;
  if (await getUser()) redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/account');
  return <main className="auth"><AuthSide mode="login" /><div className="auth-main"><AuthForm mode="login" next={next} /></div></main>;
}
