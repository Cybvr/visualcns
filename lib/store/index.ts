/**
 * Store data access + helpers. The UI imports only from here.
 *
 * Migration seam: `useStoreData` returns the static demo data today. When the
 * store goes dynamic, change this one function to subscribe to Firestore (like
 * lib/customers.ts) and return the same shape — no component needs to change.
 */

import { STORE_BANK, STORE_CATEGORIES, STORE_CUSTOMER_STATS, STORE_CUSTOMERS, STORE_INFO, STORE_LATEST_ORDER, STORE_ORDERS, STORE_PAYOUTS, STORE_PRODUCTS, STORE_WALLET } from "./data"
import type { StoreBankAccount, StoreCustomer, StoreCustomerStats, StoreInfo, StoreOrder, StorePayout, StoreProduct, StoreStats, StoreWallet } from "./types"

export * from "./types"
export { STORE_BANK, STORE_CATEGORIES, STORE_CUSTOMER_STATS, STORE_CUSTOMERS, STORE_INFO, STORE_LATEST_ORDER, STORE_ORDERS, STORE_PAYOUTS, STORE_PRODUCTS, STORE_WALLET } from "./data"

export const DEFAULT_FEE_RATE = 0.05

export const money = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("")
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
  orders: StoreOrder[]
  latestOrder: StoreOrder
  stats: StoreStats
  customers: StoreCustomer[]
  customerStats: StoreCustomerStats
  wallet: StoreWallet
  payouts: StorePayout[]
  bank: StoreBankAccount
}

/** Single source the store UI reads from. Static now; swap the body for a live subscription later. */
export function useStoreData(): StoreData {
  const products = STORE_PRODUCTS
  return {
    store: STORE_INFO,
    products,
    categories: STORE_CATEGORIES,
    orders: STORE_ORDERS,
    latestOrder: STORE_LATEST_ORDER,
    stats: computeStats(products),
    customers: STORE_CUSTOMERS,
    customerStats: STORE_CUSTOMER_STATS,
    wallet: STORE_WALLET,
    payouts: STORE_PAYOUTS,
    bank: STORE_BANK,
  }
}
