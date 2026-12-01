import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_SLUG = "mi-negocio";
const DEMO_PASSWORD = "Demo2026!";
const BUSINESS_NAME = "Mi Negocio";
const YEAR = 2026;

// ARCA: este script NO incluye certificado ni clave de testing.
// Cargalos manualmente desde Configuracion > ARCA despues de correr el seed.
const ARCA_CERT = null;
const ARCA_KEY = null;

const rng = mulberry32(20261126);

function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick(values) {
  return values[Math.floor(rng() * values.length)];
}

function dateAR(year, monthIndex, day, hour = 12, minute = 0) {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const mi = String(minute).padStart(2, "0");
  return new Date(`${year}-${mm}-${dd}T${hh}:${mi}:00-03:00`);
}

function lastDayOfMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function roundPrice(value) {
  return Math.round(value / 10) * 10;
}

function ean13(body12) {
  const digits = body12.replace(/\D/g, "").padStart(12, "0").slice(-12);
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${digits}${check}`;
}

function cuitCheckDigit(first10) {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(first10[i]) * weights[i];
  }
  const remainder = sum % 11;
  const digit = 11 - remainder;
  return digit === 11 ? "0" : digit === 10 ? "9" : String(digit);
}

function makeCuit(sequence) {
  const first10 = `20${String(10000000 + sequence).slice(-8)}`;
  return `${first10}${cuitCheckDigit(first10)}`;
}

const catalog = [
  {
    name: "Almacén",
    code: "ALM",
    supplier: "Mayorista El Tano",
    subcategories: ["Aceites", "Pastas y arroces", "Conservas", "Condimentos", "Galletitas"],
    items: [
      ["Aceite de girasol", "Aceites", "Natura", 2200, [["900 ml", 1], ["1.5 L", 1.8]]],
      ["Fideos tallarín", "Pastas y arroces", "Matarazzo", 1300, [["500 g", 1], ["1 kg", 1.9]]],
      ["Arroz largo fino", "Pastas y arroces", "Molinos Ala", 1500, [["500 g", 1], ["1 kg", 1.9]]],
      ["Puré de tomate", "Conservas", "La Campagnola", 850, [["520 g", 1], ["1 kg", 1.85]]],
      ["Atún al natural", "Conservas", "La Campagnola", 2100, [["170 g", 1], ["300 g", 1.8]]],
      ["Harina 000", "Condimentos", "Favorita", 1000, [["1 kg", 1], ["5 kg", 4.6]]],
      ["Yerba mate", "Condimentos", "Playadito", 3400, [["500 g", 1], ["1 kg", 1.9]]],
      ["Mayonesa", "Condimentos", "Hellmann's", 1500, [["250 g", 1], ["500 g", 1.9]]],
      ["Sal fina", "Condimentos", "Celusal", 500, [["500 g", 1], ["1 kg", 1.8]]],
      ["Galletitas de agua", "Galletitas", "Bagley", 900, [["300 g", 1], ["500 g", 1.6]]],
    ],
  },
  {
    name: "Bebidas",
    code: "BEB",
    supplier: "Bebidas del Oeste",
    subcategories: ["Gaseosas", "Aguas", "Cervezas", "Vinos", "Jugos"],
    items: [
      ["Gaseosa cola", "Gaseosas", "Coca-Cola", 1900, [["500 ml", 1], ["1.5 L", 1.7]]],
      ["Gaseosa lima limón", "Gaseosas", "Sprite", 1800, [["500 ml", 1], ["1.5 L", 1.7]]],
      ["Agua mineral", "Aguas", "Villa del Sur", 900, [["500 ml", 1], ["1.5 L", 1.7]]],
      ["Cerveza rubia lata", "Cervezas", "Quilmes", 1600, [["473 ml", 1], ["710 ml", 1.5]]],
      ["Cerveza artesanal", "Cervezas", "Patagonia", 2400, [["500 ml", 1], ["1 L", 2]]],
      ["Vino tinto malbec", "Vinos", "Trapiche", 3800, [["750 ml", 1], ["1.5 L", 1.9]]],
      ["Fernet", "Aperitivos", "Cunnington", 7200, [["450 ml", 1], ["750 ml", 1.6]]],
      ["Jugo de naranja", "Jugos", "Cepita", 1500, [["1 L", 1], ["1.5 L", 1.4]]],
      ["Gaseosa pomelo", "Gaseosas", "Paso de los Toros", 1700, [["500 ml", 1], ["1.5 L", 1.7]]],
      ["Energizante", "Energizantes", "Speed", 1900, [["250 ml", 1], ["500 ml", 1.8]]],
    ],
  },
  {
    name: "Lácteos y Huevos",
    code: "LAC",
    supplier: "Distribuidora del Sur",
    subcategories: ["Leches", "Yogures", "Quesos", "Mantecas y cremas", "Huevos"],
    items: [
      ["Leche entera", "Leches", "La Serenísima", 1600, [["1 L", 1], ["1 L x 6", 5.6]]],
      ["Leche descremada", "Leches", "Sancor", 1650, [["1 L", 1], ["1 L x 6", 5.6]]],
      ["Yogur bebible", "Yogures", "Ilolay", 1200, [["900 ml", 1], ["1.5 L", 1.6]]],
      ["Yogur firme", "Yogures", "Milkaut", 900, [["200 g", 1], ["400 g", 1.8]]],
      ["Queso cremoso", "Quesos", "La Paulina", 3200, [["500 g", 1], ["1 kg", 1.9]]],
      ["Manteca", "Mantecas y cremas", "La Serenísima", 1900, [["200 g", 1], ["400 g", 1.8]]],
      ["Crema de leche", "Mantecas y cremas", "Sancor", 1500, [["200 ml", 1], ["400 ml", 1.8]]],
      ["Dulce de leche", "Mantecas y cremas", "La Serenísima", 2100, [["400 g", 1], ["1 kg", 2.3]]],
      ["Huevos colorados", "Huevos", "Granja Sur", 1800, [["6 unidades", 1], ["12 unidades", 1.9]]],
      ["Ricota", "Quesos", "La Paulina", 2200, [["500 g", 1], ["1 kg", 1.9]]],
    ],
  },
  {
    name: "Fiambres y Quesos",
    code: "FIA",
    supplier: "Distribuidora del Sur",
    subcategories: ["Jamones", "Salames", "Embutidos", "Quesos de fiambre", "Picadas"],
    items: [
      ["Jamón cocido natural", "Jamones", "Cagnoli", 2800, [["100 g", 1], ["250 g", 2.3]]],
      ["Jamón crudo", "Jamones", "Cagnoli", 4800, [["100 g", 1], ["250 g", 2.3]]],
      ["Paleta cocida", "Jamones", "Paladini", 2400, [["100 g", 1], ["250 g", 2.3]]],
      ["Salame milano", "Salames", "Cagnoli", 3900, [["100 g", 1], ["250 g", 2.3]]],
      ["Mortadela", "Embutidos", "Paladini", 1900, [["200 g", 1], ["500 g", 2.2]]],
      ["Bondiola", "Embutidos", "Campo Austral", 4300, [["100 g", 1], ["250 g", 2.3]]],
      ["Panceta ahumada", "Embutidos", "Swift", 3600, [["200 g", 1], ["500 g", 2.2]]],
      ["Queso tybo", "Quesos de fiambre", "La Paulina", 3100, [["200 g", 1], ["500 g", 2.2]]],
      ["Queso provolone", "Quesos de fiambre", "La Paulina", 4200, [["200 g", 1], ["500 g", 2.2]]],
      ["Picada surtida", "Picadas", "Cagnoli", 5400, [["300 g", 1], ["500 g", 1.6]]],
    ],
  },
  {
    name: "Panadería",
    code: "PAN",
    supplier: "Distribuidora del Sur",
    subcategories: ["Panes", "Facturas", "Galletitas", "Bizcochos"],
    items: [
      ["Pan francés", "Panes", "Panadería del barrio", 1200, [["500 g", 1], ["1 kg", 1.9]]],
      ["Pan lactal", "Panes", "Bimbo", 1800, [["500 g", 1], ["700 g", 1.3]]],
      ["Facturas surtidas", "Facturas", "Panadería del barrio", 2400, [["6 unidades", 1], ["12 unidades", 1.9]]],
      ["Bizcochos de grasa", "Facturas", "Panadería del barrio", 1600, [["250 g", 1], ["500 g", 1.9]]],
      ["Medialunas", "Facturas", "Panadería del barrio", 2200, [["6 unidades", 1], ["12 unidades", 1.9]]],
      ["Galletitas dulces", "Galletitas", "Arcor", 1100, [["300 g", 1], ["500 g", 1.6]]],
      ["Pan de hamburguesa", "Panes", "Bimbo", 1500, [["6 unidades", 1], ["8 unidades", 1.3]]],
      ["Pan rallado", "Panes", "Favorita", 900, [["500 g", 1], ["1 kg", 1.8]]],
      ["Budín de limón", "Bizcochos", "Bimbo", 1800, [["250 g", 1], ["400 g", 1.5]]],
      ["Prepizza", "Panes", "Panadería del barrio", 1400, [["unidad", 1], ["pack x 2", 1.9]]],
    ],
  },
  {
    name: "Congelados",
    code: "CON",
    supplier: "Congelados del Sur",
    subcategories: ["Papas", "Pizzas", "Empanadas", "Milanesas", "Helados"],
    items: [
      ["Papas fritas congeladas", "Papas", "McCain", 2300, [["500 g", 1], ["1 kg", 1.9]]],
      ["Pizza muzzarella", "Pizzas", "La Salteña", 2600, [["unidad", 1], ["pack x 2", 1.9]]],
      ["Empanadas de carne", "Empanadas", "La Salteña", 3200, [["6 unidades", 1], ["12 unidades", 1.9]]],
      ["Milanesas de pollo", "Milanesas", "Campo Austral", 3400, [["500 g", 1], ["1 kg", 1.9]]],
      ["Hamburguesas de carne", "Milanesas", "Paty", 2800, [["4 unidades", 1], ["8 unidades", 1.9]]],
      ["Helado de crema", "Helados", "Grido", 3600, [["500 ml", 1], ["1 L", 1.9]]],
      ["Nuggets de pollo", "Milanesas", "Swift", 2900, [["400 g", 1], ["800 g", 1.9]]],
      ["Verdura congelada", "Papas", "McCain", 1800, [["500 g", 1], ["1 kg", 1.9]]],
      ["Panqueques", "Empanadas", "La Salteña", 1900, [["6 unidades", 1], ["12 unidades", 1.9]]],
      ["Medallones de merluza", "Milanesas", "Granja del Sol", 2700, [["400 g", 1], ["800 g", 1.9]]],
    ],
  },
  {
    name: "Limpieza",
    code: "LIM",
    supplier: "Limpieza Total",
    subcategories: ["Detergentes", "Lavandinas", "Jabones", "Papeles", "Accesorios"],
    items: [
      ["Detergente", "Detergentes", "Magistral", 1600, [["500 ml", 1], ["1 L", 1.8]]],
      ["Lavandina", "Lavandinas", "Ayudín", 900, [["1 L", 1], ["2 L", 1.8]]],
      ["Jabón en polvo", "Jabones", "Ariel", 2200, [["500 g", 1], ["1 kg", 1.9]]],
      ["Suavizante", "Jabones", "Vivere", 1700, [["500 ml", 1], ["1 L", 1.8]]],
      ["Limpiador de pisos", "Detergentes", "Cif", 1500, [["500 ml", 1], ["1 L", 1.8]]],
      ["Papel higiénico", "Papeles", "Higienol", 2600, [["4 rollos", 1], ["8 rollos", 1.9]]],
      ["Rollo de cocina", "Papeles", "Susalia", 1800, [["2 rollos", 1], ["4 rollos", 1.9]]],
      ["Bolsas de residuo", "Accesorios", "Compost", 1200, [["30 x 50", 1], ["45 x 70", 1.6]]],
      ["Lavavajillas", "Detergentes", "Magistral", 1400, [["500 ml", 1], ["1 L", 1.8]]],
      ["Esponja multiuso", "Accesorios", "Virulana", 700, [["unidad", 1], ["pack x 3", 2.6]]],
    ],
  },
  {
    name: "Perfumería e Higiene",
    code: "PER",
    supplier: "Limpieza Total",
    subcategories: ["Cabello", "Higiene", "Bebés"],
    items: [
      ["Shampoo", "Cabello", "Dove", 3200, [["400 ml", 1], ["750 ml", 1.7]]],
      ["Acondicionador", "Cabello", "Sedal", 3100, [["400 ml", 1], ["750 ml", 1.7]]],
      ["Jabón de tocador", "Higiene", "Palmolive", 1200, [["3 unidades", 1], ["6 unidades", 1.9]]],
      ["Pasta dental", "Higiene", "Colgate", 1500, [["90 g", 1], ["180 g", 1.8]]],
      ["Cepillo dental", "Higiene", "Colgate", 1100, [["unidad", 1], ["pack x 2", 1.8]]],
      ["Desodorante", "Higiene", "Rexona", 2400, [["150 ml", 1], ["250 ml", 1.6]]],
      ["Toallitas femeninas", "Higiene", "Siempre Libre", 1900, [["8 unidades", 1], ["16 unidades", 1.9]]],
      ["Pañales", "Bebés", "Huggies", 6500, [["20 unidades", 1], ["40 unidades", 1.9]]],
      ["Toallitas húmedas", "Bebés", "Huggies", 2300, [["80 unidades", 1], ["160 unidades", 1.9]]],
      ["Alcohol en gel", "Higiene", "Bialcohol", 1300, [["250 ml", 1], ["500 ml", 1.8]]],
    ],
  },
  {
    name: "Golosinas",
    code: "GOL",
    supplier: "Kiosco Central",
    subcategories: ["Alfajores", "Chocolates", "Caramelos", "Snacks"],
    items: [
      ["Alfajor de dulce de leche", "Alfajores", "Havanna", 1500, [["unidad", 1], ["pack x 6", 5.4]]],
      ["Chocolate con leche", "Chocolates", "Milka", 2200, [["100 g", 1], ["200 g", 1.9]]],
      ["Caramelos masticables", "Caramelos", "Arcor", 1000, [["500 g", 1], ["1 kg", 1.9]]],
      ["Chicles", "Caramelos", "Beldent", 800, [["unidad", 1], ["pack x 5", 4.5]]],
      ["Galletitas surtidas", "Snacks", "Bagley", 1300, [["300 g", 1], ["500 g", 1.6]]],
      ["Turrón", "Alfajores", "Georgalos", 1200, [["unidad", 1], ["pack x 6", 5.4]]],
      ["Maní salado", "Snacks", "Georgalos", 1100, [["200 g", 1], ["500 g", 2.2]]],
      ["Obleas", "Caramelos", "Arcor", 700, [["unidad", 1], ["pack x 6", 5.4]]],
      ["Chocolate blanco", "Chocolates", "Milka", 2200, [["100 g", 1], ["200 g", 1.9]]],
      ["Helado de agua", "Snacks", "Mogul", 600, [["unidad", 1], ["pack x 6", 5.4]]],
    ],
  },
  {
    name: "Kiosco y Cigarrillos",
    code: "KIO",
    supplier: "Kiosco Central",
    subcategories: ["Cigarrillos", "Pilas", "Accesorios"],
    items: [
      ["Cigarrillos Marlboro", "Cigarrillos", "Marlboro", 3500, [["unidad", 1], ["pack x 10", 9.2]]],
      ["Cigarrillos Camel", "Cigarrillos", "Camel", 3400, [["unidad", 1], ["pack x 10", 9.2]]],
      ["Cigarrillos Lucky Strike", "Cigarrillos", "Lucky Strike", 3400, [["unidad", 1], ["pack x 10", 9.2]]],
      ["Cigarrillos Parliament", "Cigarrillos", "Parliament", 3600, [["unidad", 1], ["pack x 10", 9.2]]],
      ["Encendedor", "Accesorios", "Bic", 900, [["unidad", 1], ["pack x 3", 2.6]]],
      ["Pilas AA", "Pilas", "Duracell", 1800, [["2 unidades", 1], ["4 unidades", 1.9]]],
      ["Pilas AAA", "Pilas", "Duracell", 1800, [["2 unidades", 1], ["4 unidades", 1.9]]],
      ["Cargador USB", "Accesorios", "Genérico", 3500, [["unidad", 1], ["pack x 2", 1.9]]],
      ["Auriculares", "Accesorios", "Genérico", 4500, [["unidad", 1], ["pack x 2", 1.9]]],
      ["Tarjeta de memoria", "Accesorios", "Kingston", 6500, [["32 GB", 1], ["64 GB", 1.6]]],
    ],
  },
];

const clientNames = [
  "María González",
  "Juan Pérez",
  "Lucía Rodríguez",
  "Carlos Fernández",
  "Ana Martínez",
  "Diego López",
  "Sofía Díaz",
  "Martín Sánchez",
  "Valentina Romero",
  "Nicolás Álvarez",
  "Camila Torres",
  "Sebastián Ruiz",
  "Julieta Ramírez",
  "Matías Flores",
  "Agustina Acosta",
  "Facundo Benítez",
  "Micaela Sosa",
  "Lautaro Medina",
  "Florencia Herrera",
  "Ramiro Castro",
];

const streetNames = [
  "Av. Rivadavia",
  "San Martín",
  "Belgrano",
  "Sarmiento",
  "Mitre",
  "9 de Julio",
  "Alsina",
  "Moreno",
  "Yrigoyen",
  "Roca",
];

function buildProductPlan() {
  const plan = [];
  for (const category of catalog) {
    for (const [name, subcategory, brand, basePrice, variants] of category.items) {
      for (const [label, factor] of variants) {
        plan.push({
          category: category.name,
          categoryCode: category.code,
          supplier: category.supplier,
          subcategory,
          brand,
          name,
          label,
          description: label === "unidad" ? name : `${name} ${label}`,
          salePrice: roundPrice(basePrice * factor),
        });
      }
    }
  }
  if (plan.length !== 200) {
    throw new Error(`El catalogo debe tener 200 productos y genero ${plan.length}`);
  }
  return plan;
}

async function cleanupBusiness(tx, businessId) {
  await tx.paymentVoucherAttempt.deleteMany({ where: { paymentVoucher: { businessId } } });
  await tx.paymentVoucher.deleteMany({ where: { businessId } });
  await tx.saleReturnItem.deleteMany({ where: { saleReturn: { businessId } } });
  await tx.saleReturn.deleteMany({ where: { businessId } });
  await tx.orderUpdate.deleteMany({ where: { businessId } });
  await tx.stockMovement.deleteMany({ where: { businessId } });
  await tx.cashMovement.deleteMany({ where: { businessId } });
  await tx.orderItem.deleteMany({ where: { order: { businessId } } });
  await tx.order.deleteMany({ where: { businessId } });
  await tx.cashboxSession.deleteMany({ where: { businessId } });
  await tx.user.deleteMany({ where: { businessId } });
  await tx.cashBox.deleteMany({ where: { businessId } });
  await tx.productImage.deleteMany({ where: { product: { businessId } } });
  await tx.productRanking.deleteMany({ where: { businessId } });
  await tx.shortcutConfig.deleteMany({ where: { businessId } });
  await tx.product.deleteMany({ where: { businessId } });
  await tx.client.deleteMany({ where: { businessId } });
  await tx.subcategory.deleteMany({ where: { businessId } });
  await tx.category.deleteMany({ where: { businessId } });
  await tx.brand.deleteMany({ where: { businessId } });
  await tx.supplier.deleteMany({ where: { businessId } });
  await tx.dailyUsage.deleteMany({ where: { businessId } });
  await tx.authorizedFiscalSnapshotGrant.deleteMany({ where: { businessId } });
  await tx.business.delete({ where: { id: businessId } });
}

async function main() {
  const productPlan = buildProductPlan();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.$transaction(async (tx) => {
    const customPlan = await tx.planDefinition.upsert({
      where: { name: "CUSTOM" },
      update: {
        description: "Plan personalizado con todas las funciones habilitadas",
        features: {
          hasAfipBilling: true,
          hasPublicCatalog: true,
          hasClientLedger: true,
          hasMultiCashbox: true,
          hasSupplierFilter: true,
          hasBudget: true,
          hasNegativeStock: true,
        },
        limits: {
          maxUsers: 999999,
          maxProducts: 999999,
          maxCashboxes: 999999,
          maxClients: 999999,
          dailySalesLimit: 999999,
          dailyProductsLimit: 999999,
          dailyClientsLimit: 999999,
        },
        isActive: true,
        displayOrder: 99,
      },
      create: {
        name: "CUSTOM",
        description: "Plan personalizado con todas las funciones habilitadas",
        features: {
          hasAfipBilling: true,
          hasPublicCatalog: true,
          hasClientLedger: true,
          hasMultiCashbox: true,
          hasSupplierFilter: true,
          hasBudget: true,
          hasNegativeStock: true,
        },
        limits: {
          maxUsers: 999999,
          maxProducts: 999999,
          maxCashboxes: 999999,
          maxClients: 999999,
          dailySalesLimit: 999999,
          dailyProductsLimit: 999999,
          dailyClientsLimit: 999999,
        },
        isActive: true,
        displayOrder: 99,
      },
    });

    const existing = await tx.business.findUnique({ where: { slug: DEMO_SLUG } });
    if (existing) {
      await cleanupBusiness(tx, existing.id);
    }

    const business = await tx.business.create({
      data: {
        name: BUSINESS_NAME,
        slug: DEMO_SLUG,
        planDefinitionId: customPlan.id,
        cuit: "20123456786",
        razonSocial: BUSINESS_NAME,
        inicioActividades: dateAR(2020, 2, 1, 9),
        condicionIva: "MONOTRIBUTO",
        address: "Av. Rivadavia 1234, CABA",
        ptoVenta: [1],
        cert: ARCA_CERT,
        key: ARCA_KEY,
        accountStatus: "ACTIVO",
        lastPaymentDate: dateAR(2026, 10, 1, 9),
        trialEndsAt: null,
        defaultInvoiceDueDays: 30,
        enableCustomerNotifications: true,
        enableLowStockAlerts: true,
        lowStockThreshold: 10,
        timezone: "America/Argentina/Buenos_Aires",
        brandPrimaryColor: "#0f766e",
        brandSecondaryColor: "#f59e0b",
      },
    });

    const cashbox = await tx.cashBox.create({
      data: {
        name: "Caja Principal",
        total: 0,
        businessId: business.id,
      },
    });

    const admin = await tx.user.create({
      data: {
        name: "Javier González",
        email: "admin@minegocio.com.ar",
        password: passwordHash,
        role: "ADMIN",
        emailVerified: new Date(),
        businessId: business.id,
        cashboxId: cashbox.id,
      },
    });

    const seller = await tx.user.create({
      data: {
        name: "Micaela Fernández",
        email: "vendedor@minegocio.com.ar",
        password: passwordHash,
        role: "USER",
        emailVerified: new Date(),
        businessId: business.id,
        cashboxId: cashbox.id,
      },
    });

    await tx.user.create({
      data: {
        name: "Lucía Romero",
        email: "superadmin@minegocio.com.ar",
        password: passwordHash,
        role: "SUPER_ADMIN",
        emailVerified: new Date(),
        businessId: business.id,
        cashboxId: cashbox.id,
      },
    });

    await tx.business.update({
      where: { id: business.id },
      data: { userId: admin.id },
    });

    const supplierIds = new Map();
    const supplierNames = [...new Set(catalog.map((category) => category.supplier))];
    for (const [index, name] of supplierNames.entries()) {
      const supplier = await tx.supplier.create({
        data: {
          name,
          email: `proveedor${index + 1}@demo.com.ar`,
          phone: `11-4567-${String(1000 + index).slice(-4)}`,
          discount: pick([0, 5, 10]),
          iva: 21,
          gain: pick([25, 30, 35]),
          businessId: business.id,
        },
      });
      supplierIds.set(name, supplier.id);
    }

    const categoryIds = new Map();
    const subcategoryIds = new Map();
    const brandIds = new Map();

    for (const categoryDef of catalog) {
      const category = await tx.category.create({
        data: { name: categoryDef.name, businessId: business.id },
      });
      categoryIds.set(categoryDef.name, category.id);

      for (const subcategoryName of categoryDef.subcategories) {
        const subcategory = await tx.subcategory.create({
          data: {
            name: subcategoryName,
            categoryId: category.id,
            businessId: business.id,
          },
        });
        subcategoryIds.set(`${categoryDef.name}:${subcategoryName}`, subcategory.id);
      }
    }

    const brandNames = [...new Set(catalog.flatMap((category) => category.items.map((item) => item[2])))];
    for (const name of brandNames) {
      const brand = await tx.brand.create({
        data: { name, businessId: business.id },
      });
      brandIds.set(name, brand.id);
    }

    const products = [];
    let productSequence = 0;
    for (const item of productPlan) {
      productSequence += 1;
      const costPrice = Math.max(100, Math.round(item.salePrice * (0.68 + rng() * 0.1)));
      const gain = Math.round(((item.salePrice - costPrice) / costPrice) * 100);
      const product = await tx.product.create({
        data: {
          code: `${item.categoryCode}-${String(productSequence).padStart(4, "0")}`,
          codebar: ean13(`779${String(100000000 + productSequence).slice(-9)}`),
          description: item.description,
          brandId: brandIds.get(item.brand) ?? null,
          categoryId: categoryIds.get(item.category) ?? null,
          subCategoryId: subcategoryIds.get(`${item.category}:${item.subcategory}`) ?? null,
          price: costPrice,
          salePrice: item.salePrice,
          gain,
          amount: 0,
          unit: "unidad",
          client_bonus: 0,
          supplierId: supplierIds.get(item.supplier) ?? null,
          businessId: business.id,
          catalog: true,
          details: `Producto de ${item.category.toLowerCase()} para venta minorista.`,
          creation_date: dateAR(2026, 0, 2, 9, productSequence % 60),
          last_update: dateAR(2026, 10, 20, 9, productSequence % 60),
        },
      });
      products.push({
        ...product,
        categoryName: item.category,
      });
    }

    const clients = [];
    for (let index = 0; index < clientNames.length; index += 1) {
      const ivaRoll = index % 7;
      const ivaCondition = ivaRoll === 0
        ? "Responsable Inscripto"
        : ivaRoll === 1
          ? "Monotributista"
          : ivaRoll === 2
            ? "Exento"
            : "Consumidor Final";
      const documentType = ivaCondition === "Consumidor Final" || ivaCondition === "Exento" ? "DNI" : "CUIT";
      const documentNumber = documentType === "CUIT"
        ? makeCuit(index + 1)
        : String(30000000 + index * 173);
      const client = await tx.client.create({
        data: {
          name: clientNames[index],
          address: `${streetNames[index % streetNames.length]} ${100 + index * 37}, CABA`,
          cellPhone: `11-5555-${String(1000 + index).slice(-4)}`,
          cuit: documentType === "CUIT" ? documentNumber : null,
          ivaCondition,
          fiscalDocumentType: documentType,
          fiscalDocumentNumber: documentNumber,
          email: `cliente${String(index + 1).padStart(2, "0")}@demo.com.ar`,
          balance: 0,
          date: dateAR(2025, index % 12, 3 + (index % 20), 10),
          last_update: dateAR(2026, 10, 20, 10),
          businessId: business.id,
        },
      });
      clients.push(client);
    }

    const sessions = [];
    for (let month = 0; month < 11; month += 1) {
      const isNovember = month === 10;
      const endDay = isNovember ? 24 : lastDayOfMonth(YEAR, month);
      const session = await tx.cashboxSession.create({
        data: {
          cashboxId: cashbox.id,
          userId: admin.id,
          businessId: business.id,
          startTime: dateAR(YEAR, month, 1, 8, 30),
          endTime: dateAR(YEAR, month, endDay, 20, 0),
          initialBalance: 0,
          finalBalance: 0,
          status: "CLOSED",
        },
      });
      sessions.push(session);
    }

    const openSession = await tx.cashboxSession.create({
      data: {
        cashboxId: cashbox.id,
        userId: admin.id,
        businessId: business.id,
        startTime: dateAR(2026, 10, 25, 9, 0),
        initialBalance: 50000,
        finalBalance: null,
        status: "OPEN",
      },
    });

    const sessionStats = new Map(
      sessions.map((session) => [
        session.id,
        { totalSales: 0, totalDiscounts: 0, orderCount: 0, paymentMethods: {} },
      ]),
    );
    const ranking = new Map();
    const usage = new Map();
    const soldByProduct = new Map();
    const clientBalance = new Map(clients.map((client) => [client.id, 0]));

    const paidMethods = ["Efectivo", "Debito", "Credito 1 pago", "Transferencia", "MercadoPago"];
    const partialMethods = ["Transferencia", "Debito", "MercadoPago"];
    const monthOffsets = [0, 4, 8];

    for (let clientIndex = 0; clientIndex < clients.length; clientIndex += 1) {
      const client = clients[clientIndex];
      const pattern = clientIndex % 4;
      const states = pattern === 0
        ? ["pago", "pago", "pago"]
        : pattern === 1
          ? ["pago", "inpago", "pago"]
          : pattern === 2
            ? ["pago", "parcial", "pago"]
            : ["inpago", "parcial", "pago"];

      for (let orderIndex = 0; orderIndex < 3; orderIndex += 1) {
        const month = (clientIndex + monthOffsets[orderIndex]) % 11;
        const day = 3 + ((clientIndex * 7 + orderIndex * 5) % 20);
        const date = dateAR(YEAR, month, day, 9 + ((clientIndex + orderIndex) % 9), (clientIndex * 13) % 60);
        const state = states[orderIndex];
        const session = sessions[month];

        const selected = [];
        const selectedIds = new Set();
        const addProduct = (product) => {
          if (!product || selectedIds.has(product.id)) return;
          selectedIds.add(product.id);
          selected.push(product);
        };

        if (rng() < 0.7) {
          const fiambres = products.filter((product) => product.categoryName === "Fiambres y Quesos");
          addProduct(pick(fiambres));
        }
        if (rng() < 0.55) {
          const bebidas = products.filter((product) => product.categoryName === "Bebidas");
          addProduct(pick(bebidas));
        }
        const desiredItems = randomInt(3, 6);
        while (selected.length < desiredItems) {
          addProduct(pick(products));
        }

        const items = selected.map((product) => {
          const quantity = product.salePrice > 4000 ? randomInt(1, 2) : randomInt(1, 3);
          return {
            product,
            quantity,
            subTotal: product.salePrice * quantity,
          };
        });

        const subtotal = items.reduce((sum, item) => sum + item.subTotal, 0);
        const discountPercentage = rng() < 0.18 ? pick([5, 10]) : 0;
        const discountAmount = Math.round(subtotal * discountPercentage * 0.01);
        const total = subtotal - discountAmount;

        let paidStatus = state === "pago" ? "pago" : "inpago";
        let paymentMethod = null;
        let paymentMethod2 = null;
        let totalMethod2 = null;
        let partialAmount = 0;
        const cashMovements = [];

        if (state === "pago") {
          if (rng() < 0.22) {
            paymentMethod = pick(["Efectivo", "Transferencia", "MercadoPago"]);
            paymentMethod2 = pick(["Debito", "Credito 1 pago", "Efectivo"]);
            totalMethod2 = Math.max(1, Math.round(total * (0.2 + rng() * 0.3)));
            if (totalMethod2 >= total) totalMethod2 = total - 1;
            if (paymentMethod === "Efectivo") {
              cashMovements.push({ total: total - totalMethod2, paidMethod: paymentMethod });
            }
            if (paymentMethod2 === "Efectivo") {
              cashMovements.push({ total: totalMethod2, paidMethod: paymentMethod2 });
            }
          } else {
            paymentMethod = pick(paidMethods);
            if (paymentMethod === "Efectivo") {
              cashMovements.push({ total, paidMethod: paymentMethod });
            }
          }
        } else if (state === "parcial") {
          paymentMethod = pick(partialMethods);
          partialAmount = Math.max(1, Math.round(total * (0.3 + rng() * 0.3)));
          if (partialAmount >= total) partialAmount = total - 1;
          cashMovements.push({ total: partialAmount, paidMethod: paymentMethod });
        }

        const status = state === "pago"
          ? (rng() < 0.5 ? "entregado" : "confirmado")
          : "confirmado";

        const order = await tx.order.create({
          data: {
            date,
            total,
            status,
            paidStatus,
            notes: pick([null, "Pedido telefónico", "Entrega en domicilio", "Cliente habitual"]),
            seller: rng() < 0.5 ? admin.email : seller.email,
            paymentMethod,
            paymentMethod2,
            totalMethod2,
            discountPercentage,
            discountAmount,
            clientId: client.id,
            businessId: business.id,
            clientIvaCondition: client.ivaCondition,
            clientDocumentType: client.fiscalDocumentType,
            clientDocumentNumber: client.fiscalDocumentNumber,
            billType: "Factura C",
            cashboxSessionId: session.id,
            items: {
              create: items.map((item) => ({
                productId: item.product.id,
                code: item.product.code,
                description: item.product.description,
                costPrice: item.product.price,
                price: item.product.salePrice,
                quantity: item.quantity,
                subTotal: item.subTotal,
                addedAt: date,
              })),
            },
          },
        });

        await tx.stockMovement.createMany({
          data: items.map((item) => ({
            type: "SALE",
            quantity: -item.quantity,
            date,
            productId: item.product.id,
            orderId: order.id,
            businessId: business.id,
            reason: `Venta #${order.id.slice(-6)}`,
          })),
        });

        for (const movement of cashMovements) {
          const createdMovement = await tx.cashMovement.create({
            data: {
              total: movement.total,
              seller: order.seller,
              paidMethod: movement.paidMethod,
              date,
              businessId: business.id,
              orderId: order.id,
              cashboxSessionId: session.id,
            },
          });

          if (state === "parcial") {
            await tx.paymentVoucher.create({
              data: {
                cashMovementId: createdMovement.id,
                businessId: business.id,
                status: "NOT_REQUIRED",
                amount: movement.total,
                billType: "Remito",
                currentAttempt: 0,
                createdAt: date,
              },
            });
          }
        }

        for (const item of items) {
          const key = `${item.product.id}:${YEAR}:${month + 1}`;
          const current = ranking.get(key) ?? {
            productId: item.product.id,
            month: month + 1,
            year: YEAR,
            totalSold: 0,
            totalIncome: 0,
          };
          current.totalSold += item.quantity;
          current.totalIncome += item.quantity * item.product.salePrice;
          ranking.set(key, current);

          soldByProduct.set(
            item.product.id,
            (soldByProduct.get(item.product.id) ?? 0) + item.quantity,
          );
        }

        const usageKey = `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        usage.set(usageKey, (usage.get(usageKey) ?? 0) + 1);

        if (state === "inpago") {
          clientBalance.set(client.id, (clientBalance.get(client.id) ?? 0) + total);
        } else if (state === "parcial") {
          clientBalance.set(
            client.id,
            (clientBalance.get(client.id) ?? 0) + (total - partialAmount),
          );
        }

        const stats = sessionStats.get(session.id);
        stats.totalSales += total;
        stats.totalDiscounts += discountAmount;
        stats.orderCount += 1;
        if (order.paymentMethod) {
          const firstAmount = total - (order.totalMethod2 ?? 0);
          stats.paymentMethods[order.paymentMethod] =
            (stats.paymentMethods[order.paymentMethod] ?? 0) + firstAmount;
        }
        if (order.paymentMethod2 && (order.totalMethod2 ?? 0) > 0) {
          stats.paymentMethods[order.paymentMethod2] =
            (stats.paymentMethods[order.paymentMethod2] ?? 0) + (order.totalMethod2 ?? 0);
        }
      }
    }

    let lastClosedFinalBalance = 0;
    for (const session of sessions) {
      const stats = sessionStats.get(session.id);
      const expectedFinalBalance = session.initialBalance + (stats.paymentMethods["Efectivo"] ?? 0);
      lastClosedFinalBalance = expectedFinalBalance;
      await tx.cashboxSession.update({
        where: { id: session.id },
        data: {
          finalBalance: expectedFinalBalance,
          zReport: {
            totalSales: stats.totalSales,
            totalDiscounts: stats.totalDiscounts,
            totalReturns: 0,
            netTotal: stats.totalSales,
            orderCount: stats.orderCount,
            returnCount: 0,
            paymentMethods: stats.paymentMethods,
            expectedFinalBalance,
            declaredFinalBalance: expectedFinalBalance,
            difference: 0,
          },
        },
      });
    }

    await tx.cashBox.update({
      where: { id: cashbox.id },
      data: { total: lastClosedFinalBalance },
    });

    for (const product of products) {
      const sold = soldByProduct.get(product.id) ?? 0;
      await tx.product.update({
        where: { id: product.id },
        data: { amount: sold + randomInt(25, 120) },
      });
    }

    for (const client of clients) {
      await tx.client.update({
        where: { id: client.id },
        data: {
          balance: clientBalance.get(client.id) ?? 0,
          last_update: dateAR(2026, 10, 24, 18),
        },
      });
    }

    await tx.productRanking.createMany({
      data: [...ranking.values()].map((row) => ({
        productId: row.productId,
        businessId: business.id,
        month: row.month,
        year: row.year,
        totalSold: row.totalSold,
        totalIncome: row.totalIncome,
      })),
    });

    await tx.dailyUsage.createMany({
      data: [...usage.entries()].map(([key, salesCount]) => {
        const [year, month, day] = key.split("-").map(Number);
        return {
          businessId: business.id,
          date: new Date(Date.UTC(year, month - 1, day)),
          salesCount,
          productsCreated: 0,
          clientsCreated: 0,
        };
      }),
    });

    await tx.shortcutConfig.createMany({
      data: products.slice(0, 8).map((product, index) => ({
        businessId: business.id,
        key: String(index + 1),
        productId: product.id,
      })),
    });

    if (process.env.DEMO_SEED_ROLLBACK === "1") {
      throw new Error("__DEMO_SEED_ROLLBACK__");
    }

    console.log("");
    console.log("Seed de demo completado.");
    console.log(`Negocio: ${BUSINESS_NAME} (${DEMO_SLUG})`);
    console.log(`Plan: CUSTOM (todas las features)`);
    console.log(`Productos: ${products.length}`);
    console.log(`Clientes: ${clients.length}`);
    console.log(`Sesiones de caja: ${sessions.length} cerradas + 1 abierta`);
    console.log("");
    console.log("Usuarios:");
    console.log(`  ADMIN       admin@minegocio.com.ar / ${DEMO_PASSWORD}`);
    console.log(`  VENDEDOR    vendedor@minegocio.com.ar / ${DEMO_PASSWORD}`);
    console.log(`  SUPER_ADMIN superadmin@minegocio.com.ar / ${DEMO_PASSWORD}`);
    console.log("");
    if (!ARCA_CERT || !ARCA_KEY) {
      console.log("ARCA: no se cargo certificado ni clave de testing.");
      console.log("Cargalos manualmente desde Configuracion > ARCA antes de facturar.");
    }
    console.log(`Caja abierta de demo: ${openSession.id}`);
    console.log("");
  }, { maxWait: 20000, timeout: 240000 });
}

const dryRun = process.argv.includes("--dry-run");

if (dryRun) {
  const plan = buildProductPlan();
  console.log(`Productos planificados: ${plan.length}`);
  console.log(`Clientes planificados: ${clientNames.length}`);
  console.log(`Ventas planificadas: ${clientNames.length * 3}`);
  console.log(`Slug: ${DEMO_SLUG}`);
  process.exit(0);
}

main()
  .catch((error) => {
    if (error instanceof Error && error.message === "__DEMO_SEED_ROLLBACK__") {
      console.log("Validacion del seed OK. Transaccion revertida, no se guardaron datos.");
      return;
    }
    console.error("Seed de demo fallo:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
