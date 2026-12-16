"use client"

import Link from "next/link"
import { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = [
  { key: "welcome-notes", title: "Give new customers a warm welcome", description: "Draft a personal welcome email for each customer added in the last seven days. Every Monday, Ngai prepares the drafts for you to review and send.", action: "Set up welcome notes", icon: "mail" },
  { key: "social-posts", title: "Get a head start on next week’s posts", description: "Turn your campaigns into a fresh set of social post drafts. Keep your channels moving with a weekly writing task, with every draft ready for your review.", action: "Set up social posts", icon: "posts" },
  { key: "weekly-summary", title: "See what needs your attention", description: "Bring the week’s workspace activity into one useful summary. Ngai highlights progress, outstanding work and what needs your attention every Friday.", action: "Set up weekly summaries", icon: "report" },
] as const

/** Filled, overlapping shapes follow the sidebar product marks. */
function TemplateIcon({ kind }: { kind: typeof templates[number]["icon"] }) {
  const blend = { mixBlendMode: "multiply" as const }
  return (
    <svg viewBox="0 0 100 100" className="size-14 shrink-0" style={{ isolation: "isolate" }} aria-hidden="true">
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
    <section aria-label="Suggested tasks" className="mx-auto w-full max-w-3xl">
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
        className="relative isolate flex w-full items-center gap-4 rounded-[2rem] border border-border bg-card p-5 text-left shadow-[0_3px_14px_rgba(0,0,0,0.04)] outline-none before:absolute before:inset-x-2 before:-bottom-2 before:-z-10 before:h-8 before:rounded-b-[2rem] before:border before:border-border before:bg-card after:absolute after:inset-x-4 after:-bottom-3.5 after:-z-20 after:h-8 after:rounded-b-[2rem] after:border after:border-border after:bg-card hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring">
        <TemplateIcon kind={first.icon} />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold sm:text-base">{first.title}</span><span className="mt-1 block truncate text-sm text-muted-foreground">{first.description}</span></span>
        <span className="sr-only">View all three suggested tasks</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="block max-h-[90svh] overflow-y-auto rounded-3xl p-6 pt-16 sm:max-w-2xl max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0">
          <div className="mb-5 text-center">
            <DialogTitle className="text-xl font-medium leading-snug">{ngai?.firstName ? `Welcome back, ${ngai.firstName}` : "Welcome back"}</DialogTitle>
            <DialogDescription className="mt-1 text-xl">What can I help with?</DialogDescription>
          </div>
          <div className="space-y-4 pb-6">
            {templates.map((template) => (
              <article key={template.key} className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_3px_14px_rgba(0,0,0,0.035)]">
                <div className="flex items-center gap-4"><TemplateIcon kind={template.icon} /><h3 className="text-base font-semibold leading-7">{template.title}</h3></div>
                <p className="mt-5 text-base leading-7 text-muted-foreground">{template.description}</p>
                <Link onClick={() => setOpen(false)} href={sectionHref("projects", { template: template.key })} className="mt-5 flex min-h-12 items-center justify-center rounded-full border border-border px-4 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{template.action}</Link>
              </article>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
