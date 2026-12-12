/**
 * Store data access + helpers. The UI imports only from here.
 *
 * `useStoreData(scope)` subscribes to the live Firestore source in ./live and
 * returns the same shape the UI has always used (plus `loading`). Pass the
 * company's scope; the hook returns empty data until it resolves. Set
 * `publicOnly` for the buyer-facing storefront: only Published products load,
 * and the private orders/customers/payouts/finance are left untouched.
 */

"use client"

import { useEffect, useMemo, useState } from "react"

import { STORE_CATEGORIES } from "./data"
import * as live from "./live"
import type { StoreScope } from "./live"
import type { StoreBankAccount, StoreCustomer, StoreInfo, StoreOrder, StorePayout, StoreProduct, StoreStats, StoreWallet } from "./types"

export * from "./types"
export type { StoreScope } from "./live"
export { STORE_CATEGORIES } from "./data"
export {
  addProduct, updateProduct, deleteProduct,
  putOrder, deleteOrder, renameOrder,
  addCustomer, deleteCustomer, deletePayout,
  saveSettings, saveFinance, ensureSamples,
  type ProductInput, type StoreCustomerInput,
} from "./live"

/** The cut the platform takes from each sale. The eCommerce plans charge none, so sales keep the full amount. */
export const DEFAULT_FEE_RATE = 0

/** The order's lines: its items, or the one product of an older order. */
export function orderLines(order: StoreOrder): Array<{ productId: string; quantity: number; price: number }> {
  return order.items?.length ? order.items : order.productId ? [{ productId: order.productId, quantity: 1, price: order.amount }] : []
}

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
  customerStats: { totalBuyers: number; activeSubscribers: number }
  wallet: StoreWallet
  payouts: StorePayout[]
  bank: StoreBankAccount
}

const EMPTY_INFO: StoreInfo = { url: "", sellerName: "S", storeName: "Store", bio: "", verified: false }
const EMPTY_WALLET: StoreWallet = { available: 0, pending: 0 }
const EMPTY_BANK: StoreBankAccount = { bankName: "", last4: "", currency: "USD", verified: false, isDefault: true, accountHolder: "", routing: "", autoPayoutWeekly: false }
const EMPTY_ORDER: StoreOrder = { id: "", productId: "", buyerName: "", buyerEmail: "", amount: 0, feeRate: DEFAULT_FEE_RATE, status: "Paid", paymentMethod: "", access: "", createdAt: 0 }

/**
 * Single source the store UI reads from. Live now: subscribes to Firestore for
 * the given company and keeps the same StoreData shape, with a `loading` flag.
 */
export function useStoreData(scope: StoreScope | null, options: { publicOnly?: boolean } = {}): StoreData & { loading: boolean } {
  const publicOnly = options.publicOnly ?? false
  const agencyId = scope?.agencyId ?? ""
  const companyId = scope?.companyId ?? ""

  const [products, setProducts] = useState<StoreProduct[]>([])
  const [orders, setOrders] = useState<StoreOrder[]>([])
  const [customers, setCustomers] = useState<StoreCustomer[]>([])
  const [payouts, setPayouts] = useState<StorePayout[]>([])
  const [info, setInfo] = useState<StoreInfo | null>(null)
  const [finance, setFinance] = useState<{ wallet: StoreWallet; bank: StoreBankAccount } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!companyId) {
      setProducts([]); setOrders([]); setCustomers([]); setPayouts([]); setInfo(null); setFinance(null); setLoading(false)
      return
    }
    setLoading(true)
    const scoped: StoreScope = { agencyId, companyId }
    const unsubscribe: Array<() => void> = [
      live.watchProducts(scoped, publicOnly, (items) => { setProducts(items); setLoading(false) }, () => { setProducts([]); setLoading(false) }),
      live.watchSettings(companyId, setInfo, () => setInfo(null)),
    ]
    if (!publicOnly) {
      unsubscribe.push(
        live.watchOrders(scoped, setOrders, () => setOrders([])),
        live.watchCustomers(scoped, setCustomers, () => setCustomers([])),
        live.watchPayouts(scoped, setPayouts, () => setPayouts([])),
        live.watchFinance(companyId, setFinance, () => setFinance(null)),
      )
    }
    return () => unsubscribe.forEach((stop) => stop())
  }, [agencyId, companyId, publicOnly])

  return useMemo(() => ({
    store: info ?? EMPTY_INFO,
    products,
    categories: STORE_CATEGORIES,
    orders,
    latestOrder: orders[0] ?? EMPTY_ORDER,
    stats: computeStats(products),
    customers,
    customerStats: { totalBuyers: customers.length, activeSubscribers: customers.filter((customer) => customer.type === "Subscriber").length },
    wallet: finance?.wallet ?? EMPTY_WALLET,
    payouts,
    bank: finance?.bank ?? EMPTY_BANK,
    loading,
  }), [info, products, orders, customers, payouts, finance, loading])
}
