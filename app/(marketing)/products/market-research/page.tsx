import type { Metadata } from "next"

import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS Market Research",
  description: "Track country risk, sector news, and currency signals with your team.",
  path: "/products/market-research",
})

export default function MarketResearchPage() {
  const product = getProduct("market-research")
  if (!product) return null
  return <ProductPage product={product} />
}
