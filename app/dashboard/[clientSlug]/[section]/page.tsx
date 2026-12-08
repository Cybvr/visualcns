import { redirect } from "next/navigation"

import { CompanySection } from "@/components/company/sections/company-section"
import { isCompanySection } from "@/components/company/company-sections"

export default async function CompanySectionPage({ params, searchParams }: { params: Promise<{ clientSlug: string; section: string }>; searchParams: Promise<{ doc?: string; task?: string; note?: string }> }) {
  const { clientSlug, section } = await params
  const { doc, task, note } = await searchParams
  // Old Notes links keep the open note.
  if (section === "notes") redirect(`/dashboard/${encodeURIComponent(clientSlug)}/drive${note ? `?note=${encodeURIComponent(note)}` : ""}`)
  if (section === "drive") return <CompanySection section="documents" />
  if (section === "documents" || section === "finance" || section === "media") redirect(`/dashboard/${encodeURIComponent(clientSlug)}/drive${doc ? `?doc=${encodeURIComponent(doc)}` : ""}`)
  if (section === "tasks") redirect(`/dashboard/${encodeURIComponent(clientSlug)}/projects${task ? `?task=${encodeURIComponent(task)}` : ""}`)
  // Reports, Pulse and the old Marketing pages are now the one Marketing page.
  if (["brand-health", "pulse", "reports", "insights", "seo", "reviews", "google-ads", "business-profile", "marketing-settings"].includes(section)) redirect(`/dashboard/${encodeURIComponent(clientSlug)}/marketing`)
  if (section === "analytics") redirect(`/dashboard/${encodeURIComponent(clientSlug)}/settings/analytics`)
  if (section === "activity") redirect(`/dashboard/${encodeURIComponent(clientSlug)}/notifications`)
  if (section === "team") redirect(`/dashboard/${encodeURIComponent(clientSlug)}`)
  if (section === "about") redirect(`/dashboard/${encodeURIComponent(clientSlug)}/settings`)
  if (section === "notifications") return <CompanySection section="activity" />
  if (!isCompanySection(section)) redirect(`/dashboard/${encodeURIComponent(clientSlug)}`)
  return <CompanySection section={section} />
}
