import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS eCommerce",
  description:
    "Your own storefront, checkout, orders and payouts, with 0% transaction fees. Sell digital products, courses, tickets, coaching and memberships in one place.",
  path: "/products/ecommerce",
})

export default function EcommerceLayout({ children }: { children: ReactNode }) {
  return children
}
