"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { ClientProjectCreateSheet } from "@/components/dashboard/client-project-create-sheet"
import { ProjectsView } from "@/components/dashboard/projects-view"
import { TemplatesView } from "@/components/dashboard/templates-view"
import { getProjectsByCompanyId, type Project } from "@/lib/projects"

export function ClientSectionPage({ section }: { section: "projects" }) {
  const { appUser } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const companyId = appUser?.companyId ?? ""
  const clientName = appUser?.company || appUser?.displayName || ""
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const fetchData = useCallback(async () => {
    if (!companyId) { setLoading(false); return }
    setError(false)
    try {
      setProjects(await getProjectsByCompanyId(companyId))
    } catch (error) {
      console.error(`Error loading ${section}:`, error)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [companyId, section])

  useEffect(() => { fetchData() }, [fetchData])

  const creatingProject = searchParams.get("new") === "1"

  async function handleProjectCreated() {
    await fetchData()
    router.replace("/admin/projects")
  }

  return (
    <>
      <main className="mx-auto w-full max-w-5xl px-4 pb-12 sm:px-6">
        {error ? <p className="py-12 text-sm text-destructive">Couldn&apos;t load this section.</p>
          : (
            <>
              <ProjectsView projects={projects} loading={loading} onChanged={fetchData} />
              <TemplatesView companyId={companyId} clientName={clientName} onCreated={fetchData} />
            </>
          )}
      </main>
      <ClientProjectCreateSheet
        open={creatingProject}
        companyId={companyId}
        clientName={clientName}
        onOpenChange={(open) => {
          if (!open) router.replace("/admin/projects")
        }}
        onCreated={handleProjectCreated}
      />
    </>
  )
}
