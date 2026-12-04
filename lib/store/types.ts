/** Store / eCommerce domain types, shared by the static demo data and, later, the live source. */

export type StoreProductStatus = "Published" | "Draft"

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
}

export type StoreInfo = {
  /** Public store URL without scheme, e.g. "store.app/j". */
  url: string
  /** Seller's display name / avatar initial. */
  sellerName: string
}

export type StoreOrder = {
  id: string
  productId: string
  buyerName: string
  buyerEmail: string
  /** Gross amount the buyer paid. */
  amount: number
  /** Platform fee as a fraction of the sale, e.g. 0.05. */
  feeRate: number
  paymentMethod: string
  access: string
  /** Epoch milliseconds. */
  createdAt: number
}

export type StoreStats = {
  products: number
  totalSales: number
  revenue: number
}
