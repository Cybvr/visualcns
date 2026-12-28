"use client"

import { useCallback, useContext, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { CompanyPageContext } from "@/components/company/company-page-context"
import type { Article } from "@/lib/marketing-flow"

export type ArticleRequest = (body?: Record<string, unknown>) => Promise<{ articles: Article[]; id?: string }>

/** An article's words without its formatting. */
export const articleText = (html: string) => new DOMParser()
  .parseFromString(html.replace(/<\/(p|h[1-6]|li|blockquote|tr)>|<br\s*\/?>/gi, "$&\n"), "text/html").body.textContent?.trim() ?? ""

/** Copies with its headings and lists, so it pastes into a website editor as it looks here. */
export function copyArticle(title: string, html: string) {
  const heading = document.createElement("h1")
  heading.textContent = title
  const copied = typeof ClipboardItem === "undefined"
    ? navigator.clipboard.writeText(`${title}\n\n${articleText(html)}`)
    : navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([heading.outerHTML + html], { type: "text/html" }),
        "text/plain": new Blob([`${title}\n\n${articleText(html)}`], { type: "text/plain" }),
      })])
  void copied.then(() => toast.success("Copied."), () => toast.error("Couldn't copy."))
}

/** The company's Library articles. Pass the run's article ids so a new run brings its own in, and `drawing` while their pictures are being made. */
export function useArticles(runIds?: string[], drawing = false) {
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

  const request: ArticleRequest = useCallback(async (body) => {
    const token = await userRef.current?.getIdToken()
    if (!token) throw new Error("Please sign in to see the Library.")
    const response = await fetch(body ? "/api/marketing/articles" : `/api/marketing/articles?companyId=${encodeURIComponent(companyId)}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify({ ...body, companyId }) } : {}),
    })
    const data = await response.json().catch(() => ({})) as { articles?: Article[]; id?: string; error?: string }
    if (!response.ok || !data.articles) throw new Error(data.error || "Something went wrong. Please try again.")
    return { articles: data.articles, id: data.id }
  }, [companyId])

  useEffect(() => {
    if (!companyId || !signedIn || gaiaBusy) return
    let active = true
    const load = () => request().then(
      ({ articles: rows }) => { if (active) { setArticles(rows); setError("") } },
      (caught) => { if (active) setError(caught instanceof Error ? caught.message : "Couldn't load articles.") },
    )
    void load()
    const timer = drawing ? window.setInterval(load, 5_000) : undefined
    return () => { active = false; window.clearInterval(timer) }
  }, [companyId, signedIn, gaiaBusy, runKey, request, drawing])

  /** Saves or removes one and updates the list. Throws when it didn't go through. */
  const change = useCallback(async (body: Record<string, unknown>) => {
    const result = await request(body)
    setArticles(result.articles)
    return result.id ?? ""
  }, [request])

  return { articles, error, change, request }
}
