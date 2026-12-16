import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DEFAULT_STORE_PRODUCTS,
  applyStoreMarkup100,
  computeDiscountPercent,
  resolveStoreProductImage,
} from '@/lib/store-catalog';
import { generateInvoiceCode, stripPrivateProductFields } from '@/lib/store-service';

const {
  mockInsert,
  mockSelect,
  mockUpdate,
  mockOrder,
  mockLimit,
  mockMaybeSingle,
  mockSingle,
  mockRequireAdmin,
  mockVerifySessionCookie,
} = vi.hoisted(() => ({
  mockInsert: vi.fn(),
  mockSelect: vi.fn(),
  mockUpdate: vi.fn(),
  mockOrder: vi.fn(),
  mockLimit: vi.fn(),
  mockMaybeSingle: vi.fn(),
  mockSingle: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockVerifySessionCookie: vi.fn(),
}));

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    getSupabaseAdmin: () => ({
      from: (table: string) => {
        if (table === 'store_products') {
          return {
            select: () => ({
              order: () => ({
                order: () => ({
                  order: async () => ({ data: [], error: null }),
                }),
              }),
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
            upsert: () => ({ select: async () => ({ data: DEFAULT_STORE_PRODUCTS, error: null }) }),
            update: () => ({ eq: () => ({ select: () => ({ single: mockSingle }) }) }),
          };
        }
        return {
          select: mockSelect,
          insert: mockInsert,
          update: mockUpdate,
        };
      },
    }),
  };
});

vi.mock('@/lib/admin-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/admin-auth')>();
  return {
    ...actual,
    requireAdminApiAuth: mockRequireAdmin,
    verifySessionCookieValue: mockVerifySessionCookie,
  };
});

import { GET as getStoreProducts } from '@/app/api/store/products/route';
import { POST as createStoreOrder, GET as getStoreOrder } from '@/app/api/store/orders/route';
import { POST as submitWarranty } from '@/app/api/store/warranty/route';
import { PATCH as adminUpdateOrder } from '@/app/api/admin/store/orders/[id]/route';

