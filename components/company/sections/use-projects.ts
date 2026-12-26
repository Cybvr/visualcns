"use client"

import { useCallback, useEffect, useState } from "react"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import type { MarketingProject, ProjectListItem } from "@/lib/marketing-projects"

/** The company's projects, and a way to create or change one. */
export function useProjects({ includeLibrary = false } = {}) {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const [projects, setProjects] = useState<ProjectListItem[] | null>(null)
  const [error, setError] = useState("")

  const call = useCallback(async <T,>(body?: Record<string, unknown>): Promise<T> => {
    if (!user) throw new Error("Please sign in.")
    const token = await user.getIdToken()
    const response = await fetch(body ? "/api/marketing/projects" : `/api/marketing/projects?companyId=${encodeURIComponent(company.id)}${includeLibrary ? "&library=1" : ""}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify({ companyId: company.id, ...body }) } : {}),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data?.error || "Something went wrong. Please try again.")
    return data as T
  }, [company.id, includeLibrary, user])

  const reload = useCallback(async () => {
    try {
      setProjects((await call<{ projects: ProjectListItem[] }>()).projects)
      setError("")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't load campaigns.")
    }
  }, [call])

  useEffect(() => {
    if (user) void reload()
  }, [reload, user])

  const save = useCallback(async (body: Record<string, unknown>) => {
    const { project } = await call<{ project: MarketingProject }>(body)
    await reload()
    return project
  }, [call, reload])

  return { projects, error, reload, save }
}
