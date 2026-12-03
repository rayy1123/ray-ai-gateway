import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerAuthSession } from '@/lib/admin-auth';
import { CustomerDashboard } from '@/components/CustomerDashboard';

export const dynamic = 'force-dynamic';

async function resolveRequestOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000';
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default async function CustomerDashboardPage() {
  const session = await getServerAuthSession();
  if (!session) {
    redirect('/login');
  }
  if (session.role === 'admin') {
    redirect('/admin');
  }

  const origin = await resolveRequestOrigin();
  return <CustomerDashboard initialOrigin={origin} />;
}
