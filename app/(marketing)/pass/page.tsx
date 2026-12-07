import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"

export default function PassPage() {
  const product = getProduct("pass")
  if (!product) return null
  return <ProductPage product={product} />
}