describe('Ray Store catalog (+100% pricing) and QRIS checkout flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue(null);
    mockVerifySessionCookie.mockResolvedValue(null);
    mockLimit.mockResolvedValue({ data: [], error: null });
    mockOrder.mockReturnValue({ limit: mockLimit });
    mockSelect.mockImplementation(() => ({
      eq: () => ({
        eq: () => ({ maybeSingle: mockMaybeSingle }),
        maybeSingle: mockMaybeSingle,
      }),
      order: mockOrder,
    }));
  });

  it('enforces exact +100% (2x) markup on all default products without private brand leaks', () => {
    expect(DEFAULT_STORE_PRODUCTS.length).toBeGreaterThanOrEqual(115);
    const slugs = new Set(DEFAULT_STORE_PRODUCTS.map((p) => p.slug));
    expect(slugs.size).toBe(DEFAULT_STORE_PRODUCTS.length);

    for (const product of DEFAULT_STORE_PRODUCTS) {
      expect(product.sellPriceIdr).toBe(applyStoreMarkup100(product.basePriceIdr));
      const sanitized = stripPrivateProductFields(product);
      expect('basePriceIdr' in sanitized).toBe(false);
      const imagePath = resolveStoreProductImage(product.slug, product.category);
      expect(imagePath).toMatch(/^\/images\/store\/[a-z0-9-]+\.png$/);
      expect(existsSync(join(process.cwd(), 'public', imagePath.replace(/^\//, '')))).toBe(true);
    }

    expect(computeDiscountPercent(70000, 100000)).toBe(30);
    expect(generateInvoiceCode()).toMatch(/^RAY-INV-\d{8}-[A-F0-9]{6}$/);
    expect(JSON.stringify(DEFAULT_STORE_PRODUCTS).toLowerCase()).not.toContain('geraikita');
  });

  it('strips basePriceIdr from public GET /api/store/products', async () => {
    const res = await getStoreProducts();
    expect(res.status).toBe(200);
    const json = (await res.json()) as { products: Array<Record<string, unknown>> };
    expect(json.products.length).toBe(DEFAULT_STORE_PRODUCTS.filter((p) => p.isActive).length);
    expect(json.products[0]).not.toHaveProperty('basePriceIdr');
  });

  it('blocks unauthenticated QRIS checkout with 401 and creates order when signed in', async () => {
    const unauthRes = await createStoreOrder(
      new Request('https://ray.example.com/api/store/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          productSlug: 'chatgpt-plus-private-promo',
          quantity: 1,
          buyerName: 'Syifa',
          buyerEmail: 'syifa@example.com',
          buyerContact: '08123456789',
          paymentSender: 'Syifa GoPay',
        }),
      })
    );
    expect(unauthRes.status).toBe(401);
    expect(mockInsert).not.toHaveBeenCalled();

    mockVerifySessionCookie.mockResolvedValueOnce({
      role: 'customer',
      customerId: 'cust-1',
      email: 'syifa@example.com',
      name: 'Syifa',
    });

    mockInsert.mockReturnValue({
      select: () => ({
        single: async () => ({
          data: {
            id: 'ord-1',
            invoice_code: 'RAY-INV-20261216-AABBCC',
            customer_id: 'cust-1',
            product_slug: 'chatgpt-plus-private-promo',
            product_title: 'ChatGPT Plus Private 1 Bulan',
            quantity: 2,
            unit_price_idr: 70000,
            total_price_idr: 140000,
            buyer_email: 'syifa@example.com',
            status: 'awaiting_verification',
          },
          error: null,
        }),
      }),
    });

    const createRes = await createStoreOrder(
      new Request('https://ray.example.com/api/store/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          productSlug: 'chatgpt-plus-private-promo',
          quantity: 2,
          buyerName: 'Syifa',
          buyerEmail: 'syifa@example.com',
          buyerContact: '08123456789',
          paymentSender: 'Syifa GoPay',
          totalPriceIdr: 1, // attempted client tamper must be ignored
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as { order: { total_price_idr: number } };
    expect(createdJson.order.total_price_idr).toBe(140000);
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        customer_id: 'cust-1',
        unit_price_idr: 70000,
        total_price_idr: 140000,
        status: 'awaiting_verification',
      })
    );

    const lookupBadRes = await getStoreOrder(
      new Request('https://ray.example.com/api/store/orders?code=RAY-INV-20261216-AABBCC')
    );
    expect(lookupBadRes.status).toBe(400);
  });

  it('requires deliveryPayload before marking order delivered and supports warranty claims', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: 'ord-1',
        invoice_code: 'RAY-INV-20261216-AABBCC',
        product_slug: 'chatgpt-plus-private-promo',
        quantity: 1,
        status: 'awaiting_verification',
        delivery_payload: null,
        admin_note: null,
      },
      error: null,
    });

    const missingPayloadRes = await adminUpdateOrder(
      new Request('https://ray.example.com/api/admin/store/orders/ord-1', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'delivered', deliveryPayload: '' }),
      }),
      { params: Promise.resolve({ id: 'ord-1' }) }
    );
    expect(missingPayloadRes.status).toBe(400);

    // Now simulate delivered order requesting warranty
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: 'ord-1',
        invoice_code: 'RAY-INV-20261216-AABBCC',
        buyer_email: 'syifa@example.com',
        status: 'delivered',
      },
      error: null,
    });
    mockUpdate.mockReturnValue({
      eq: () => ({
        select: () => ({
          single: async () => ({
            data: {
              id: 'ord-1',
              invoice_code: 'RAY-INV-20261216-AABBCC',
              status: 'warranty_requested',
              warranty_claim_note: 'Akun logout sendiri',
            },
            error: null,
          }),
        }),
      }),
    });

    const warrantyRes = await submitWarranty(
      new Request('https://ray.example.com/api/store/warranty', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          invoiceCode: 'RAY-INV-20261216-AABBCC',
          email: 'syifa@example.com',
          claimNote: 'Akun logout sendiri dan minta kode verifikasi',
        }),
      })
    );
    expect(warrantyRes.status).toBe(200);
    const wJson = (await warrantyRes.json()) as { order: { status: string } };
    expect(wJson.order.status).toBe('warranty_requested');

    // Rejected orders cannot be processed/delivered again
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: 'ord-rejected',
        invoice_code: 'RAY-INV-20261216-REJ123',
        product_slug: 'chatgpt-plus-private-promo',
        quantity: 1,
        status: 'rejected',
        delivery_payload: null,
        admin_note: 'Transfer belum masuk',
      },
      error: null,
    });

    const rejectedPatchRes = await adminUpdateOrder(
      new Request('https://ray.example.com/api/admin/store/orders/ord-rejected', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'delivered', deliveryPayload: 'akun@test.com' }),
      }),
      { params: Promise.resolve({ id: 'ord-rejected' }) }
    );
    expect(rejectedPatchRes.status).toBe(409);
  });
});
