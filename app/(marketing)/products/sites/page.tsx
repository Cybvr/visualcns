import { ProductPage } from "@/components/product-page"
import { getProduct } from "@/lib/products"

export default function SitesPage() {
  const product = getProduct("sites")
  if (!product) return null
  return <ProductPage product={product} />
}
