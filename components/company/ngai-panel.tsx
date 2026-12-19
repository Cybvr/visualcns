"use client"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { Gaia, useHasCompanyGaia } from "@/components/agent/ngai"

/**
 * The company dashboard's Gaia chat, opened and closed from anywhere in it: the
 * sidebar, the phone bar and the Home composer. Null where the viewer may not
 * chat on this company.
 */
export function useCompanyGaia() {
  const shared = useHasCompanyGaia()
  const agent = useOptionalAgent()
  if (!shared || !agent) return null
  return agent
}

/**
 * Gaia docked beside the page, as its own rounded panel in the dark frame on
 * desktop and full screen on phones. It belongs to the shell, so the same chat
 * stays open from page to page, and it never touches the sidebar. Hidden on the
 * full Gaia page, which shows the same chat.
 */
export function CompanyGaiaPanel() {
  const gaia = useCompanyGaia()
  if (!gaia?.open) return null
  const close = () => gaia.setOpen(false)

  return (
    <aside
      aria-label="Gaia"
      className="light-surface fixed inset-0 z-50 flex flex-col bg-card pt-[env(safe-area-inset-top)] animate-in fade-in slide-in-from-right-2 duration-300 ease-out motion-reduce:animate-none md:static md:z-auto md:my-2 md:mr-2 md:w-[24rem] md:shrink-0 md:overflow-hidden md:rounded-xl md:pt-0 lg:w-[26rem] print:hidden"
    >
      <Gaia
        scope={{ kind: "company" }}
        layout="panel"
        className="min-h-0 flex-1"
        onClose={close}
      />
    </aside>
  )
}
