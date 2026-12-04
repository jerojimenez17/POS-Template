import Product from "./Product";

type SupplierLike = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  discount: number;
  iva: number;
  gain: number;
  creation_date: Date;
};

type ProductLike = {
  id: string;
  code: string | null;
  codebar: string | null;
  description: string | null;
  price: number;
  salePrice: number;
  gain: number;
  amount: number;
  unit: string | null;
  image: string | null;
  imageName: string | null;
  client_bonus: number;
  last_update: Date;
  creation_date: Date;
  catalog: boolean;
  details: string | null;
  supplier?: SupplierLike | null;
  brand?: { name: string } | null;
  category?: { name: string } | null;
  subCategory?: { name: string } | null;
};

export class ProductAdapter {
  public static toDomain(source: ProductLike): Product {
    const product = new Product();

    product.id = source.id;
    product.code = source.code || "";
    product.codebar = source.codebar || "";
    product.description = source.description || "";
    product.price = source.price;
    product.salePrice = source.salePrice;
    product.gain = source.gain;
    product.amount = source.amount;
    product.unit = source.unit || "unidades";
    product.image = source.image || "";
    product.imageName = source.imageName || "";
    product.client_bonus = source.client_bonus;
    product.last_update = source.last_update;
    product.creation_date = source.creation_date;
    product.catalog = source.catalog;
    product.details = source.details || "";

    product.brand = source.brand?.name || "";
    product.category = source.category?.name || "";
    product.subCategory = source.subCategory?.name || "";

    if (source.supplier) {
      product.suplier = {
        id: source.supplier.id,
        name: source.supplier.name,
        email: source.supplier.email || "",
        phone: source.supplier.phone || "",
        discount: source.supplier.discount,
        iva: source.supplier.iva,
        gain: source.supplier.gain,
        creation_date: source.supplier.creation_date,
      };
    }

    return product;
  }
}
