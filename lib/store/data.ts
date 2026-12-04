/**
 * Static demo data for the store flow. This is the ONLY file to replace when
 * moving from static to dynamic: swap these constants for a Firestore read in
 * lib/store/index.ts (useStoreData) and the UI stays unchanged.
 */

import type { StoreInfo, StoreOrder, StoreProduct } from "./types"

export const STORE_INFO: StoreInfo = {
  url: "store.app/j",
  sellerName: "J",
}

export const STORE_CATEGORIES = ["All", "Digital", "Courses", "Tickets", "Services", "Memberships"]

export const STORE_PRODUCTS: StoreProduct[] = [
  { id: "growth-playbook", title: "Creator Growth Playbook", category: "Digital", type: "Digital Product", status: "Published", price: 29, compareAt: 49, sales: 96, image: "/placeholder.svg", included: ["90-page growth playbook (PDF)", "12 plug-and-play content workflows", "Lifetime updates & instant download"] },
  { id: "ui-masterclass", title: "UI Design Masterclass", category: "Courses", type: "Online Course", status: "Published", price: 79, sales: 18, image: "/placeholder.svg", included: ["40+ video lessons", "Figma project files", "Certificate of completion"] },
  { id: "brand-audit", title: "1-on-1 Brand Audit", category: "Services", type: "Coaching", status: "Published", price: 120, sales: 12, image: "/placeholder.svg", included: ["60 minute video call", "Written audit report", "Follow-up action plan"] },
  { id: "notion-os", title: "Creator Notion OS", category: "Digital", type: "Digital Product", status: "Draft", price: 29, compareAt: 49, sales: 58, image: "/placeholder.svg", included: ["Complete Notion dashboard template", "Content calendar & CRM", "Lifetime updates & instant download"] },
]

export const STORE_LATEST_ORDER: StoreOrder = {
  id: "ORD-8492",
  productId: "notion-os",
  buyerName: "Alex Rivera",
  buyerEmail: "you@example.com",
  amount: 29,
  feeRate: 0.05,
  paymentMethod: "Card ••• 4242",
  access: "Lifetime Updates",
  createdAt: Date.now(),
}
