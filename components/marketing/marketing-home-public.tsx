"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { useAuth } from "@/components/auth-provider"
import { FlowSourceContext, GATED, readGuestRun, saveGuestRun, type FlowSource } from "@/components/company/sections/marketing-flow"
import MarketingPage from "@/components/company/sections/marketing-home"
import { SignupDialog } from "@/components/signup-dialog"
import type { FlowState } from "@/lib/marketing-flow"
import { getOrganization, organizationRef } from "@/lib/organizations"

const PAGE_PATH = "/products/marketing"

/**
 * Marketing Home on the public page. Visitors run the first two steps for free;
 * the rest needs an account. Anyone already in a company goes to its own
 * Marketing page, which carries on with the run they started here.
 */
export function MarketingHomePublic() {
  const router = useRouter()
  const { user, appUser, loading } = useAuth()
  const [gateOpen, setGateOpen] = useState(false)
  const [guestFlow, setGuestFlow] = useState<FlowState | null>(null)

  // Signed in with a company: their own Marketing page is the home for this.
  useEffect(() => {
    if (loading || !user || !appUser?.companyId) return
    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => { if (active && organization) router.replace(`/dashboard/${encodeURIComponent(organizationRef(organization))}/marketing`) })
      .catch(() => undefined)
    return () => { active = false }
  }, [appUser?.companyId, loading, router, user])

  const source = useMemo<FlowSource>(() => {
    const gate = () => {
      setGuestFlow(readGuestRun())
      setGateOpen(true)
      throw Object.assign(new Error(""), { code: GATED })
    }
    return {
      key: "guest",
      onGate: () => { setGuestFlow(readGuestRun()); setGateOpen(true) },
      api: async (body) => {
        const stored = readGuestRun() ?? { website: "" }
        if (!body) return { flow: stored }
        const step = body.action === "run" ? body.step : ""
        if (step !== "research" && step !== "competitors") return gate()
        const website = String((step === "research" && body.website) || stored.website || "")
        const response = await fetch("/api/marketing/guest", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ step, website }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw Object.assign(new Error(data?.error || "Something went wrong. Please try again."), { status: response.status })
        const flow = data.flow as FlowState
        saveGuestRun(flow)
        return { flow }
      },
    }
  }, [])

  return (
    <FlowSourceContext.Provider value={source}>
      <MarketingPage />
      <SignupDialog
        open={gateOpen}
        onOpenChange={setGateOpen}
        title="Create a free account to continue"
        description="We'll find who buys from you and write your emails, posts and ads."
        company={{ name: guestFlow?.research?.name, website: guestFlow?.website }}
        returnTo={PAGE_PATH}
        onCreated={({ slug }) => router.replace(`/dashboard/${encodeURIComponent(slug)}/marketing`)}
      />
    </FlowSourceContext.Provider>
  )
}
