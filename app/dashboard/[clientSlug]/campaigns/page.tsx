"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ChevronDown, ChevronUp, Eye, ListTodo, Megaphone } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { worksAt } from "@/lib/company-membership"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ItemActionsMenu } from "@/components/dashboard/item-menu"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { SectionAddButton } from "@/components/company/section-add-button"
import { TaskDetailSheet } from "@/components/company/task-detail-sheet"
import { campaignGridCardProps, useCampaignShare } from "@/components/dashboard/campaign-grid-card"
import { CampaignStatusButtons } from "@/components/dashboard/campaign-status-control"
import { CollectionView, collectionDate } from "@/components/dashboard/collection-view"
import { NewProjectDialog } from "@/components/dashboard/new-project-dialog"
import { ProjectDetail } from "@/components/dashboard/project-detail"
import { deleteProjectWithTasks, duplicateProject, getProject, isProjectArchived, projectStatusMeta, renameProject, setProjectArchived, updateProject, type Project, type ProjectStatus } from "@/lib/projects"
import { taskStatusMeta, tsToMillis } from "@/lib/tasks"

export default function CampaignsPage() {
  const agent = useOptionalAgent()
  const { company, projects: loadedProjects, admin, emptyProjectsLabel, tasks, tasksLoading, updateParams, setRecordOpen, invoices, sectionHref, mode, goToSection } = useCompanyPage()
  const share = useCampaignShare()
  // On the dashboard, the client's public page is one click from an open campaign.
  const visitHref = mode === "tabs" ? admin?.sharePath : undefined
  const { appUser } = useAuth()
  // The public page has no admin handle, but the agency's own admins can still create campaigns there.
  const canCreate = Boolean(admin)
    || appUser?.role === "superadmin"
    || (appUser?.role === "admin" && Boolean(appUser.agencyId) && appUser.agencyId === company.agencyId)
  const canManageCampaigns = canCreate || worksAt(appUser, company.id)
  const canDeleteCampaigns = canCreate
  const [addedProjects, setAddedProjects] = useState<Project[]>([])
  const [removedProjectIds, setRemovedProjectIds] = useState<string[]>([])
  // Campaigns made or edited here show at once, before the company data reloads.
  const projects = [
    ...addedProjects.filter((added) => !loadedProjects.some((project) => project.id === added.id)),
    ...loadedProjects.map((project) => addedProjects.find((added) => added.id === project.id) ?? project),
  ]
    .filter((project) => !removedProjectIds.includes(project.id))
    // Most recently changed first, the way the Home tab lists them.
    .sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt)))
  const searchParams = useSearchParams()
  // Posts live on the Social page now: an old shared post link (?view=content&post=) goes there.
  const oldPostLink = searchParams.get("view") === "content" ? searchParams.get("post") : null
  const redirectedPost = useRef<string | null>(null)
  useEffect(() => {
    if (!oldPostLink || redirectedPost.current === oldPostLink) return
    redirectedPost.current = oldPostLink
    goToSection("social", { post: oldPostLink })
  }, [oldPostLink, goToSection])
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  // The open campaign reads as the last crumb in the page's breadcrumb bar.
  useRecordTitle(selectedProject?.title)
  const openCampaignId = selectedProject?.id
  // Opening a campaign swaps the page in place, so the panel keeps the list's scroll
  // position. Take it back to the top so the campaign starts at its heading.
  useEffect(() => {
    if (!openCampaignId) return
    document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]')?.scrollTo({ top: 0 })
  }, [openCampaignId])
  const projectOpen = Boolean(selectedProject)
  useEffect(() => {
    setRecordOpen(projectOpen)
    return () => setRecordOpen(false)
  }, [projectOpen, setRecordOpen])

  // A task link opens the job the task belongs to, with the task on top.
  const linkedTaskId = searchParams.get("task")
  useEffect(() => {
    if (!linkedTaskId) return
    const projectId = tasks.find((task) => task.id === linkedTaskId)?.projectId
    const project = projectId ? projects.find((item) => item.id === projectId) : undefined
    if (project) setSelectedProject((current) => current?.id === project.id ? current : project)
  }, [linkedTaskId, projects, tasks])

  // The open campaign follows the address, so links, refresh and the back button all work.
  const linkedCampaignId = searchParams.get("campaign")
  useEffect(() => {
    if (!linkedCampaignId) {
      if (!linkedTaskId) setSelectedProject(null)
      return
    }
    const project = projects.find((item) => item.id === linkedCampaignId)
    if (project) setSelectedProject((current) => current?.id === project.id ? current : project)
  }, [linkedCampaignId, linkedTaskId, projects])

  // An open campaign lives in the address (?campaign=id), with its tab as ?view=.
  function openCampaign(project: Project) {
    updateParams({ campaign: project.id, view: null, task: null })
  }

  function closeCampaign() {
    updateParams({ campaign: null, view: null, task: null })
  }

  // Campaign edits show at once, before the company data reloads.
  function patchSelected(patch: Partial<Project>) {
    if (!selectedProject) return
    const patched = { ...selectedProject, ...patch }
    setSelectedProject(patched)
    setAddedProjects((list) => [patched, ...list.filter((project) => project.id !== patched.id)])
    // A new name belongs to the shell's own campaign list too, so refetch it now
    // rather than leaving the old name in the sidebar until the next page load.
    if (patch.title) void admin?.reload()
  }

  const jobTasks = selectedProject ? tasks.filter((task) => task.projectId === selectedProject.id) : []
  const publicTasks = (
    <CollectionView
      className=""
      items={jobTasks}
      loading={tasksLoading}
      getKey={(task) => task.id}
      searchFields={(task) => [task.name, (taskStatusMeta[task.status] ?? taskStatusMeta.todo).label, task.dueDate]}
      searchPlaceholder="Search tasks"
      viewKey="tasks"
      empty={{ icon: ListTodo, title: "No shared tasks yet" }}
      card={(task) => ({
        icon: <ListTodo className="size-4 text-muted-foreground" aria-hidden="true" />,
        title: task.name,
        subtitle: task.dueDate ? `Due ${task.dueDate}` : undefined,
        preview: <span className="text-lg font-semibold tracking-[-0.02em] text-foreground">{(taskStatusMeta[task.status] ?? taskStatusMeta.todo).label}</span>,
        onClick: () => updateParams({ task: task.id }),
        ariaLabel: `View task: ${task.name}`,
      })}
      row={(task) => ({ subtitle: task.dueDate ? `Due ${task.dueDate}` : undefined, trailing: (taskStatusMeta[task.status] ?? taskStatusMeta.todo).label })}
    />
  )
  const [creatingProject, setCreatingProject] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleDuplicate(project: Project) {
    if (!canManageCampaigns || busy) return
    setBusy(true)
    try {
      const copyId = await duplicateProject(project)
      if (admin) await admin.reload()
      else {
        const copy = await getProject(copyId)
        if (copy) setAddedProjects((current) => [copy, ...current.filter((item) => item.id !== copy.id)])
      }
      toast.success("Campaign duplicated")
    } catch (error) {
      console.error("Error duplicating campaign:", error)
      toast.error("The campaign could not be duplicated.")
    } finally {
      setBusy(false)
    }
  }

  async function handleRename(project: Project, title: string) {
    if (!canManageCampaigns || title === project.title) return
    try {
      await renameProject(project.id, title)
      if (admin) await admin.reload()
      else {
        const renamed = { ...project, title }
        setAddedProjects((current) => [renamed, ...current.filter((item) => item.id !== renamed.id)])
      }
      toast.success("Campaign renamed")
    } catch (error) {
      console.error("Error renaming campaign:", error)
      toast.error("The campaign could not be renamed.")
    }
  }

  /** Play, pause or stop a campaign, from its row in the list or its own header. */
  async function handleStatus(project: Project, status: ProjectStatus) {
    if (!canManageCampaigns || project.status === status) return
    const previous = project.status
    // Show the new state at once, then save it.
    setAddedProjects((current) => [{ ...project, status }, ...current.filter((item) => item.id !== project.id)])
    // The open campaign's header shows the same state, so it lights up with the row.
    setSelectedProject((current) => current?.id === project.id ? { ...current, status } : current)
    try {
      await updateProject(project.id, { status })
      if (admin) await admin.reload()
    } catch (error) {
      console.error("Error updating campaign status:", error)
      setAddedProjects((current) => [{ ...project, status: previous }, ...current.filter((item) => item.id !== project.id)])
      setSelectedProject((current) => current?.id === project.id ? { ...current, status: previous } : current)
      toast.error("The campaign status could not be changed.")
    }
  }

  /** What a campaign's menu offers, on its row and on its own page. */
  function actionsFor(project: Project) {
    return {
      noun: "campaign",
      name: project.title,
      onRename: canManageCampaigns ? (title: string) => handleRename(project, title) : undefined,
      onDuplicate: canManageCampaigns ? () => handleDuplicate(project) : undefined,
      onArchive: canManageCampaigns && !isProjectArchived(project) ? () => handleArchive(project, true) : undefined,
      onRestore: canManageCampaigns && isProjectArchived(project) ? () => handleArchive(project, false) : undefined,
      extra: canManageCampaigns ? share.shareItem(project) : undefined,
      onDelete: canDeleteCampaigns ? () => handleDelete(project) : undefined,
    }
  }

  async function handleDelete(project: Project) {
    if (!canDeleteCampaigns) return
    try {
      await deleteProjectWithTasks(project.id)
      if (admin) await admin.reload()
      else {
        setRemovedProjectIds((current) => [...current, project.id])
        setAddedProjects((current) => current.filter((item) => item.id !== project.id))
      }
      toast.success("Campaign deleted")
    } catch (deleteError) {
      console.error("Error deleting campaign:", deleteError)
      toast.error("The campaign could not be deleted.")
    }
  }

  async function handleArchive(project: Project, isArchived: boolean) {
    if (!canManageCampaigns) return
    try {
      const updatedAt = await setProjectArchived(project.id, isArchived)
      if (admin) await admin.reload()
      else {
        const updated = { ...project, isArchived, updatedAt }
        setAddedProjects((current) => [updated, ...current.filter((item) => item.id !== updated.id)])
      }
      toast.success(isArchived ? "Campaign archived" : "Campaign restored")
    } catch (error) {
      console.error(`Error ${isArchived ? "archiving" : "restoring"} campaign:`, error)
      toast.error(`The campaign could not be ${isArchived ? "archived" : "restored"}.`)
    }
  }

  // The campaign's own page borrows the product page's header: back, preview, share,
  // an Actions menu and a way to step through the other campaigns.
  const openIndex = selectedProject ? projects.findIndex((item) => item.id === selectedProject.id) : -1
  const previousCampaign = openIndex > 0 ? projects[openIndex - 1] : null
  const nextCampaign = openIndex >= 0 && openIndex < projects.length - 1 ? projects[openIndex + 1] : null

  function shareCampaign() {
    void navigator.clipboard?.writeText(window.location.href)
      .then(() => toast.success("Campaign link copied"), () => toast.error("Couldn't copy the link."))
  }

  const campaignActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {visitHref && (
        <Button type="button" variant="outline" onClick={() => window.open(visitHref, "_blank", "noopener,noreferrer")}>
          <Eye className="size-4" aria-hidden="true" />
          Preview
        </Button>
      )}
      <Button type="button" variant="outline" onClick={shareCampaign}>Share</Button>
      {selectedProject && (
        <Button type="button" onClick={() => agent?.setOpen(true)}>Ask Ngai</Button>
      )}
      {selectedProject && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">Actions</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <ItemActionsMenu actions={actionsFor(selectedProject)} />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon" aria-label="Previous campaign" title="Previous campaign" disabled={!previousCampaign} onClick={() => previousCampaign && openCampaign(previousCampaign)}>
          <ChevronUp className="size-4" aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="icon" aria-label="Next campaign" title="Next campaign" disabled={!nextCampaign} onClick={() => nextCampaign && openCampaign(nextCampaign)}>
          <ChevronDown className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )

  return (
    <div className={selectedProject ? "mt-0" : "mt-5"}>
      {selectedProject ? (
        <div className="md:px-4">
          <PageActions>{campaignActions}</PageActions>
          <div className="mt-0">
            <ProjectDetail
              key={selectedProject.id}
              previewRun={canManageCampaigns}
              project={selectedProject}
              isAdmin={Boolean(admin)}
              publicView={!admin}
              embedded
              assetsHref={sectionHref("assets")}
              companyId={company.id}
              companySlug={company.slug}
              clientName={company.name}
              clientLogoUrl={company.logoUrl}
              publicTasks={admin ? undefined : publicTasks}
              /* The agency writes and manages; only the client approves. */
              canEditCampaign={canCreate}
              canReview={!admin && worksAt(appUser, company.id)}
              invoices={invoices.filter((invoice) => invoice.projectId === selectedProject.id)}
              onProjectPatched={patchSelected}
              onBack={closeCampaign}
              onProjectDeleted={admin ? async () => {
                await admin.reload()
                closeCampaign()
              } : undefined}
            />
          </div>
        </div>
      ) : (
        <>
          <h2 className="sr-only">Campaigns</h2>
          <CollectionView
            className="mt-4"
            items={projects}
            getKey={(project) => project.id}
            searchFields={(project) => [project.title, project.service, project.status, project.dueDate]}
            searchPlaceholder="Search campaigns"
            viewKey="company-campaigns"
            fixedView="list"
            hidePhoneThumbnail
            createAction={canCreate ? { label: "New campaign", onClick: () => setCreatingProject(true) } : undefined}
            empty={{
              icon: Megaphone,
              title: canCreate ? "No campaigns yet" : emptyProjectsLabel ?? "No campaigns yet",
              action: canCreate ? <SectionAddButton label="New campaign" onClick={() => setCreatingProject(true)} /> : undefined,
            }}
            date={(project) => tsToMillis(project.updatedAt) || tsToMillis(project.createdAt)}
            itemActions={actionsFor}
            card={(project) => campaignGridCardProps(project, { onOpen: () => openCampaign(project) })}
            columns={[
              { header: "Campaign", cell: (project) => <span className="flex items-center gap-3"><Megaphone className="size-4 text-amber-500" />{project.title}</span> },
              { header: "Status", cell: (project) => <span onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>{canManageCampaigns ? <CampaignStatusButtons status={project.status} onChange={(status) => void handleStatus(project, status)} /> : projectStatusMeta[project.status]?.label}</span> },
              { header: "Date", cell: (project) => <span className="text-muted-foreground">{collectionDate(project.updatedAt || project.createdAt) || "—"}</span> },
            ]}
            row={(project) => ({
              subtitle: project.service || undefined,
              trailing: canManageCampaigns
                ? <CampaignStatusButtons status={project.status} onChange={(status) => void handleStatus(project, status)} />
                : (projectStatusMeta[project.status]?.label ?? undefined),
            })}
          />
        </>
      )}

      {!admin && <TaskDetailSheet />}
      {share.dialog}

      {canCreate && (
        <NewProjectDialog
          open={creatingProject}
          onOpenChange={setCreatingProject}
          initialCompanyId={company.id}
          onCreated={async (project) => {
            if (admin) await admin.reload()
            else setAddedProjects((current) => [project, ...current])
            openCampaign(project)
          }}
        />
      )}
    </div>
  )
}
