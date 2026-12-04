/**
 * Static demo data for the store flow. This is the ONLY file to replace when
 * moving from static to dynamic: swap these constants for a Firestore read in
 * lib/store/index.ts (useStoreData) and the UI stays unchanged.
 */

import type { StoreBankAccount, StoreCustomer, StoreCustomerStats, StoreInfo, StoreOrder, StorePayout, StoreProduct, StoreWallet } from "./types"

const DAY = 24 * 60 * 60 * 1000

export const STORE_INFO: StoreInfo = {
  url: "store.app/j",
  sellerName: "J",
  storeName: "J Creator Store",
  bio: "Digital templates, design courses & 1-on-1 coaching for creators.",
  verified: true,
}

export const STORE_CATEGORIES = ["All", "Digital", "Courses", "Tickets", "Services", "Memberships"]

export const STORE_PRODUCTS: StoreProduct[] = [
  { id: "growth-playbook", title: "Creator Growth Playbook", category: "Digital", type: "Digital Product", status: "Published", price: 29, compareAt: 49, sales: 96, image: "/placeholder.svg", included: ["90-page growth playbook (PDF)", "12 plug-and-play content workflows", "Lifetime updates & instant download"] },
  { id: "ui-masterclass", title: "UI Design Masterclass", category: "Courses", type: "Online Course", status: "Published", price: 79, sales: 18, image: "/placeholder.svg", included: ["40+ video lessons", "Figma project files", "Certificate of completion"] },
  { id: "brand-audit", title: "1-on-1 Brand Audit", category: "Services", type: "Coaching", status: "Published", price: 120, sales: 12, image: "/placeholder.svg", included: ["60 minute video call", "Written audit report", "Follow-up action plan"] },
  { id: "notion-os", title: "Creator Notion OS", category: "Digital", type: "Digital Product", status: "Draft", price: 29, compareAt: 49, sales: 58, image: "/placeholder.svg", included: ["Complete Notion dashboard template", "Content calendar & CRM", "Lifetime updates & instant download"] },
]

export const STORE_ORDERS: StoreOrder[] = [
  { id: "ORD-8492", productId: "notion-os", buyerName: "Alex Rivera", buyerEmail: "you@example.com", amount: 29, feeRate: 0.05, status: "Paid", paymentMethod: "Card ••• 4242", access: "Lifetime Updates", createdAt: Date.now() },
  { id: "ORD-8471", productId: "ui-masterclass", buyerName: "Maya Lin", buyerEmail: "maya@example.com", amount: 79, feeRate: 0.05, status: "Paid", paymentMethod: "Card ••• 1881", access: "Lifetime Updates", createdAt: Date.now() - 2 * DAY },
  { id: "ORD-8455", productId: "brand-audit", buyerName: "Devon Brooks", buyerEmail: "devon@example.com", amount: 120, feeRate: 0.05, status: "Paid", paymentMethod: "Card ••• 4242", access: "One session", createdAt: Date.now() - 6 * DAY },
  { id: "ORD-8440", productId: "growth-playbook", buyerName: "Alex Rivera", buyerEmail: "alex@example.com", amount: 29, feeRate: 0.05, status: "Paid", paymentMethod: "Card ••• 4242", access: "Lifetime Updates", createdAt: Date.now() - 14 * DAY },
]

/** The most recent order, used by the dashboard's latest-order card. */
export const STORE_LATEST_ORDER: StoreOrder = STORE_ORDERS[0]

export const STORE_CUSTOMER_STATS: StoreCustomerStats = { totalBuyers: 52, activeSubscribers: 19 }

export const STORE_CUSTOMERS: StoreCustomer[] = [
  { id: "alex-rivera", name: "Alex Rivera", email: "alex@example.com", type: "Subscriber", spent: 108, orders: 2 },
  { id: "maya-lin", name: "Maya Lin", email: "maya@example.com", type: "One-time", spent: 79, orders: 1 },
  { id: "devon-brooks", name: "Devon Brooks", email: "devon@example.com", type: "Subscriber", spent: 120, orders: 1 },
]

export const STORE_WALLET: StoreWallet = { available: 1840.5, pending: 515.5 }

export const STORE_PAYOUTS: StorePayout[] = [
  { id: "payout-1201", date: new Date("2026-12-01").getTime(), bankLabel: "Chase ••• 4821", amount: 920, status: "Paid" },
  { id: "payout-1117", date: new Date("2026-11-17").getTime(), bankLabel: "Chase ••• 4821", amount: 920.5, status: "Paid" },
]

export const STORE_BANK: StoreBankAccount = {
  bankName: "Chase Checking",
  last4: "4821",
  currency: "USD",
  verified: true,
  isDefault: true,
  accountHolder: "Jordan Vance",
  routing: "021000021",
  autoPayoutWeekly: true,
}
