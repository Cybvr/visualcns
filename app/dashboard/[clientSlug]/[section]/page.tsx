import { redirect } from "next/navigation"

import { COMPANY_SECTION_PATHS, type CompanySectionKey } from "@/components/company/company-sections"

/**
 * Legacy flat section URLs (/dashboard/{company}/{section}) now live on their
 * grouped pages, so every one of them redirects there. Unmapped old names
 * still resolve to a sensible neighbour.
 */
export default async function CompanySectionRedirect({ params, searchParams }: { params: Promise<{ clientSlug: string; section: string }>; searchParams: Promise<{ doc?: string; task?: string; note?: string; campaign?: string; view?: string; post?: string }> }) {
  const { clientSlug, section } = await params
  const { doc, task, note, campaign, view, post } = await searchParams
  const base = `/dashboard/${encodeURIComponent(clientSlug)}`
  const documentsPath = COMPANY_SECTION_PATHS.documents ?? "documents"

  const query = new URLSearchParams()
  if (doc) query.set("doc", doc)
  if (task) query.set("task", task)
  if (campaign) query.set("campaign", campaign)
  if (view) query.set("view", view)
  if (post) query.set("post", post)
  const suffix = query.toString()

  // The section's own grouped page.
  const moved = COMPANY_SECTION_PATHS[section as CompanySectionKey]
  if (moved) redirect(`${base}/${moved}${suffix ? `?${suffix}` : ""}`)
  // Creators is the old address of Leads.
  if (section === "creators") redirect(`${base}/${COMPANY_SECTION_PATHS.leads ?? "leads"}`)
  // Help lives on the marketing site now.
  if (section === "ngai" || section === "help") redirect("/help")
  // Old Notes links keep the open note.
  if (section === "notes") redirect(`${base}/${documentsPath}${note ? `?note=${encodeURIComponent(note)}` : ""}`)
  // Drive, finance and media are all Documents.
  if (section === "drive" || section === "documents" || section === "finance" || section === "media") redirect(`${base}/${documentsPath}${doc ? `?doc=${encodeURIComponent(doc)}` : ""}`)
  // Tasks live inside Campaigns.
  if (section === "tasks") redirect(`${base}/${COMPANY_SECTION_PATHS.projects ?? "projects"}${task ? `?task=${encodeURIComponent(task)}` : ""}`)
  // The Security area has no home of its own.
  if (section === "security-home") redirect(`${base}/security/visitors`)
  // Reports, Pulse and the old Marketing pages are now the one Marketing page.
  if (["brand-health", "pulse", "reports", "insights", "seo", "reviews", "google-ads", "business-profile", "marketing-settings"].includes(section)) redirect(`${base}/marketing`)
  // The team and the company's details are in Settings.
  if (section === "team") redirect(`${base}/settings/team`)
  if (section === "about") redirect(`${base}/settings`)
  redirect(base)
}
