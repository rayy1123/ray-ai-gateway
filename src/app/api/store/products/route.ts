import { NextResponse } from 'next/server';
import { listStoreProducts, stripPrivateProductFields } from '@/lib/store-service';

export async function GET(): Promise<Response> {
  const { products, fromDatabase } = await listStoreProducts({ includeInactive: false });
  return NextResponse.json({
    products: products.map(stripPrivateProductFields),
    fromDatabase,
  });
}
