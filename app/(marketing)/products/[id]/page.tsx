import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ProductPage } from "@/components/product-page"
import { getProduct, products, stageProducts } from "@/lib/products"
import { publicPageMetadata } from "@/lib/public-page-metadata"

type ProductRouteProps = {
  params: Promise<{ id: string }>
}

export function generateStaticParams() {
  return [...products, ...stageProducts]
    .filter((product) => Boolean(product.page))
    .map((product) => ({ id: product.slug }))
}

export async function generateMetadata({ params }: ProductRouteProps): Promise<Metadata> {
  const { id } = await params
  const product = getProduct(id)
  if (!product?.page) return {}

  return publicPageMetadata({
    title: `VisualCNS ${product.name}`,
    description: product.page.description,
    path: `/products/${product.slug}`,
  })
}

export default async function ProductByIdPage({ params }: ProductRouteProps) {
  const { id } = await params
  const product = getProduct(id)
  if (!product?.page) notFound()

  return <ProductPage product={product} />
}
