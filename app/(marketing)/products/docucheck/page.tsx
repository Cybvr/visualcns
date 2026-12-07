import type { Metadata } from "next"

import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS DocuCheck",
  description: "Cross-check shipping documents and flag customs issues before freight moves.",
  path: "/products/docucheck",
})

export default function DocuCheckPage() {
  const product = getProduct("docucheck")
  if (!product) return null
  return <ProductPage product={product} />
}
