"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, ChevronDown, ChevronUp, Eye } from "lucide-react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { ProductDetail, ProductEditor, useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { addProduct, deleteProduct, updateProduct, useStoreData, type StoreProduct } from "@/lib/store"

/** A blank product for /products/new; the same editor serves new and existing products. */
const NEW_PRODUCT: StoreProduct = {
  id: "new",
  title: "",
  category: "Digital",
  type: "Digital Product",
  status: "Draft",
  price: 0,
  sales: 0,
  image: "/placeholder.svg",
  included: [],
}

/** eCommerce → Product: one product by id, and /products/new for creating one. */
export default function ProductPage() {
  const params = useParams<{ id?: string | string[] }>()
  const router = useRouter()
  const { company } = useCompanyPage()
  const scope = useStoreScope()
  const { products, categories, store, loading } = useStoreData(scope)
  const [preview, setPreview] = useState<StoreProduct | null>(null)
  const raw = params?.id
  const id = Array.isArray(raw) ? raw[0] : raw
  const isNew = !id || id === "new"
  const product = isNew ? NEW_PRODUCT : products.find((item) => item.id === id)
  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  const listHref = `${companyPath}/ecommerce/products`
  const storeHref = `/${encodeURIComponent(company.slug || company.id)}/store`
  const index = product ? products.findIndex((item) => item.id === product.id) : -1
  const previous = index > 0 ? products[index - 1] : null
  const next = index >= 0 && index < products.length - 1 ? products[index + 1] : null

  if (!isNew && loading) return <p className="text-sm text-muted-foreground">Loading product…</p>
  if (!isNew && !product) return <p className="text-sm text-muted-foreground">This product no longer exists.</p>

  const open = (target: StoreProduct) => router.push(`${companyPath}/ecommerce/products/${encodeURIComponent(target.id)}`)

  async function save(value: StoreProduct) {
    if (!scope) throw new Error("Couldn't find this store. Reload and try again.")
    if (isNew) await addProduct(scope, value)
    else await updateProduct(value.id, value)
    toast.success(isNew ? "Product added" : "Product saved")
    router.push(listHref)
  }

  async function remove() {
    if (!isNew && product) await deleteProduct(product.id)
    router.push(listHref)
  }

  async function duplicate() {
    if (!scope || !product) return
    const newId = await addProduct(scope, { ...product, title: `${product.title} (copy)` })
    router.push(`${companyPath}/ecommerce/products/${encodeURIComponent(newId)}`)
  }

  const actions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button type="button" variant="outline" size="icon" aria-label="Back to products" title="Back to products" onClick={() => router.push(listHref)}><ArrowLeft className="size-4" aria-hidden="true" /></Button>
      <Button type="button" variant="outline" onClick={() => window.open(storeHref, "_blank", "noopener,noreferrer")}><Eye /> View as</Button>
      <Button type="button" variant="outline" onClick={() => setPreview(product ?? NEW_PRODUCT)}>Preview</Button>
      <Button type="button" variant="outline" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}${storeHref}`).then(() => toast.success("Store link copied"), () => toast.error("Couldn't copy.")) }}>Share</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline">Actions</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => void duplicate()} disabled={isNew || !product}>Duplicate</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void remove()} disabled={isNew || !product} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon" aria-label="Previous product" title="Previous product" disabled={!previous} onClick={() => previous && open(previous)}><ChevronUp className="size-4" aria-hidden="true" /></Button>
        <Button type="button" variant="outline" size="icon" aria-label="Next product" title="Next product" disabled={!next} onClick={() => next && open(next)}><ChevronDown className="size-4" aria-hidden="true" /></Button>
      </div>
    </div>
  )

  if (preview) {
    return (
      <div className="mt-5 space-y-4 pb-8">
        <PageActions>{actions}</PageActions>
        <ProductDetail product={preview} store={store} onBack={() => setPreview(null)} onBuy={() => setPreview(null)} />
      </div>
    )
  }

  return (
    <div className="mt-5 space-y-5 pb-8">
      <PageActions>{actions}</PageActions>
      <ProductEditor
        product={product ?? NEW_PRODUCT}
        categories={categories}
        onBack={() => router.push(listHref)}
        onSave={save}
        onDelete={() => { void remove() }}
        onPreview={(value) => setPreview(value)}
        hideHeader
      />
    </div>
  )
}
