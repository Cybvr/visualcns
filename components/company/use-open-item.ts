"use client"

import { useContext } from "react"
import { useRouter } from "next/navigation"

import { CompanyPageContext } from "@/components/company/company-page-context"
import { FlowProjectContext } from "@/components/company/sections/marketing-flow"

/** The section each kind of item has its page under. */
export type ItemSection = "social" | "outreach" | "ads"

/**
 * Opens an email, post or ad on its own page; "new" starts one. The page goes back to where it was
 * opened from. Null where there is no company to open it in.
 */
export function useOpenItem() {
  const page = useContext(CompanyPageContext)
  const projectId = useContext(FlowProjectContext)?.id
  const router = useRouter()
  if (!page) return null
  return (section: ItemSection, id: string, project = projectId) => {
    const query = new URLSearchParams({ ...(project ? { project } : {}), from: window.location.pathname + window.location.search })
    router.push(`${page.sectionHref(section)}/${encodeURIComponent(id)}?${query}`)
  }
}
