"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { Gaia, useHasCompanyGaia } from "@/components/agent/ngai"
import { useCompanyPage } from "@/components/company/company-page-context"
import { companySettingsPath } from "@/components/company/settings-sidebar"
import { NavUser } from "@/components/nav-user"
import { GaiaPanelFrame } from "@/components/agent/gaia-panel-frame"

/**
 * The dashboard's shared Gaia chat. Null where the viewer may not chat on this company.
 */
export function useCompanyGaia() {
  const shared = useHasCompanyGaia()
  const agent = useOptionalAgent()
  if (!shared || !agent) return null
  return agent
}

/**
 * Gaia docks to the left of the dashboard workspace on desktop and opens full
 * screen on phones. The shell keeps the same chat open from page to page.
 */
export function CompanyGaiaPanel({ desktopOpen, onToggle }: { desktopOpen: boolean; onToggle: () => void }) {
  const gaia = useCompanyGaia()
  const { company } = useCompanyPage()
  const router = useRouter()
  // A page that hands Gaia work opens the panel, also when it was hidden.
  const opened = Boolean(gaia?.open)
  const show = useRef(() => {})
  show.current = () => { if (!desktopOpen) onToggle() }
  useEffect(() => { if (opened) show.current() }, [opened])
  if (!gaia) return null
  const close = () => gaia.setOpen(false)

  return (
    <GaiaPanelFrame mobileOpen={gaia.open} desktopOpen={desktopOpen} onToggle={() => { gaia.setOpen(false); onToggle() }}>
      <Gaia
        scope={{ kind: "company" }}
        layout="panel"
        className="min-h-0 flex-1"
        onClose={close}
        closeControl={<NavUser variant="header" accountLabel="Settings" accountHref={companySettingsPath(company)} backToDashboard onHelp={() => router.push("/help")} onCloseGaia={close} />}
      />
    </GaiaPanelFrame>
  )
}
