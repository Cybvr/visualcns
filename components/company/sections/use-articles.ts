"use client"

import { useCallback, useContext, useEffect, useRef, useState } from "react"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { CompanyPageContext } from "@/components/company/company-page-context"
import type { Article } from "@/lib/marketing-flow"

/** The company's Library articles. Pass the run's article ids so a new run brings its own in. */
export function useArticles(runIds?: string[]) {
  const { user } = useAuth()
  const companyId = useContext(CompanyPageContext)?.company.id ?? ""
  const userRef = useRef(user)
  userRef.current = user
  const [articles, setArticles] = useState<Article[] | null>(null)
  const [error, setError] = useState("")
  const signedIn = Boolean(user)
  // Gaia may have written or changed one, so look again when it finishes.
  const gaiaBusy = Boolean(useOptionalAgent()?.sending)
  const runKey = (runIds ?? []).join(",")

  const request = useCallback(async (body?: Record<string, unknown>) => {
    const token = await userRef.current?.getIdToken()
    if (!token) throw new Error("Please sign in to see the Library.")
    const response = await fetch(body ? "/api/marketing/articles" : `/api/marketing/articles?companyId=${encodeURIComponent(companyId)}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify({ ...body, companyId }) } : {}),
    })
    const data = await response.json().catch(() => ({})) as { articles?: Article[]; error?: string }
    if (!response.ok || !data.articles) throw new Error(data.error || "Something went wrong. Please try again.")
    return data.articles
  }, [companyId])

  useEffect(() => {
    if (!companyId || !signedIn || gaiaBusy) return
    let active = true
    request().then(
      (rows) => { if (active) { setArticles(rows); setError("") } },
      (caught) => { if (active) setError(caught instanceof Error ? caught.message : "Couldn't load articles.") },
    )
    return () => { active = false }
  }, [companyId, signedIn, gaiaBusy, runKey, request])

  /** Saves or removes one. Throws when it didn't go through, so an open editor keeps its words. */
  const change = useCallback(async (body: Record<string, unknown>) => setArticles(await request(body)), [request])

  return { articles, error, change }
}
