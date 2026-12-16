import { getSupabaseAdmin, type StoreProductRow } from '@/lib/supabase';
import {
  DEFAULT_STORE_PRODUCTS,
  STORE_CATEGORIES,
  type StoreCategory,
  type StoreProduct,
  type StoreTheme,
} from '@/lib/store-catalog';

const VALID_CATEGORIES = new Set<string>(STORE_CATEGORIES);

const VALID_THEMES = new Set<string>([
  'emerald',
  'blue',
  'indigo',
  'violet',
  'rose',
  'amber',
  'cyan',
  'slate',
]);

export function rowToStoreProduct(row: StoreProductRow): StoreProduct {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: (VALID_CATEGORIES.has(row.category)
      ? row.category
      : 'Jasa & Tools') as StoreCategory,
    badge: row.badge,
    deliveryType: row.delivery_type === 'manual' ? 'manual' : 'instant',
    deliveryEstimate: row.delivery_estimate,
    basePriceIdr: Number(row.base_price_idr ?? 0),
    sellPriceIdr: Number(row.sell_price_idr ?? 0),
    compareAtIdr: row.compare_at_idr !== null ? Number(row.compare_at_idr) : null,
    stock: Number(row.stock ?? 0),
    soldCount: Number(row.sold_count ?? 0),
    rating: Number(row.rating ?? 5.0),
    reviewCount: Number(row.review_count ?? 0),
    isFlashSale: Boolean(row.is_flash_sale),
    isActive: Boolean(row.is_active),
    requiresCustomerInput: row.requires_customer_input,
    warrantyDays: Number(row.warranty_days ?? 0),
    description: row.description ?? '',
    theme: (VALID_THEMES.has(row.theme) ? row.theme : 'blue') as StoreTheme,
    iconLabel: row.icon_label ?? row.title,
  };
}

export function stripPrivateProductFields(product: StoreProduct): Omit<StoreProduct, 'basePriceIdr'> {
  const { basePriceIdr: _ignored, ...rest } = product;
  return rest;
}

export function storeProductToDbRow(p: StoreProduct) {
  return {
    slug: p.slug,
    title: p.title,
    category: p.category,
    badge: p.badge,
    delivery_type: p.deliveryType,
    delivery_estimate: p.deliveryEstimate,
    base_price_idr: p.basePriceIdr,
    sell_price_idr: p.sellPriceIdr,
    compare_at_idr: p.compareAtIdr,
    stock: p.stock,
    sold_count: p.soldCount,
    rating: p.rating,
    review_count: p.reviewCount,
    is_flash_sale: p.isFlashSale,
    is_active: p.isActive,
    requires_customer_input: p.requiresCustomerInput,
    warranty_days: p.warrantyDays,
    description: p.description,
    theme: p.theme,
    icon_label: p.iconLabel,
  };
}

export async function listStoreProducts(options?: {
  includeInactive?: boolean;
}): Promise<{ products: StoreProduct[]; fromDatabase: boolean }> {
  const includeInactive = options?.includeInactive ?? false;
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('store_products')
      .select('*')
      .order('is_flash_sale', { ascending: false })
      .order('sold_count', { ascending: false })
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      const dbProducts = (data as StoreProductRow[]).map(rowToStoreProduct);
      const dbSlugs = new Set(dbProducts.map((p) => p.slug));
      const missingDefaults = DEFAULT_STORE_PRODUCTS.filter((p) => !dbSlugs.has(p.slug));

      if (missingDefaults.length > 0) {
        try {
          await supabase
            .from('store_products')
            .upsert(missingDefaults.map(storeProductToDbRow), { onConflict: 'slug' });
        } catch {
          // Non-fatal: still merge in memory if DB write fails
        }
      }

      const merged = missingDefaults.length > 0 ? [...dbProducts, ...missingDefaults] : dbProducts;
      return {
        products: includeInactive ? merged : merged.filter((p) => p.isActive),
        fromDatabase: true,
      };
    }
  } catch {
    // Fallback cleanly to curated default catalog if table not yet seeded
  }

  return {
    products: includeInactive
      ? DEFAULT_STORE_PRODUCTS
      : DEFAULT_STORE_PRODUCTS.filter((p) => p.isActive),
    fromDatabase: false,
  };
}

export async function findStoreProductBySlug(slug: string): Promise<StoreProduct | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('store_products')
      .select('*')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (!error && data) {
      return rowToStoreProduct(data as StoreProductRow);
    }
  } catch {
    // Fall through to default catalog
  }

  return DEFAULT_STORE_PRODUCTS.find((p) => p.slug === cleanSlug) ?? null;
}

export function generateInvoiceCode(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const randBytes = new Uint8Array(3);
  crypto.getRandomValues(randBytes);
  const hex = Array.from(randBytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
  return `RAY-INV-${y}${m}${d}-${hex}`;
}
