"use client"

import { MoreVertical } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ItemActionsMenu, ItemActionsRows, type ItemActions } from "@/components/dashboard/item-menu"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { MarketingProject } from "@/lib/marketing-projects"
import type { useProjects } from "@/components/company/sections/use-projects"

export function ProjectActions({ project, save, inPageHeader = false }: { project: MarketingProject; save: ReturnType<typeof useProjects>["save"]; inPageHeader?: boolean }) {
  const { sectionHref } = useCompanyPage()
  const router = useRouter()
  async function change(body: Record<string, unknown>) {
    try { return await save(body) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't save campaign."); throw error }
  }
  const actions: ItemActions = {
    noun: "campaign", name: project.title,
    onRename: async title => { await change({ action: "update", id: project.id, title }) },
    onDuplicate: async () => { try { await change({ action: "duplicate", id: project.id }); toast.success("Campaign duplicated") } catch { /* change displays the error */ } },
    deleteMessage: "This campaign will be removed from your campaigns.",
    onDelete: async () => {
      await change({ action: "delete", id: project.id })
      if (location.pathname.endsWith("/" + encodeURIComponent(project.id))) router.push(sectionHref("marketing-projects"))
    },
  }
  // On the project's own page (inPageHeader) phones list every action as a row of the ⋮ sheet, so the menu is for larger screens only.
  return <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className={inPageHeader ? "max-md:hidden" : undefined} aria-label={"Options for " + project.title}><MoreVertical className="size-4" aria-hidden="true" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ItemActionsMenu actions={actions} />
      </DropdownMenuContent>
    </DropdownMenu>
    {inPageHeader && <ItemActionsRows actions={actions} />}
  </>
}
