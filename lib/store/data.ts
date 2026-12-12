/**
 * Store constants, and the one sample of each record a new store starts with.
 * Every sample is named "Sample …" so nobody mistakes it for a real sale.
 */

import type { StoreCustomer, StoreOrder, StorePayout, StoreProduct } from "./types"

export const STORE_CATEGORIES = ["All", "Digital", "Courses", "Tickets", "Services", "Memberships"]

const SAMPLE_PRICE = 10

export const SAMPLE_PRODUCT: Omit<StoreProduct, "id"> = {
  title: "Sample product",
  category: "Digital",
  type: "Digital Product",
  // A draft, so the sample never shows on the public storefront.
  status: "Draft",
  price: SAMPLE_PRICE,
  sales: 1,
  image: "/placeholder.svg",
  included: ["This is a sample. Edit it or delete it."],
}

export const SAMPLE_ORDER: Omit<StoreOrder, "id" | "productId" | "createdAt"> = {
  buyerName: "Sample buyer",
  buyerEmail: "buyer@example.com",
  amount: SAMPLE_PRICE,
  feeRate: 0,
  status: "Paid",
  paymentMethod: "Sample card",
  access: "Sample access",
}

export const SAMPLE_CUSTOMER: Omit<StoreCustomer, "id"> = {
  name: "Sample customer",
  email: "buyer@example.com",
  type: "One-time",
  spent: SAMPLE_PRICE,
  orders: 1,
}

export const SAMPLE_PAYOUT: Omit<StorePayout, "id" | "date"> = {
  bankLabel: "Sample bank",
  amount: SAMPLE_PRICE,
  status: "Pending",
}

/** The old demo set every store used to get. Cleared out when a store switches to the samples. */
export const LEGACY_DEMO_IDS = {
  products: ["growth-playbook", "ui-masterclass", "brand-audit", "notion-os"],
  orders: ["ORD-8492", "ORD-8471", "ORD-8455", "ORD-8440"],
  customers: ["alex-rivera", "maya-lin", "devon-brooks"],
  payouts: ["payout-1201", "payout-1117"],
  storeName: "J Creator Store",
  bankLast4: "4821",
}
