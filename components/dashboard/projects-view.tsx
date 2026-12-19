"use client"

import { useState } from "react"
import Link from "next/link"
import { FaFolderOpen } from "react-icons/fa"

import { FirstRunState } from "@/components/dashboard/empty-state"
import { MobileDataCard } from "@/components/dashboard/mobile-data-card"
import { MobileCardsSkeleton } from "@/components/dashboard/collection-skeletons"
import { ReactIcon } from "@/components/react-icon"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { deleteProject, duplicateProject, projectSlug, renameProject, type Project } from "@/lib/projects"

export function ProjectsView({
  projects,
  onChanged,
  onNewProject,
  hideHeader = false,
  minimal = false,
  loading = false,
}: {
  projects: Project[]
  onChanged?: () => Promise<void>
  /** Opens a quick-create dialog instead of navigating to /admin/projects?new=1. */
  onNewProject?: () => void
  /** Home page: the tab label already provides the section heading. */
  hideHeader?: boolean
  /** Home page: skip the pitch copy and support line in the empty state. */
  minimal?: boolean
  loading?: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  async function run(action: () => Promise<unknown>, failure: string) {
    setError(null)
    try {
      await action()
      await onChanged?.()
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : failure)
    }
  }

  return (
    <section id="projects" className={cn(hideHeader ? "mt-0" : "mt-4", "scroll-mt-20")}>
      {!hideHeader && (
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-medium text-muted-foreground">Schedules</h2>
          {!loading && <span className="text-xs font-medium text-muted-foreground">{projects.length}</span>}
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="mt-2"><MobileCardsSkeleton rows={4} /></div>
      ) : projects.length === 0 ? (
        <FirstRunState
          className="mt-4"
          label="Project"
          title="No projects yet"
          description={minimal ? undefined : "Projects created for you will show up here."}
          help={minimal ? null : undefined}
          action={
            onNewProject ? (
              <Button onClick={onNewProject}>New Project</Button>
            ) : (
              <Button asChild>
                <Link href="/admin/projects?new=1">New Project</Link>
              </Button>
            )
          }
        />
      ) : (
      <>
        <div className="mt-2 space-y-2">
          {projects.map((project) => {
            return (
              <MobileDataCard
                key={project.id}
                title={project.title}
                subtitle={project.dueDate || "No due date"}
                icon={<ReactIcon icon={FaFolderOpen} className="size-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />}
                href={`/admin/projects/${projectSlug(project)}`}
                ariaLabel={`Open ${project.title}`}
                menuLabel={`Options for ${project.title}`}
                actions={onChanged ? {
                  noun: "project",
                  name: project.title,
                  onRename: (title) => run(() => renameProject(project.id, title), "The project could not be renamed."),
                  onDuplicate: () => run(() => duplicateProject(project), "The project could not be duplicated."),
                  onDelete: () => run(() => deleteProject(project.id), "The project could not be deleted."),
                  deleteMessage: "This removes the project. It cannot be undone.",
                } : undefined}
              />
            )
          })}
        </div>
      </>
      )}

    </section>
  )
}
