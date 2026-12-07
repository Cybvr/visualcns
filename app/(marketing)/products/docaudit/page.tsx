import type { Metadata } from "next"

import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS DocAudit",
  description: "Check whitepapers, pitch decks, and articles for originality, grammar, and structure before publishing.",
  path: "/products/docaudit",
})

export default function DocAuditPage() {
  const product = getProduct("docaudit")
  if (!product) return null
  return <ProductPage product={product} />
}
