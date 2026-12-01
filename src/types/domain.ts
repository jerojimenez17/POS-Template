export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type BusinessStatus = "ACTIVO" | "MOROSO" | "DESACTIVADO";

export type IvaCondition = "RESPONSABLE_INSCRIPTO" | "MONOTRIBUTO";

export type OrderUpdateType =
  | "ORDER_CREATED"
  | "ITEMS_ADDED"
  | "ITEMS_REMOVED"
  | "ITEMS_UPDATED"
  | "STATUS_CHANGED"
  | "PAYMENT_UPDATED"
  | "DISCOUNT_CHANGED"
  | "CLIENT_CHANGED";

export type CashBox = {
  id: string;
  name: string;
  total: number;
  businessId: string;
  updatedAt: Date;
};

export type Brand = {
  id: string;
  name: string;
  businessId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type Category = {
  id: string;
  name: string;
  businessId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type Subcategory = {
  id: string;
  name: string;
  categoryId: string;
  businessId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type Supplier = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  discount: number;
  iva: number;
  gain: number;
  creation_date: Date;
  businessId: string;
  excelColumnMapping: JsonValue;
};

export type ProductImage = {
  id: string;
  productId: string;
  url: string;
  createdAt: Date;
};

export type Product = {
  id: string;
  code: string | null;
  codebar: string | null;
  description: string | null;
  brandId: string | null;
  categoryId: string | null;
  subCategoryId: string | null;
  price: number;
  salePrice: number;
  gain: number;
  amount: number;
  unit: string | null;
  image: string | null;
  imageName: string | null;
  client_bonus: number;
  supplierId: string | null;
  businessId: string;
  catalog: boolean;
  details: string | null;
  last_update: Date;
  creation_date: Date;
};

export type OrderItem = {
  id: string;
  orderId: string;
  productId: string | null;
  code: string | null;
  description: string | null;
  costPrice: number;
  price: number;
  quantity: number;
  subTotal: number;
  addedAt: Date;
};

export type Client = {
  id: string;
  name: string;
  address: string | null;
  cellPhone: string | null;
  cuit: string | null;
  ivaCondition: string | null;
  fiscalDocumentType: string | null;
  fiscalDocumentNumber: string | null;
  email: string | null;
  balance: number;
  date: Date;
  last_update: Date;
  businessId: string;
};

export type Order = {
  id: string;
  date: Date;
  total: number;
  status: string;
  paidStatus: string;
  notes: string | null;
  seller: string | null;
  paymentMethod: string | null;
  paymentMethod2: string | null;
  totalMethod: number | null;
  totalMethod2: number | null;
  discountPercentage: number;
  discountAmount: number;
  clientId: string | null;
  businessId: string;
  CAE: string | null;
  clientIvaCondition: string | null;
  clientDocumentType: string | null;
  clientDocumentNumber: string | null;
  items: OrderItem[];
  client: Client | null;
};
