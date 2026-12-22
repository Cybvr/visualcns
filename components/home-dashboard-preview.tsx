import { ArrowUp, Bell, ChevronDown, ChevronRight, House, PanelLeft, Plus, Search, SquarePen, UserRound } from "lucide-react"

import { ContactsMark, EcommerceMark, InboxMark, MarketingMark, PluginsMark, SchedulesMark, SitesMark } from "@/components/brand/product-marks"

const navigation = [
  { label: "Home", icon: House },
  { label: "Tasks", icon: SchedulesMark },
  { label: "Email", icon: InboxMark },
  { label: "Websites", icon: SitesMark },
  { label: "Marketing", icon: MarketingMark },
  { label: "eCommerce", icon: EcommerceMark },
  { label: "Customers", icon: ContactsMark },
  { label: "Plugins", icon: PluginsMark },
]

const metrics = [
  { label: "Visitors", value: "1,284" },
  { label: "Page views", value: "3,842" },
  { label: "Key events", value: "76" },
]

/** A static preview of the company dashboard, with illustrative analytics. */
export function HomeDashboardPreview() {
  return (
    <section aria-label="Company dashboard preview with sample website analytics" className="mx-auto max-w-7xl px-4 pt-8 sm:px-8 md:px-20 md:pt-10">
      <div aria-hidden="true" className="light-surface !bg-[var(--shell-frame,#161616)] grid gap-2 overflow-hidden rounded-xl border border-white/15 p-2 text-sm shadow-sm md:min-h-[28rem] md:grid-cols-[minmax(0,26fr)_minmax(0,74fr)] lg:min-h-[32rem]">
        <aside className="hidden min-w-0 flex-col rounded-lg bg-card md:flex">
          <div className="flex items-center gap-2 border-b border-border px-3 py-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><UserRound className="size-3.5" /></span>
            <span className="flex min-w-0 flex-1 items-center justify-center gap-1 font-medium">Gaia <ChevronDown className="size-3 text-muted-foreground" /></span>
            <SquarePen className="size-4 shrink-0" />
          </div>
          <div className="flex-1 space-y-3 p-3">
            <div>
              <p className="text-xs text-muted-foreground">Monday, May 4</p>
              <p className="mt-1 font-medium">Good morning. Here&apos;s what needs you today.</p>
            </div>
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="font-medium">Tasks</p>
              <p className="border-t border-border pt-2 text-xs">Review the new landing page</p>
            </div>
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="font-medium">Recommended</p>
              <p className="border-t border-border pt-2 text-xs">Welcome new customers</p>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-border p-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
              <Plus className="size-3.5 shrink-0" /> Message
            </div>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><ArrowUp className="size-4" /></span>
          </div>
        </aside>
        <div className="relative flex min-w-0 overflow-hidden rounded-lg bg-card">
          <aside className="hidden w-36 shrink-0 flex-col bg-muted p-2 md:flex lg:w-44">
            <div className="flex items-center gap-1 px-2 py-2">
              <span className="min-w-0 flex-1 truncate font-semibold">Your Bakery</span>
              <Bell className="size-4 shrink-0" />
            </div>
            <div className="mb-2 flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground">
              <Search className="size-3.5" /> Search
            </div>
            {navigation.map(({ label, icon: Icon }, index) => (
              <div key={label} className={`flex items-center gap-2 rounded-full px-2 py-1.5 text-xs ${index === 0 ? "bg-[#d3e3fd] font-medium text-foreground" : "text-muted-foreground"}`}>
                <Icon className="size-4 shrink-0" />
                {label}
              </div>
            ))}
          </aside>
          <div className="min-w-0 flex-1 px-3 pb-10 pt-3 sm:px-5 md:pt-12 lg:px-7">
            <PanelLeft className="absolute right-3 top-3 hidden size-4 text-muted-foreground md:block" />
            <p className="mb-3 font-medium">Home</p>
            <div className="rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                <p className="font-medium">Website analytics <span className="font-normal text-muted-foreground">· Last 30 days</span></p>
                <span className="flex items-center gap-0.5 font-medium">View analytics <ChevronRight className="size-3" /></span>
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 border-t border-border pt-2">
                {metrics.map(({ label, value }) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-base font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
