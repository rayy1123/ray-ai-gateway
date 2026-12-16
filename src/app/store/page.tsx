import { Navbar } from '@/components/Navbar';
import { StorefrontBrowser } from '@/components/StorefrontBrowser';
import { listStoreProducts, stripPrivateProductFields } from '@/lib/store-service';

export const dynamic = 'force-dynamic';

export default async function StorePage() {
  const { products } = await listStoreProducts({ includeInactive: false });
  const publicProducts = products.map(stripPrivateProductFields);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="docs" />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <StorefrontBrowser initialProducts={publicProducts} />
      </main>
    </div>
  );
}
