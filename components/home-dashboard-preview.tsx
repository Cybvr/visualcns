import { ArrowUp, Bell, Check, ChevronDown, ChevronRight, GalleryVerticalEnd, House, PanelLeft, Plus, Search, SquarePen, UserRound } from "lucide-react"

import { EcommerceMark, InboxMark, InsightsMark, LibraryMark, PluginsMark, ProjectsMark, SchedulesMark, SitesMark } from "@/components/brand/product-marks"
import { FLOW_STEPS } from "@/lib/marketing-flow"

/** The sample project the picture has open. */
const PROJECT = "Catering run"

/** The company dashboard's own menu, in the order company-profile-shell shows it. */
const navigation = [
  { label: "Home", icon: House },
  { label: "Tasks", icon: SchedulesMark },
  { label: "Projects", icon: ProjectsMark, items: [{ label: "All projects", icon: ProjectsMark }, { label: PROJECT, icon: GalleryVerticalEnd }] },
  { label: "Email", icon: InboxMark },
  { label: "Insights", icon: InsightsMark },
  { label: "Library", icon: LibraryMark },
  { label: "Plugins", icon: PluginsMark },
  { label: "Websites", icon: SitesMark, more: true },
  { label: "eCommerce", icon: EcommerceMark },
]

const stepResults = ["Website researched", "6 competitors found", "3 audiences defined", "24 companies · 18 people", "18 drafts ready", "6 posts ready", "3 ads ready", "2 drafts ready"]

/** An illustrative marketing run, using the product's actual flow steps. */
export function HomeDashboardPreview() {
  return (
    <section aria-label="Marketing flow preview showing audience research, leads and content drafts" className="mx-auto max-w-7xl overflow-hidden px-4 pt-8 sm:px-8 md:px-20 md:pt-10">
      <div className="dark h-64 w-[560px] md:h-auto md:w-full">
      <div aria-hidden="true" className="grid min-h-[32rem] w-[1120px] origin-top-left scale-50 grid-cols-[minmax(0,26fr)_minmax(0,74fr)] gap-2 overflow-hidden rounded-xl border border-white/15 bg-[#161616] p-2 text-sm text-foreground md:w-full md:scale-100">
        <aside className="flex min-w-0 flex-col rounded-lg bg-card">
          <div className="flex items-center gap-2 border-b border-border px-3 py-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><UserRound className="size-3.5" /></span>
            <span className="flex min-w-0 flex-1 items-center justify-center gap-1 font-medium">Gaia <ChevronDown className="size-3 text-muted-foreground" /></span>
            <SquarePen className="size-4 shrink-0" />
          </div>
          <div className="flex-1 space-y-3 p-3">
            <div>
              <p className="text-xs text-muted-foreground">Your marketing run</p>
              <p className="mt-1 font-medium">Find new catering customers for my bakery.</p>
            </div>
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="font-medium">Gaia</p>
              <p className="border-t border-border pt-2 text-xs leading-5">I researched your bakery, explored 6 competitors and defined 3 audiences. I found 24 companies and 18 people to reach.</p>
            </div>
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="font-medium">Next step</p>
              <p className="border-t border-border pt-2 text-xs leading-5">Your emails, social posts and ads are drafted. Review them before you send or publish.</p>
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
          <aside className="flex w-44 shrink-0 flex-col bg-muted p-2">
            <div className="flex items-center gap-1 px-2 py-2">
              <span className="min-w-0 flex-1 truncate font-semibold">Your Bakery</span>
              <Bell className="size-4 shrink-0" />
            </div>
            <div className="mb-2 flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground">
              <Search className="size-3.5" /> Search
            </div>
            {navigation.map(({ label, icon: Icon, items, more }) => (
              <div key={label}>
                {more && <p className="px-2 pb-1 pt-3 text-[10px] uppercase tracking-wide text-muted-foreground">More</p>}
                <div className="flex items-center gap-2 rounded-full px-2 py-1.5 text-xs text-muted-foreground">
                  <Icon className="size-4 shrink-0" />
                  {label}
                </div>
                {items && (
                  <div className="ml-4 border-l border-border pl-1.5">
                    {items.map(({ label: name, icon: ItemIcon }) => (
                      <div key={name} className={`flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs ${name === PROJECT ? "bg-white/10 font-medium text-foreground" : "text-muted-foreground"}`}>
                        <ItemIcon className="size-3.5 shrink-0" />
                        <span className="min-w-0 truncate">{name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </aside>
          <div className="min-w-0 flex-1 px-7 pb-6 pt-10">
            <PanelLeft className="absolute right-3 top-3 size-4 text-muted-foreground" />
            <p className="font-medium">{PROJECT}</p>
            <p className="mt-1 text-xs text-muted-foreground">Your Bakery · Sample run</p>
            <div className="mt-4 overflow-hidden rounded-lg border border-border divide-y divide-border">
              {FLOW_STEPS.map((step, index) => (
                <div key={step.key} className={`flex items-center gap-3 px-3 py-2.5 ${step.key === "customers" ? "bg-white/5" : ""}`}>
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-400"><Check className="size-3" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-medium">{step.title}</span>
                    <span className="block text-[11px] text-muted-foreground">{stepResults[index]}</span>
                  </span>
                  <ChevronRight className="size-3.5 text-muted-foreground" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      </div>
    </section>
  )
}
