import type { Metadata } from "next"

import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS ThesisAudit",
  description: "Check an academic project against your university's template and get an audit report before submission.",
  path: "/products/thesis-audit",
})

export default function ThesisAuditPage() {
  const product = getProduct("thesis-audit")
  if (!product) return null
  return <ProductPage product={product} />
}
