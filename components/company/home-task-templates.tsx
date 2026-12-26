"use client"

import { HomeActionCard, HomeViewAll } from "@/components/company/home-action-card"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { TASK_TEMPLATES } from "@/lib/task-templates"

const templates = TASK_TEMPLATES.filter((template) => template.home)

/** A few suggested tasks. Start sends the prompt to Gaia. */
export function HomeTaskTemplates() {
  const { sectionHref, sections } = useCompanyPage()
  const gaia = useCompanyGaia()
  if (!gaia || !templates.length || !sections.some((item) => item.key === "projects")) return null

  return (
    <HomeActionCard verb="Recommended" action={<HomeViewAll href={sectionHref("projects", { tab: "templates" })} />}>
      {templates.map((template) => (
        <li key={template.key} className="flex items-center gap-3 py-1">
          <span className="min-w-0 flex-1 truncate text-foreground">{template.title}</span>
          <button type="button" disabled={gaia.sending} aria-label={`Start ${template.title}`} onClick={() => gaia.startChat(template.prompt, { task: true })} className="shrink-0 hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">Start</button>
        </li>
      ))}
    </HomeActionCard>
  )
}
