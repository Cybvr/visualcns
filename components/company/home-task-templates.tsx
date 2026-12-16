"use client"

import Link from "next/link"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = [
  { key: "welcome-notes", title: "Give new customers a warm welcome", description: "Draft a personal welcome email for each customer added in the last seven days. Every Monday, Ngai prepares the drafts for you to review and send.", action: "Set up welcome notes", icon: "mail" },
  { key: "social-posts", title: "Get a head start on next week’s posts", description: "Turn your campaigns into a fresh set of social post drafts. Keep your channels moving with a weekly writing task, with every draft ready for your review.", action: "Set up social posts", icon: "posts" },
  { key: "weekly-summary", title: "See what needs your attention", description: "Bring the week’s workspace activity into one useful summary. Ngai highlights progress, outstanding work and what needs your attention every Friday.", action: "Set up weekly summaries", icon: "report" },
] as const

/** Original line illustrations share the navigation's rounded strokes, with more detail. */
function TemplateIcon({ kind }: { kind: typeof templates[number]["icon"] }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-14 shrink-0" aria-hidden="true">
      {kind === "mail" ? <>
        <rect x="8" y="19" width="46" height="34" rx="7" fill="currentColor" fillOpacity=".04" />
        <path d="m9 23 19 14a5 5 0 0 0 6 0l19-14M10 50l15-13m27 13L38 38" />
        <path d="M23 19v-8h24v8M29 12h12M29 17h7" />
        <circle cx="50" cy="15" r="9" fill="var(--card, white)" /><path d="M50 11v8m-4-4h8" />
      </> : kind === "posts" ? <>
        <rect x="15" y="9" width="36" height="42" rx="6" fill="currentColor" fillOpacity=".04" />
        <path d="M10 20H8v34a4 4 0 0 0 4 4h28v-2M22 17h13m-13 5h8" />
        <rect x="22" y="28" width="22" height="15" rx="3" /><path d="m23 40 6-6 5 5 4-4 5 5M23 47h14" /><circle cx="39" cy="32" r="1" />
        <path d="m51 4 1.5 4.5L57 10l-4.5 1.5L51 16l-1.5-4.5L45 10l4.5-1.5Z" fill="var(--card, white)" />
      </> : <>
        <rect x="13" y="8" width="38" height="48" rx="6" fill="currentColor" fillOpacity=".04" />
        <path d="M23 8v5h18V8M21 23h22M21 28h13M22 45v-7m8 7V34m8 11V31m-19 18h24" />
        <circle cx="49" cy="48" r="10" fill="var(--card, white)" /><path d="m44 48 3 3 6-6" />
      </>}
    </svg>
  )
}

export function HomeTaskTemplates() {
  const { sectionHref, sections, admin } = useCompanyPage()
  if (!admin || !sections.some((item) => item.key === "projects")) return null
  return (
    <section aria-label="Suggested tasks" className="mx-auto w-full max-w-3xl space-y-3">
      <p className="px-2 text-xs font-medium tracking-wide text-muted-foreground">A little help, every week</p>
      {templates.map((template) => (
        <details key={template.key} className="group rounded-3xl border border-border bg-card shadow-[0_3px_14px_rgba(0,0,0,0.035)] open:pb-5">
          <summary className="flex cursor-pointer list-none items-center gap-4 rounded-3xl p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <TemplateIcon kind={template.icon} />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-6 sm:text-base">{template.title}</span><span className="mt-0.5 block truncate text-sm text-muted-foreground group-open:hidden">{template.description}</span></span>
            <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden="true">+</span>
          </summary>
          <div className="px-5 sm:px-6"><p className="text-sm leading-7 text-muted-foreground sm:text-base">{template.description}</p>
            <Link href={sectionHref("projects", { template: template.key })} className="mt-5 flex min-h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{template.action}</Link>
          </div>
        </details>
      ))}
    </section>
  )
}
