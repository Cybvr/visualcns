"use client"

import { HomeActionCard, HomeActionRow, HomeViewAll } from "@/components/company/home-action-card"
import { AUTOMATION_TEMPLATES } from "@/lib/automations"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = AUTOMATION_TEMPLATES.filter((template) => template.homeAction)

export function HomeTaskTemplates() {
  const { sectionHref, sections, admin } = useCompanyPage()
  if (!templates.length || !admin || !sections.some((item) => item.key === "projects")) return null

  // Laid out like the tasks card: a heading, View all, then each suggestion as a row.
  return (
      <HomeActionCard verb="Recommended" action={<HomeViewAll href={sectionHref("projects", { tab: "templates" })} />}>
        {templates.slice(0, 3).map((template) => (
          <HomeActionRow key={template.key} href={sectionHref("projects", { template: template.key })} title={template.title} detail={template.description} />
        ))}
      </HomeActionCard>
  )
}
