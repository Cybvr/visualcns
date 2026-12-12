"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus, Receipt } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { useStoreScope } from "@/components/company/sections/ecommerce-sections"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import { deleteOrder, orderLines, useStoreData, money, type StoreOrder } from "@/lib/store"

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

function StatusPill({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
      <span className={ok ? "size-1.5 rounded-full bg-emerald-500" : "size-1.5 rounded-full bg-muted-foreground/60"} aria-hidden="true" />
      {label}
    </span>
  )
}

/** eCommerce → Orders: every order, newest first, with a way to start a draft order. */
export default function OrdersPage() {
  const { company } = useCompanyPage()
  const scope = useStoreScope()
  const router = useRouter()
  const { orders, products, loading } = useStoreData(scope)
  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  const base = `${companyPath}/ecommerce/orders`
  const titleOf = (id: string) => products.find((product) => product.id === id)?.title ?? "Product"
  const totalOf = (order: StoreOrder) => orderLines(order).reduce((sum, line) => sum + line.price * line.quantity, 0) || order.amount
  const itemsOf = (order: StoreOrder) => orderLines(order).reduce((sum, line) => sum + line.quantity, 0)

  const startOfDay = new Date().setHours(0, 0, 0, 0)
  const today = orders.filter((order) => order.createdAt >= startOfDay)
  const stats = [
    { label: "Orders", value: today.length },
    { label: "Items ordered", value: today.reduce((sum, order) => sum + itemsOf(order), 0) },
    { label: "Sales reversals", value: money(orders.filter((order) => order.status === "Refunded" && order.createdAt >= startOfDay).reduce((sum, order) => sum + totalOf(order), 0)) },
    { label: "Orders fulfilled", value: today.filter((order) => order.fulfillment === "Fulfilled").length },
  ]

  return (
    <div className="space-y-5">
      <PageActions>
        <Button asChild><Link href={`${base}/new`}><Plus className="size-4" aria-hidden="true" /> New order</Link></Button>
      </PageActions>
      <section aria-label="Today" className="rounded-xl border border-border bg-card px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <span className="text-sm text-muted-foreground">Today</span>
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-24">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      <CollectionView
        items={orders}
        getKey={(order) => order.id}
        searchFields={(order) => [order.id, order.buyerName, order.buyerEmail, order.channel, order.status]}
        searchPlaceholder="Search and filter"
        viewKey="store-orders"
        fixedView="list"
        loading={loading}
        empty={{ icon: Receipt, title: "No orders yet", description: "Orders appear here when someone buys from your store, or start a draft order." }}
        itemActions={(order) => ({
          noun: "order",
          name: order.id,
          onOpen: () => router.push(`${base}/${order.id}`),
          onDelete: () => { void deleteOrder(order.id) },
          deleteMessage: `Order #${order.id} will be removed from your orders.`,
        })}
        card={(order) => ({
          title: `#${order.id}`,
          icon: <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Receipt className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => router.push(`${base}/${order.id}`),
          ariaLabel: `Open order ${order.id}`,
        })}
        row={(order) => ({ subtitle: `#${order.id} • ${order.buyerName || "No customer"}` })}
        columns={[
          { header: "Order", cell: (order) => <Link href={`${base}/${order.id}`} className="font-medium underline-offset-2 hover:underline">#{order.id}</Link> },
          { header: "Date", cell: (order) => <span className="text-muted-foreground">{fmtDate(order.createdAt)}</span> },
          { header: "Customer", cell: (order) => order.buyerName || "No customer" },
          { header: "Channel", cell: (order) => <span className="text-muted-foreground">{order.channel || "Online Store"}</span> },
          { header: "Total", align: "right", cell: (order) => <span className="font-semibold tabular-nums">{money(totalOf(order))}</span> },
          { header: "Payment status", cell: (order) => <StatusPill label={order.status === "Pending" ? "Open" : order.status} ok={order.status === "Paid"} /> },
          { header: "Fulfillment status", cell: (order) => <StatusPill label={order.fulfillment ?? "Unfulfilled"} ok={order.fulfillment === "Fulfilled"} /> },
          { header: "Items", align: "right", cell: (order) => <span className="tabular-nums">{itemsOf(order)} item{itemsOf(order) === 1 ? "" : "s"}</span> },
        ] satisfies CollectionColumn<StoreOrder>[]}
      />
    </div>
  )
}
