import type { Metadata } from "next"

import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS Compliance Search",
  description: "Screen partners, suppliers, and companies against global regulatory records before you sign.",
  path: "/products/compliance-search",
})

export default function ComplianceSearchPage() {
  const product = getProduct("compliance-search")
  if (!product) return null
  return <ProductPage product={product} />
}
