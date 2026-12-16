"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Minus, Package, Plus, Search, Trash2 } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { money, putOrder, useStoreData } from "@/lib/store"

type DraftLine = { productId: string; quantity: number }

/** eCommerce → New order: a draft with products picked from the catalogue. */
export default function NewOrderPage() {
  const router = useRouter()
  const { company } = useCompanyPage()
  const scope = useStoreScope()
  const { products, loading } = useStoreData(scope)
  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  const base = `${companyPath}/ecommerce/orders`

  const [lines, setLines] = useState<DraftLine[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [buyerName, setBuyerName] = useState("")
  const [buyerEmail, setBuyerEmail] = useState("")
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)

  const productOf = (id: string) => products.find((product) => product.id === id)
  const priceOf = (id: string) => productOf(id)?.price ?? 0
  const subtotal = lines.reduce((sum, line) => sum + priceOf(line.productId) * line.quantity, 0)
  const filtered = useMemo(
    () => products.filter((product) => product.title.toLowerCase().includes(query.trim().toLowerCase())),
    [products, query],
  )

  function toggle(productId: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }

  function addSelected() {
    setLines((current) => {
      const next = [...current]
      for (const productId of selected) {
        if (!next.some((line) => line.productId === productId)) next.push({ productId, quantity: 1 })
      }
      return next
    })
    setSelected(new Set())
    setPickerOpen(false)
  }

  function setQuantity(productId: string, quantity: number) {
    setLines((current) => current.map((line) => line.productId === productId ? { ...line, quantity: Math.max(1, quantity) } : line))
  }

  async function save() {
    if (!scope || saving) return
    setSaving(true)
    try {
      const id = `D${Math.floor(1000 + Math.random() * 9000)}`
      await putOrder(scope, {
        id,
        productId: lines[0]?.productId ?? "",
        buyerName: buyerName.trim(),
        buyerEmail: buyerEmail.trim(),
        amount: subtotal,
        feeRate: 0,
        status: "Pending",
        paymentMethod: "",
        access: "",
        createdAt: Date.now(),
        items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity, price: priceOf(line.productId) })),
        fulfillment: "Unfulfilled",
        channel: "Draft Orders",
        tags: [],
        note,
      })
      router.push(`${base}/${encodeURIComponent(id)}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-5 grid gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
      <div className="space-y-5">
        <PageActions>
          <Button type="button" variant="outline" size="icon" aria-label="Back to orders" onClick={() => router.push(base)}><ArrowLeft className="size-4" /></Button>
          <Button type="button" variant="outline" onClick={() => router.push(base)}>Discard</Button>
          <Button type="button" onClick={() => void save()} disabled={saving || lines.length === 0}>{saving ? "Saving…" : "Save"}</Button>
        </PageActions>
        <h1 className="text-2xl font-semibold tracking-tight">Draft order</h1>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Products</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => { setQuery(""); setPickerOpen(true) }}><Package className="size-4" /> Add product</Button>
          </div>
          {lines.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No products yet. Add one to start this order.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {lines.map((line) => (
                <li key={line.productId} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{productOf(line.productId)?.title ?? "Product"}</span>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" onClick={() => setQuantity(line.productId, line.quantity - 1)}><Minus className="size-3.5" /></Button>
                    <span className="w-8 text-center tabular-nums">{line.quantity}</span>
                    <Button type="button" variant="outline" size="icon" aria-label="Increase quantity" onClick={() => setQuantity(line.productId, line.quantity + 1)}><Plus className="size-3.5" /></Button>
                  </div>
                  <span className="w-24 text-right font-medium tabular-nums">{money(priceOf(line.productId) * line.quantity)}</span>
                  <Button type="button" variant="ghost" size="icon" aria-label="Remove product" onClick={() => setLines((current) => current.filter((item) => item.productId !== line.productId))}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Payment</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
            <div className="flex items-center justify-between border-t border-border pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
          </dl>
        </section>
      </div>

      <aside className="space-y-5 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold">Customer</h2>
          <div className="mt-2 space-y-2">
            <Input value={buyerName} onChange={(event) => setBuyerName(event.target.value)} placeholder="Name" aria-label="Customer name" />
            <Input value={buyerEmail} onChange={(event) => setBuyerEmail(event.target.value)} placeholder="Email" aria-label="Customer email" type="email" />
          </div>
        </div>
        <div className="border-t border-border pt-4">
          <h2 className="text-sm font-semibold">Notes</h2>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a note" aria-label="Order note" rows={3} className="mt-2" />
        </div>
      </aside>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Select products</DialogTitle>
            <DialogDescription className="sr-only">Pick the products to add to this draft order.</DialogDescription>
          </DialogHeader>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" className="pl-9" />
          </div>
          <ul className="mt-3 max-h-80 divide-y divide-border overflow-y-auto">
            {loading && <li className="py-6 text-sm text-muted-foreground">Loading products…</li>}
            {!loading && filtered.length === 0 && <li className="py-6 text-sm text-muted-foreground">No products match.</li>}
            {filtered.map((product) => (
              <li key={product.id}>
                <label className="flex cursor-pointer items-center gap-3 py-3 text-sm">
                  <Checkbox checked={selected.has(product.id)} onChange={() => toggle(product.id)} aria-label={`Select ${product.title}`} />
                  <span className="min-w-0 flex-1 truncate">{product.title}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{money(product.price)}</span>
                </label>
              </li>
            ))}
          </ul>
          <DialogFooter className="mt-4">
            <span className="mr-auto text-sm text-muted-foreground">{selected.size} selected</span>
            <Button type="button" variant="ghost" onClick={() => setPickerOpen(false)}>Cancel</Button>
            <Button type="button" onClick={addSelected} disabled={selected.size === 0}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
