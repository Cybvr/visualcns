import type { Metadata } from "next"

import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS Sentinel",
  description: "Watch currency rates and market shifts, and get alerted before margins move against you.",
  path: "/products/sentinel",
})

export default function SentinelPage() {
  const product = getProduct("sentinel")
  if (!product) return null
  return <ProductPage product={product} />
}
