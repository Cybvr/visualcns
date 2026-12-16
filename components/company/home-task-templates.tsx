"use client"

import Link from "next/link"
import { useState } from "react"
import { X } from "lucide-react"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = [
  { key: "welcome-notes", title: "Give new customers a warm welcome", description: "Draft a personal welcome email for each customer added in the last seven days. Every Monday, Ngai prepares the drafts for you to review and send.", action: "Set up welcome notes", icon: "mail" },
  { key: "social-posts", title: "Get a head start on next week’s posts", description: "Turn your campaigns into a fresh set of social post drafts. Keep your channels moving with a weekly writing task, with every draft ready for your review.", action: "Set up social posts", icon: "posts" },
  { key: "weekly-summary", title: "See what needs your attention", description: "Bring the week’s workspace activity into one useful summary. Ngai highlights progress, outstanding work and what needs your attention every Friday.", action: "Set up weekly summaries", icon: "report" },
] as const

/** Filled, overlapping shapes follow the sidebar product marks. */
function TemplateIcon({ kind, className }: { kind: typeof templates[number]["icon"]; className?: string }) {
  const blend = { mixBlendMode: "multiply" as const }
  return (
    <svg viewBox="0 0 100 100" className={cn("shrink-0", className)} style={{ isolation: "isolate" }} aria-hidden="true">
      {kind === "mail" ? <>
        <rect x="26" y="10" width="56" height="59" rx="12" fill="#ff4fa8" style={blend} />
        <rect x="9" y="34" width="70" height="51" rx="12" fill="#1830ff" style={blend} />
        <path d="m18 44 26 19 26-19" fill="none" stroke="white" strokeOpacity=".85" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M39 23h26m-26 9h17" stroke="white" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
        <circle cx="80" cy="76" r="14" fill="#ffb21a" style={blend} />
        <path d="M80 70v12m-6-6h12" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </> : kind === "posts" ? <>
        <rect x="12" y="22" width="55" height="66" rx="12" fill="#ff7a1a" style={blend} />
        <rect x="33" y="9" width="55" height="66" rx="12" fill="#ff4fa8" style={blend} />
        <rect x="44" y="22" width="33" height="25" rx="6" fill="white" fillOpacity=".3" />
        <path d="m47 42 9-9 7 7 6-5 5 7M46 57h27m-27 8h17" fill="none" stroke="white" strokeOpacity=".9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M22 51v24h24" fill="none" stroke="white" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
      </> : <>
        <rect x="13" y="11" width="55" height="70" rx="12" fill="#19c8ff" style={blend} />
        <rect x="34" y="28" width="54" height="61" rx="12" fill="#1830ff" style={blend} />
        <path d="M24 25h28m-28 9h18" stroke="white" strokeOpacity=".8" strokeWidth="3" strokeLinecap="round" />
        <path d="M46 73V60m12 13V51m12 22V42" stroke="white" strokeOpacity=".9" strokeWidth="5" strokeLinecap="round" />
        <circle cx="77" cy="22" r="14" fill="#ffb21a" style={blend} />
        <path d="m71 22 4 4 8-8" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </>}
    </svg>
  )
}

export function HomeTaskTemplates() {
  const { sectionHref, sections, admin } = useCompanyPage()
  const ngai = useCompanyNgai()
  const [open, setOpen] = useState(false)
  if (!admin || !sections.some((item) => item.key === "projects")) return null
  const first = templates[0]
  return (
    <section aria-label="Suggested tasks" className="mx-auto w-full max-w-3xl pb-3">
      {/* One card, with a second edge peeking out underneath, like a stack. */}
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-x-4 -bottom-3 top-3 rounded-[1.75rem] border border-border bg-card" />
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
          className="relative flex w-full items-center gap-4 rounded-[1.75rem] border border-border bg-card px-5 py-4 text-left shadow-[0_2px_10px_rgba(0,0,0,0.04)] outline-none transition-colors hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring">
          <TemplateIcon kind={first.icon} className="size-12" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold text-foreground">{first.title}</span>
            <span className="mt-0.5 block truncate text-base text-muted-foreground">{first.description}</span>
          </span>
          <span className="sr-only">See all {templates.length} suggested tasks</span>
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="block max-h-[90svh] overflow-y-auto rounded-3xl border-0 bg-background p-5 sm:max-w-xl max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none [&>button:last-child]:hidden">
          <DialogClose aria-label="Close" className="flex size-12 items-center justify-center rounded-full border border-border bg-card shadow-[0_2px_10px_rgba(0,0,0,0.05)] outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
          <div className="mt-6 mb-6 text-center">
            <DialogTitle className="text-2xl font-normal leading-snug">{ngai?.firstName ? `Welcome back, ${ngai.firstName}` : "Welcome back"}</DialogTitle>
            <DialogDescription className="mt-1 text-2xl text-muted-foreground">What can I help with?</DialogDescription>
          </div>
          <div className="space-y-4 pb-6">
            {templates.map((template) => (
              <article key={template.key} className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                <div className="flex items-center gap-5">
                  <TemplateIcon kind={template.icon} className="size-14" />
                  <h3 className="text-xl font-semibold leading-snug text-foreground">{template.title}</h3>
                </div>
                <p className="mt-5 text-base leading-7 text-muted-foreground">{template.description}</p>
                <Link onClick={() => setOpen(false)} href={sectionHref("projects", { template: template.key })} className="mt-6 flex h-12 items-center justify-center rounded-full border border-border px-4 text-base font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{template.action}</Link>
              </article>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
