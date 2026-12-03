import { redirect } from 'next/navigation';
import { getServerAuthSession } from '@/lib/admin-auth';
import { AdminDashboard } from '@/components/AdminDashboard';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getServerAuthSession();
  if (!session) {
    redirect('/login');
  }
  if (session.role !== 'admin') {
    redirect('/dashboard');
  }

  return <AdminDashboard />;
}
