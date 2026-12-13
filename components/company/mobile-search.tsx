"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Clock, Search, X } from "lucide-react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useStoreScope } from "@/components/company/sections/ecommerce-sections"
import type { SearchResult } from "@/components/search/global-search"
import { money, useStoreData } from "@/lib/store"
import { cn } from "@/lib/utils"

const RECENT_LIMIT = 8
const recentKey = (companyId: string) => `visualcns:recent-search:${companyId}`

function readRecent(companyId: string): SearchResult[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(recentKey(companyId)) || "[]")
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

/**
 * Search on a phone: a full screen with the box on top, a close button beside
 * it, and tabs to narrow to one kind (Orders, Products, Customers, Campaigns…).
 * Before anything is typed it lists what was opened last. The store is only
 * read while the screen is open.
 */
export function MobileSearch({ open, onClose, results }: { open: boolean; onClose: () => void; results: SearchResult[] }) {
  const { company, sections, sectionHref } = useCompanyPage()
  const router = useRouter()
  const scope = useStoreScope()
  const canStore = sections.some((item) => item.key === "orders" || item.key === "products")
  const store = useStoreData(open && canStore ? scope : null)
  const [query, setQuery] = useState("")
  const [tab, setTab] = useState("All")
  const [recent, setRecent] = useState<SearchResult[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery("")
    setTab("All")
    setRecent(readRecent(company.id))
    // Wait a frame so the keyboard opens on the box once it is on screen.
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("keydown", onKey) }
  }, [open, company.id, onClose])

  const all = useMemo<SearchResult[]>(() => {
    const titleOf = (id: string) => store.products.find((product) => product.id === id)?.title
    const orders: SearchResult[] = store.orders.map((order) => ({
      id: `order-${order.id}`,
      group: "Orders",
      label: `#${order.id}`,
      sublabel: [order.buyerName, titleOf(order.productId), money(order.amount)].filter(Boolean).join(" · "),
      href: `${sectionHref("orders")}/${encodeURIComponent(order.id)}`,
      keywords: order.buyerEmail,
    }))
    const products: SearchResult[] = store.products.map((product) => ({
      id: `product-${product.id}`,
      group: "Products",
      label: product.title,
      sublabel: money(product.price),
      href: `${sectionHref("products")}/${encodeURIComponent(product.id)}`,
    }))
    const customers: SearchResult[] = store.customers.map((customer) => ({
      id: `customer-${customer.id}`,
      group: "Customers",
      label: customer.name,
      sublabel: customer.email,
      href: sectionHref("store-customers"),
    }))
    return [...orders, ...products, ...customers, ...results]
  }, [store.orders, store.products, store.customers, results, sectionHref])

  // The tabs: All, the store's three first, then every other kind there is to find.
  const tabs = useMemo(() => {
    const groups = new Set(all.map((item) => item.group))
    const leading = canStore ? ["Orders", "Products", "Customers"] : []
    return ["All", ...leading, ...[...groups].filter((group) => !leading.includes(group))]
  }, [all, canStore])

  const term = query.trim().toLowerCase()
  const matches = useMemo(() => {
    if (!term) return []
    return all
      .filter((item) => tab === "All" || item.group === tab)
      .filter((item) => [item.group, item.label, item.sublabel, item.keywords].filter(Boolean).join(" ").toLowerCase().includes(term))
      .slice(0, 50)
  }, [all, tab, term])
  const shownRecent = recent.filter((item) => tab === "All" || item.group === tab)

  function select(item: SearchResult) {
    const next = [item, ...recent.filter((entry) => entry.id !== item.id)].slice(0, RECENT_LIMIT)
    try { window.localStorage.setItem(recentKey(company.id), JSON.stringify(next)) } catch {}
    onClose()
    router.push(item.href)
  }

  function clearRecent() {
    try { window.localStorage.removeItem(recentKey(company.id)) } catch {}
    setRecent([])
  }

  if (!open) return null

  const list = term ? matches : shownRecent

  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="fixed inset-0 z-50 flex flex-col bg-background text-foreground md:hidden">
      <div className="flex items-center gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <label className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-full border border-border bg-card px-4 shadow-[0_6px_20px_rgba(15,23,42,0.08)] focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Search {company.name}</span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(""); inputRef.current?.focus() }} aria-label="Clear search" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-card shadow-[0_6px_20px_rgba(15,23,42,0.08)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-6" aria-hidden="true" />
        </button>
      </div>

      <div role="tablist" aria-label="Search in" className="flex shrink-0 gap-1 overflow-x-auto px-4 pb-2 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-base outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              tab === name ? "bg-muted font-semibold text-foreground" : "text-muted-foreground",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-32">
        {list.length > 0 ? (
          <>
            {!term && (
              <div className="flex items-center justify-between pb-1 pt-3">
                <h2 className="text-sm font-medium text-muted-foreground">Recent</h2>
                <button type="button" onClick={clearRecent} className="text-sm text-muted-foreground underline-offset-2 hover:underline">Clear</button>
              </div>
            )}
            <ul className="divide-y divide-border">
              {list.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => select(item)} className="flex w-full items-center gap-3 py-3.5 text-left outline-none focus-visible:bg-muted/50">
                    {!term && <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base">{item.label}</span>
                      {item.sublabel && <span className="block truncate text-sm text-muted-foreground">{item.sublabel}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{item.group}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 pt-24 text-center text-muted-foreground">
            <Search className="size-10 opacity-60" aria-hidden="true" />
            <p>{term ? (store.loading && canStore ? "Searching…" : "No matches found") : "No recent searches"}</p>
          </div>
        )}
      </div>
    </div>
  )
}
