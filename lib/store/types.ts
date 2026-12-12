/** Store / eCommerce domain types, shared by the static demo data and, later, the live source. */

export type StoreProductStatus = "Published" | "Draft" | "Unlisted"

export type StoreProduct = {
  id: string
  title: string
  /** Filter bucket shown in the storefront chips, e.g. "Digital", "Courses". */
  category: string
  /** Human label for the kind of product, e.g. "Digital Product", "Online Course". */
  type: string
  status: StoreProductStatus
  price: number
  /** Optional strike-through / original price. */
  compareAt?: number
  sales: number
  image: string
  /** Bullet points shown on the product page. */
  included: string[]
  /** Free-form labels for organising products. */
  tags?: string[]
}

export type StoreInfo = {
  /** Public store URL without scheme, e.g. "store.app/j". */
  url: string
  /** Seller's display name / avatar initial. */
  sellerName: string
  /** Public storefront name, e.g. "J Creator Store". */
  storeName: string
  /** Short storefront bio shown under the name. */
  bio: string
  verified: boolean
}

export type StoreOrderStatus = "Paid" | "Pending" | "Refunded"

/** One line on an order: a product, how many, and the price it was sold at. */
export type StoreOrderItem = {
  productId: string
  quantity: number
  price: number
}

export type StoreOrderFulfillment = "Unfulfilled" | "Fulfilled"

export type StoreOrder = {
  id: string
  productId: string
  buyerName: string
  buyerEmail: string
  /** Gross amount the buyer paid. */
  amount: number
  /** Platform fee as a fraction of the sale, e.g. 0.05. 0 when the store plan charges no transaction fees. */
  feeRate: number
  status: StoreOrderStatus
  paymentMethod: string
  access: string
  /** Epoch milliseconds. */
  createdAt: number
  /** The order's lines. Older single-product orders fall back to `productId`. */
  items?: StoreOrderItem[]
  fulfillment?: StoreOrderFulfillment
  /** Where the order came from, e.g. "Online Store" or "Draft Orders". */
  channel?: string
  tags?: string[]
  note?: string
}

export type StoreStats = {
  products: number
  totalSales: number
  revenue: number
}

export type StoreCustomerType = "Subscriber" | "One-time"

export type StoreCustomer = {
  id: string
  name: string
  email: string
  type: StoreCustomerType
  spent: number
  orders: number
}

export type StoreCustomerStats = {
  totalBuyers: number
  activeSubscribers: number
}

export type StoreWallet = {
  available: number
  pending: number
}

export type StorePayoutStatus = "Paid" | "Pending"

export type StorePayout = {
  id: string
  /** Epoch milliseconds. */
  date: number
  bankLabel: string
  amount: number
  status: StorePayoutStatus
}

export type StoreBankAccount = {
  bankName: string
  last4: string
  currency: string
  verified: boolean
  isDefault: boolean
  accountHolder: string
  routing: string
  autoPayoutWeekly: boolean
}
