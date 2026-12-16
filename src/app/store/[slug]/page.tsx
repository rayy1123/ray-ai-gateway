import { notFound } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { StoreCheckoutClient } from '@/components/StoreCheckoutClient';
import { getServerAuthSession } from '@/lib/admin-auth';
import { findStoreProductBySlug, stripPrivateProductFields } from '@/lib/store-service';

export const dynamic = 'force-dynamic';

export default async function StoreProductDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const product = await findStoreProductBySlug(decodeURIComponent(slug));

  if (!product || !product.isActive) {
    notFound();
  }

  const session = await getServerAuthSession();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <StoreCheckoutClient
          product={stripPrivateProductFields(product)}
          initialCustomer={
            session?.role === 'customer'
              ? { name: session.name, email: session.email }
              : session?.role === 'admin'
                ? { name: 'Admin Ray AI', email: 'admin@rayai.id' }
                : null
          }
        />
      </main>
    </div>
  );
}
