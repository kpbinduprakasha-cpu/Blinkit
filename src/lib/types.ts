export type StoreType = "express" | "longtail" | "night" | "pharmacy";

export interface Store {
  id: number;
  name: string;
  type: StoreType;
  prep_minutes: number;
  stress_level: number;
  is_disrupted: boolean;
  distance_m: number;
}

export interface Category {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  emoji: string;
  sort: number;
}

export interface DeliveryLocation {
  label: string;
  lat: number;
  lng: number;
  storeId: number | null;
  etaMinutes: number | null;
  addressId?: number | null;
}

export interface ProductCard {
  productId: number;
  variantId: number;
  name: string;
  brand: string;
  imageUrl?: string | null;
  imageCredit?: import("./product-images").ProductImageCredit | null;
  unit: string;
  emoji: string;
  price: number;
  mrp: number;
  stock: number;
  maxPerOrder: number;
  categoryId: number;
}

export interface CartLine {
  variantId: number;
  qty: number;
}

export interface PricingRules {
  delivery: { fee: number; freeAbove: number };
  handling: { fee: number };
  smallCart: { fee: number; below: number };
  surge: { byStress: number[]; waivedAbove: number };
  tips: number[];
  donation: number;
}

export interface BillLine {
  variantId: number;
  productId: number;
  name: string;
  unit: string;
  emoji: string;
  qty: number;
  unitPrice: number;
  mrp: number;
  lineTotal: number;
}

export interface Bill {
  lines: BillLine[];
  itemsTotal: number;
  mrpTotal: number;
  savings: number;
  deliveryFee: number;
  deliveryFeeWaived: boolean;
  handlingFee: number;
  smallCartFee: number;
  surgeFee: number;
  tip: number;
  donation: number;
  grandTotal: number;
}

export type LineOutcome =
  | { variantId: number; status: "ok" }
  | { variantId: number; status: "capped"; grantedQty: number }
  | { variantId: number; status: "unavailable" };

export interface PricedCart {
  storeId: number;
  bill: Bill;
  outcomes: LineOutcome[];
  dropped: number[];
}

export type OrderStatus =
  | "placed"
  | "confirmed"
  | "packing"
  | "out_for_delivery"
  | "arrived"
  | "delivered"
  | "cancelled";
