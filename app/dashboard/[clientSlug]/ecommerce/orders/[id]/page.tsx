"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Package } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { Button } from "@/components/ui/button"
import { money, orderLines, putOrder, useStoreData } from "@/lib/store"

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })

function Pill({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
      <span className={ok ? "size-1.5 rounded-full bg-emerald-500" : "size-1.5 rounded-full bg-muted-foreground/60"} aria-hidden="true" />
      {label}
    </span>
  )
}

/** One order: its lines, what it's worth, and the buyer. */
export default function OrderDetailPage() {
  const params = useParams<{ id: string | string[] }>()
  const router = useRouter()
  const { company } = useCompanyPage()
  const scope = useStoreScope()
  const { orders, products, loading } = useStoreData(scope)
  const raw = params?.id
  const id = Array.isArray(raw) ? raw[0] : raw
  const order = orders.find((item) => item.id === id)
  const base = `/dashboard/${encodeURIComponent(company.slug || company.id)}/ecommerce/orders`
  const titleOf = (productId: string) => products.find((product) => product.id === productId)?.title ?? "Product"

  if (loading) return <p className="text-sm text-muted-foreground">Loading order…</p>
  if (!order) {
    return (
      <p className="text-sm text-muted-foreground">
        This order no longer exists. <Link href={base} className="underline">Back to orders</Link>
      </p>
    )
  }

  const lines = orderLines(order)
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const fulfilled = order.fulfillment === "Fulfilled"

  async function markFulfilled() {
    if (!scope) return
    await putOrder(scope, { ...order!, fulfillment: "Fulfilled" })
  }

  return (
    <div className="mt-5 grid gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
      <div className="space-y-5">
        <PageActions>
          <Button type="button" variant="outline" size="icon" aria-label="Back to orders" onClick={() => router.push(base)}><ArrowLeft className="size-4" /></Button>
          {!fulfilled && <Button type="button" onClick={() => void markFulfilled()}>Mark as fulfilled</Button>}
        </PageActions>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">#{order.id}</h1>
          <Pill label={order.status === "Pending" ? "Open" : order.status} ok={order.status === "Paid"} />
          <Pill label={order.fulfillment ?? "Unfulfilled"} ok={fulfilled} />
        </div>
        <p className="text-sm text-muted-foreground">Placed {fmtDate(order.createdAt)} at {fmtTime(order.createdAt)} from {order.channel || "Online Store"}</p>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Package className="size-4" aria-hidden="true" /> Items</h2>
          <ul className="mt-4 divide-y divide-border">
            {lines.map((line) => (
              <li key={line.productId} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0 truncate">{titleOf(line.productId)}</span>
                <span className="shrink-0 text-muted-foreground">{line.quantity} × {money(line.price)}</span>
                <span className="w-24 shrink-0 text-right font-medium tabular-nums">{money(line.price * line.quantity)}</span>
              </li>
            ))}
            {lines.length === 0 && <li className="py-3 text-sm text-muted-foreground">No items on this order.</li>}
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Payment</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
            <div className="flex items-center justify-between"><dt className="text-muted-foreground">Shipping</dt><dd className="tabular-nums">{money(0)}</dd></div>
            <div className="flex items-center justify-between border-t border-border pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
          </dl>
        </section>
      </div>

      <aside className="space-y-5 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold">Customer</h2>
          <p className="mt-2 text-sm">{order.buyerName || "No customer"}</p>
          {order.buyerEmail && <p className="text-sm text-muted-foreground">{order.buyerEmail}</p>}
        </div>
        <div className="border-t border-border pt-4">
          <h2 className="text-sm font-semibold">Notes</h2>
          <p className="mt-2 text-sm text-muted-foreground">{order.note || "No notes"}</p>
        </div>
        <div className="border-t border-border pt-4">
          <h2 className="text-sm font-semibold">Tags</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(order.tags ?? []).length > 0
              ? order.tags!.map((tag) => <span key={tag} className="rounded-full bg-muted px-2.5 py-0.5 text-xs">{tag}</span>)
              : <span className="text-sm text-muted-foreground">No tags</span>}
          </div>
        </div>
      </aside>
    </div>
  )
}
