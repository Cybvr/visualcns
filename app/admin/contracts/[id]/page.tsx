"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { worksAt } from "@/lib/company-membership"
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-page-skeleton"
import { ContractDocument } from "@/components/dashboard/contract-document"
import { ContextualEmailButton } from "@/components/dashboard/contextual-email-button"
import { DocumentActions } from "@/components/dashboard/document-actions"
import { usePageTitle } from "@/components/dashboard/page-title-context"
import { useCompanyRef } from "@/components/dashboard/use-company-ref"
import { getBusinessProfile, type BusinessProfile } from "@/lib/business-profile"
import { getContract, type Contract } from "@/lib/billing"
import { contractEmailContext } from "@/lib/document-emails"

export default function ContractDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, appUser, isAdmin, isImpersonating } = useAuth()
  const [contract, setContract] = useState<Contract | null>(null)
  const [issuer, setIssuer] = useState<BusinessProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const companyRef = useCompanyRef(contract?.companyId, isAdmin && !isImpersonating)

  usePageTitle(contract?.title ?? null, "/admin/contracts")

  useEffect(() => {
    if (!id || !user || !appUser) return
    let active = true
    setLoading(true)
    Promise.all([getContract(id), getBusinessProfile()])
      .then(([record, profile]) => {
        if (!active) return
        setIssuer(profile)
        if (!record) {
          setContract(null)
          return
        }
        const adminView = isAdmin && !isImpersonating
        const visible = adminView || (worksAt(appUser, record.companyId) && record.status !== "draft")
        setContract(visible ? record : null)
      })
      .catch((error) => {
        console.error("Error loading contract:", error)
        if (active) setFailed(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [appUser, id, isAdmin, isImpersonating, user])

  if (!user) return null
  if (loading) return <DashboardPageSkeleton variant="detail" />

  if (failed || !contract) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <Link href="/admin/contracts" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Back to contracts</Link>
        <p className="mt-12 text-sm text-muted-foreground">This contract couldn’t be found or you don’t have access to it.</p>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/contracts" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4" />Back to contracts</Link>
        <div className="flex items-center gap-2">
          {isAdmin && !isImpersonating && companyRef && <ContextualEmailButton label="Send contract" context={contractEmailContext(contract, companyRef)} />}
          <DocumentActions url={contract.url} />
        </div>
      </div>

      <ContractDocument contract={contract} issuer={issuer ?? undefined} />
    </main>
  )
}
