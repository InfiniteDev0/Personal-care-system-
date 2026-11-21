// The shapes the Java API sends back (see apps/api/README.md). Money arrives as numbers in KES.

export type Role = "CUSTOMER" | "ADMIN";
export type SkinType = "DRY" | "OILY" | "COMBINATION" | "SENSITIVE" | "NORMAL";
export type HairType = "STRAIGHT" | "WAVY" | "CURLY" | "COILY";
export type Gender = "FEMALE" | "MALE" | "OTHER" | "PREFER_NOT_TO_SAY";
export type OrderStatus = "PENDING" | "PAID" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";
export type PaymentMethod = "MPESA" | "CARD" | "CASH_ON_DELIVERY";

export type User = { id: number; name: string; email: string; role: Role; avatarUrl: string | null };
export type AuthResponse = { token: string; tokenType: string; expiresIn: number; user: User };

export type Page<T> = { items: T[]; page: number; size: number; total: number; totalPages: number };

export type ProductSummary = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  category: string;
  subCategory: string;
  price: number;
  finalPrice: number;
  discountPercent: number;
  sizeCount: number;
  defaultSku: string | null;
  defaultLabel: string | null;
  isNew: boolean;
  isBestSeller: boolean;
  image: string | null;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  status: string;
  skinTypes: string[];
  concerns: string[];
  flags: string[];
};

export type Variant = {
  sku: string;
  label: string;
  size: number;
  unit: string;
  price: number;
  finalPrice: number;
  stock: number;
  inStock: boolean;
  isDefault: boolean;
};

export type ProductDetail = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string;
  category: string;
  subCategory: string;
  basePrice: number;
  discountPercent: number;
  status: string;
  isNew: boolean;
  isBestSeller: boolean;
  skinTypes: string[];
  hairTypes: string[];
  concerns: string[];
  keyIngredients: string[];
  flags: string[];
  howToUse: string;
  tags: string[];
  images: string[];
  attributes: Record<string, string>;
  variants: Variant[];
  rating: number;
  reviewCount: number;
  totalStock: number;
  createdAt: string;
  updatedAt: string;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
  accent: string;
  displayOrder: number;
  subCategories: { slug: string; name: string }[];
};

export type Review = {
  id: string;
  userName: string;
  skinType: string | null;
  rating: number;
  title: string | null;
  comment: string | null;
  verifiedPurchase: boolean;
  createdAt: string;
};

export type CartLine = {
  id: number;
  productId: string;
  slug: string | null;
  name: string;
  category: string | null;
  image: string | null;
  sku: string;
  label: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  available: boolean;
};

export type Cart = {
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  freeShippingFrom: number;
  amountToFreeShipping: number;
  currency: string;
};

export type OrderItem = {
  productId: string;
  sku: string;
  productName: string;
  category: string;
  variantLabel: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type Order = {
  id: number;
  orderNumber: string;
  userId: number;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  currency: string;
  shippingName: string | null;
  shippingPhone: string | null;
  shippingAddress: string | null;
  shippingCity: string | null;
  shippingCountry: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payment: {
    method: PaymentMethod;
    status: string;
    reference: string;
    cardLast4: string | null;
    mpesaPhone: string | null;
    paidAt: string | null;
  } | null;
};

export type OrderSummary = {
  id: number;
  orderNumber: string;
  userId: number;
  customerName: string | null;
  status: OrderStatus;
  total: number;
  currency: string;
  itemCount: number;
  createdAt: string;
};

export type Device = { type: string; os: string | null; browser: string | null; firstSeen: string; lastSeen: string };

export type Profile = {
  id: number;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  city: string | null;
  country: string | null;
  avatarUrl: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  age: number | null;
  skinType: SkinType | null;
  hairType: HairType | null;
  concerns: string[];
  preferredCategories: string[];
  memberSince: string;
  tenureDays: number;
  lastLoginAt: string | null;
  devicesRegistered: number;
  devices: Device[];
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
};

export type WishlistItem = { product: ProductSummary; addedAt: string };

export type DashboardStats = {
  currency: string;
  totalSales: number;
  orderCount: number;
  averageOrder: number;
  customers: number;
  activeUsers: number;
  activeDays: number;
  newCustomers: number;
  lowStockVariants: number;
  salesLast30: number;
  salesPrev30: number;
  ordersLast30: number;
  ordersPrev30: number;
  activePrev30: number;
  topCategories: { category: string; revenue: number; units: number }[];
  salesByMonth: { month: string; sales: number; orders: number }[];
};

export type InventoryRow = {
  productId: string;
  productName: string;
  slug: string;
  category: string;
  status: string;
  sku: string;
  label: string;
  price: number;
  stock: number;
  level: "OUT" | "LOW" | "OK";
};

export type CustomerRow = {
  id: number;
  name: string;
  email: string;
  city: string | null;
  skinType: string | null;
  hairType: string | null;
  memberSince: string;
  lastLoginAt: string | null;
  orders: number;
  totalSpent: number;
  lastOrderAt: string | null;
  devices: number;
};

export type CustomerDetail = { profile: Profile; orders: OrderSummary[] };
