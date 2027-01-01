"use client"

import { useCallback, useEffect, useState } from "react"
import { Timestamp } from "firebase/firestore"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import type { CompanyDocument } from "@/lib/company-documents"

/** `source` is "gaia" when the company's own Gaia chat wrote it. */
export type LibraryDocument = CompanyDocument & { source?: string; updatedMs: number }

/** The company's written documents. Null until they have loaded. */
export function useCompanyDocuments() {
  const { user } = useAuth()
  const { company } = useCompanyPage()
  const [documents, setDocuments] = useState<LibraryDocument[] | null>(null)
  const [error, setError] = useState("")

  const reload = useCallback(async () => {
    if (!user) return
    try {
      const response = await fetch(`/api/marketing/documents?companyId=${encodeURIComponent(company.id)}`, {
        headers: { Authorization: `Bearer ${await user.getIdToken()}` },
        cache: "no-store",
      })
      if (!response.ok) throw new Error()
      const data = await response.json() as { documents: (Omit<LibraryDocument, "createdAt" | "updatedAt"> & { createdMs: number })[] }
      setDocuments(data.documents.map(({ createdMs, ...item }) => ({
        ...item,
        ...(createdMs ? { createdAt: Timestamp.fromMillis(createdMs) } : {}),
        ...(item.updatedMs ? { updatedAt: Timestamp.fromMillis(item.updatedMs) } : {}),
      })))
      setError("")
    } catch {
      setError("Couldn't load your documents.")
    }
  }, [company.id, user])

  useEffect(() => { void reload() }, [reload])

  return { documents, error, reload }
}
