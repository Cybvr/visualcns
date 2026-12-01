"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowUpRight, Package, Store } from "lucide-react"

import { CompanyDocuments } from "@/components/company/company-documents"
import { useCompanyPage } from "@/components/company/company-page-context"

export function InvoicesSection() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()

  return (
    <section className="mt-5">
      <CompanyDocuments
        invoices={invoices}
        contracts={[]}
        documents={[]}
        heading="Invoices"
        emptyTitle="No invoices yet"
        emptyDescription="Invoices for this company will appear here."
        onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))}
      />
    </section>
  )
}

export function EcommerceHomeSection() {
  const { sectionHref } = useCompanyPage()

  return (
    <section className="mt-5 flex flex-col gap-5">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-foreground">
          <Store className="size-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">Your online store</h2>
        <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">Manage your product catalog and keep your storefront organized.</p>
        <Link href={sectionHref("products")} className="mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          View products <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href={sectionHref("products")} className="group flex min-h-28 items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring">
          <div>
            <h3 className="font-medium">Products</h3>
            <p className="mt-1 text-sm text-muted-foreground">View and manage your catalog.</p>
          </div>
          <Package className="size-5 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
        </Link>
        <div className="flex min-h-28 items-center justify-between gap-4 rounded-2xl border border-dashed border-border p-5">
          <div>
            <h3 className="font-medium">Orders</h3>
            <p className="mt-1 text-sm text-muted-foreground">Order management can be added next.</p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Coming soon</span>
        </div>
      </div>
    </section>
  )
}

export function ProductsSection() {
  return (
    <section className="mt-5 rounded-2xl border border-border bg-card px-5 py-12 text-center sm:py-16">
      <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted text-foreground">
        <Package className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">No products yet</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted-foreground">Your product catalog will appear here when products are added.</p>
    </section>
  )
}
