import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"

export default function EcommercePage() {
  const product = getProduct("ecommerce")
  if (!product) return null
  return <ProductPage product={product} />
}
