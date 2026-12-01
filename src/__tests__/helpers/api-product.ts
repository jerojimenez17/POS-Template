export type ApiProductFixture = {
  id: string;
  business_id: string;
  code: string | null;
  codebar: string | null;
  description: string | null;
  brand_id: string | null;
  brand: string | null;
  category_id: string | null;
  category: string | null;
  subcategory_id: string | null;
  subcategory: string | null;
  supplier_id: string | null;
  supplier: string | null;
  price: string;
  sale_price: string;
  gain: string;
  amount: string;
  unit: string | null;
  image: string | null;
  image_name: string | null;
  client_bonus: string;
  catalog: boolean;
  details: string | null;
  images: string[];
  image_records: { id: string; url: string }[];
  last_update: string;
  creation_date: string;
};

export function apiProduct(
  overrides: Partial<ApiProductFixture> = {},
): ApiProductFixture {
  return {
    id: "product-1",
    business_id: "business-123",
    code: "P001",
    codebar: null,
    description: "Product A",
    brand_id: "brand-1",
    brand: "Brand A",
    category_id: "category-1",
    category: "Category A",
    subcategory_id: "subcategory-1",
    subcategory: "Subcategory A",
    supplier_id: "supplier-1",
    supplier: "Supplier A",
    price: "60.00",
    sale_price: "100.00",
    gain: "40",
    amount: "10",
    unit: "unidades",
    image: null,
    image_name: null,
    client_bonus: "0.00",
    catalog: true,
    details: null,
    images: [],
    image_records: [],
    last_update: "2026-12-01T00:00:00Z",
    creation_date: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

export function apiPage<T>(data: T[], total = data.length) {
  return {
    data,
    page: {
      next_cursor: null,
      has_more: false,
      limit: data.length,
      total,
      page: 1,
      page_size: data.length,
    },
  };
}
