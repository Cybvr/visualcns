/**
 * Store data access + helpers. The UI imports only from here.
 *
 * Migration seam: `useStoreData` returns the static demo data today. When the
 * store goes dynamic, change this one function to subscribe to Firestore (like
 * lib/customers.ts) and return the same shape — no component needs to change.
 */

import { STORE_CATEGORIES, STORE_INFO, STORE_LATEST_ORDER, STORE_PRODUCTS } from "./data"
import type { StoreInfo, StoreOrder, StoreProduct, StoreStats } from "./types"

export * from "./types"
export { STORE_CATEGORIES, STORE_INFO, STORE_LATEST_ORDER, STORE_PRODUCTS } from "./data"

export const DEFAULT_FEE_RATE = 0.05

export const money = (value: number) => `$${value.toFixed(2)}`
export const feeOf = (price: number, rate: number = DEFAULT_FEE_RATE) => +(price * rate).toFixed(2)
export const netOf = (price: number, rate: number = DEFAULT_FEE_RATE) => +(price - feeOf(price, rate)).toFixed(2)
export const fileLabel = (title: string) => `${title.replace(/\s+/g, "_")}_v2.zip`

export function computeStats(products: StoreProduct[]): StoreStats {
  return {
    products: products.length,
    totalSales: products.reduce((sum, product) => sum + product.sales, 0),
    revenue: products.reduce((sum, product) => sum + product.price * product.sales, 0),
  }
}

export type StoreData = {
  store: StoreInfo
  products: StoreProduct[]
  categories: string[]
  latestOrder: StoreOrder
  stats: StoreStats
}

/** Single source the store UI reads from. Static now; swap the body for a live subscription later. */
export function useStoreData(): StoreData {
  const products = STORE_PRODUCTS
  return {
    store: STORE_INFO,
    products,
    categories: STORE_CATEGORIES,
    latestOrder: STORE_LATEST_ORDER,
    stats: computeStats(products),
  }
}
