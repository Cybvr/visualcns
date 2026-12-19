"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { useAuth } from "@/components/auth-provider"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { usePluginConnection } from "@/components/company/use-plugin-connection"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"

type Scope = { id: string; name: string; logoUrl?: string; website?: string; address?: string; phone?: string }

/** Compose as its own page. A company sends only from its own Gmail, so without one it sees the connect card. */
export function CompanyComposePage({ scope, sentHref }: { scope: Scope; sentHref: string }) {
  const { user } = useAuth()
  const router = useRouter()
  const gmail = usePluginConnection("gmail", scope.id)
  const [connected, setConnected] = useState<boolean | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    void user.getIdToken()
      .then((idToken) => fetch(`/api/email/google/status?companyId=${encodeURIComponent(scope.id)}`, { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" }))
      .then((response) => response.json().catch(() => ({})) as Promise<{ configured?: boolean }>)
      .then((result) => { if (active) setConnected(Boolean(result.configured)) })
      .catch(() => { if (active) setConnected(false) })
    return () => { active = false }
  }, [scope.id, user, gmail.justConnected])

  const toSent = () => router.push(sentHref)

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col px-0 pt-3 pb-5 sm:px-6 sm:pt-4 sm:pb-6">
      {connected === false && <PluginSetupCard plugin="gmail" onClick={gmail.connect} busy={gmail.connecting} />}
      {connected && <QuickEmailComposer inline open onOpenChange={(open) => { if (!open) toSent() }} onSent={toSent} companyScope={scope} />}
    </main>
  )
}
