"use client"

import type { ReactNode } from "react"
import { MoreVertical, Share2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ItemActionsMenu } from "@/components/dashboard/item-menu"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { MarketingProject } from "@/lib/marketing-projects"
import type { useProjects } from "@/components/company/sections/use-projects"

export function ProjectActions({ project, save, shareButton = false, exportAction }: { project: MarketingProject; save: ReturnType<typeof useProjects>["save"]; shareButton?: boolean; exportAction?: ReactNode }) {
  const { sectionHref } = useCompanyPage()
  const router = useRouter()
  const href = sectionHref("marketing-projects") + "/" + encodeURIComponent(project.id)
  async function share() {
    try {
      await navigator.clipboard.writeText(new URL(href, location.origin).href)
      toast.success("Project link copied. People with workspace access can open it.")
    } catch { toast.error("Couldn't copy the link.") }
  }
  async function change(body: Record<string, unknown>) {
    try { return await save(body) }
    catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't save project."); throw error }
  }
  return <>
    {shareButton && <Button size="sm" data-primary onClick={() => void share()}><Share2 className="size-4" aria-hidden="true" />Share</Button>}
    {exportAction}
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={"Options for " + project.title}><MoreVertical className="size-4" aria-hidden="true" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ItemActionsMenu actions={{
          noun: "project", name: project.title,
          onRename: async title => { await change({ action: "update", id: project.id, title }) },
          onDuplicate: async () => { try { await change({ action: "duplicate", id: project.id }); toast.success("Project duplicated") } catch { /* change displays the error */ } },
          extra: <DropdownMenuItem onSelect={() => void share()}>Share</DropdownMenuItem>,
          deleteMessage: "This project will be removed from your projects.",
          onDelete: async () => {
            await change({ action: "delete", id: project.id })
            if (location.pathname.endsWith("/" + encodeURIComponent(project.id))) router.push(sectionHref("marketing-projects"))
          },
        }} />
      </DropdownMenuContent>
    </DropdownMenu>
  </>
}
