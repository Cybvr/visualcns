import {
  BarChart3,
  Building2,
  ChevronRight,
  Megaphone,
  Mail,
  MessageCircle,
  Search,
  Swords,
  Users,
  UserPlus,
  type LucideIcon,
} from "lucide-react"

/** The marketing pages, as in the company dashboard sidebar. */
const NAV: { section: string; items: { label: string; icon: LucideIcon; active?: boolean }[] }[] = [
  {
    section: "Marketing",
    items: [
      { label: "Business", icon: Building2 },
      { label: "Competitors", icon: Swords },
      { label: "Audiences", icon: Users },
      { label: "Keywords", icon: Search, active: true },
      { label: "Leads", icon: UserPlus },
      { label: "Email", icon: Mail },
      { label: "Social", icon: MessageCircle },
      { label: "Ads", icon: Megaphone },
      { label: "Analytics", icon: BarChart3 },
    ],
  },
]

const STATS = [
  { label: "Site strength", value: "34", note: "+6 this month" },
  { label: "Searches you rank for", value: "128", note: "+19" },
  { label: "Leads found", value: "212", note: "48 contacted" },
  { label: "Ads live", value: "6", note: "3 audiences" },
]

const KEYWORDS = [
  { term: "custom birthday cakes lagos", you: "3", them: "1", status: "Page drafted" },
  { term: "wedding cake prices", you: "—", them: "2", status: "Ad running" },
  { term: "best bakery in lekki", you: "5", them: "4", status: "Page drafted" },
  { term: "office cake delivery", you: "—", them: "7", status: "To do" },
  { term: "cupcakes near me", you: "8", them: "3", status: "Post planned" },
  { term: "gluten free cake lagos", you: "—", them: "5", status: "Page drafted" },
  { term: "corporate gift boxes", you: "12", them: "6", status: "Email sent" },
  { term: "anniversary cake ideas", you: "9", them: "2", status: "Post planned" },
  { term: "cake delivery victoria island", you: "4", them: "4", status: "Ad running" },
  { term: "kids party cakes", you: "—", them: "8", status: "To do" },
  { term: "bakery near me open now", you: "6", them: "1", status: "Page drafted" },
  { term: "red velvet cake price", you: "11", them: "3", status: "To do" },
]

/** A still of the company dashboard for the home page. Decorative: no links, nothing to tab into. */
export function HomeDashboardPreview() {
  return (
    <section aria-label="Dashboard preview" className="mx-auto max-w-7xl px-4 pt-8 sm:px-8 md:px-20 md:pt-10">
      {/* A laptop screen: 16:10 from tablet up, content height on phones. */}
      <div aria-hidden="true" className="flex flex-col overflow-hidden rounded-[0.5rem] border border-border bg-background text-sm shadow-sm md:aspect-[16/10]">
        <div className="flex h-9 items-center gap-1.5 border-b border-border px-3">
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
        </div>
        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-48 shrink-0 border-r border-border px-2 py-2 text-muted-foreground md:block">
            <p className="px-2 py-1.5 text-foreground">Your Bakery</p>
            {NAV.map((group) => (
              <div key={group.section}>
                <p className="px-2 pb-0.5 pt-3 text-xs uppercase tracking-wide text-muted-foreground/70">{group.section}</p>
                {group.items.map(({ label, icon: Icon, active }) => (
                  <p key={label} className={`flex items-center gap-2 rounded-[0.375rem] px-2 py-1.5 ${active ? "bg-muted text-foreground" : ""}`}>
                    <Icon className="size-4" />
                    {label}
                  </p>
                ))}
              </div>
            ))}
          </aside>
          <div className="min-w-0 flex-1 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-base text-foreground">Keywords</p>
              <span className="rounded-[0.375rem] bg-foreground px-2.5 py-1 text-xs text-background">Find more</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {STATS.map((stat) => (
                <div key={stat.label} className="rounded-[0.375rem] border border-border p-3">
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className="mt-1 text-xl text-foreground">{stat.value}</p>
                  <p className="text-xs text-primary">{stat.note}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 overflow-hidden rounded-[0.375rem] border border-border">
              <div className="grid grid-cols-[1fr_3rem_3rem] gap-2 border-b border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground sm:grid-cols-[1fr_4rem_5rem_7rem_1rem]">
                <span>Search</span>
                <span>You</span>
                <span>Top rival</span>
                <span className="hidden sm:block">Next step</span>
                <span className="hidden sm:block" />
              </div>
              {KEYWORDS.map((row) => (
                <div key={row.term} className="grid grid-cols-[1fr_3rem_3rem] items-center gap-2 border-b border-border px-3 py-2 last:border-b-0 sm:grid-cols-[1fr_4rem_5rem_7rem_1rem]">
                  <span className="truncate text-foreground">{row.term}</span>
                  <span className="tabular-nums text-muted-foreground">{row.you}</span>
                  <span className="tabular-nums text-muted-foreground">{row.them}</span>
                  <span className="hidden truncate text-xs text-muted-foreground sm:block">{row.status}</span>
                  <ChevronRight className="hidden size-4 text-muted-foreground sm:block" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
