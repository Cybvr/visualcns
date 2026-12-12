"use client"

import Link from "next/link"
import { Maximize2 } from "lucide-react"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { Ngai, useHasCompanyNgai } from "@/components/agent/ngai"
import { useCompanyPage } from "@/components/company/company-page-context"

const iconButton = "flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"

/**
 * The company dashboard's Ngai chat, opened and closed from anywhere in it: the
 * sidebar, the phone bar and the Home composer. Null where the viewer may not
 * chat on this company.
 */
export function useCompanyNgai() {
  const shared = useHasCompanyNgai()
  const agent = useOptionalAgent()
  if (!shared || !agent) return null
  return agent
}

/**
 * Ngai docked beside the page, as its own rounded panel in the dark frame on
 * desktop and full screen on phones. It belongs to the shell, so the same chat
 * stays open from page to page, and it never touches the sidebar. Hidden on the
 * full Ngai page, which shows the same chat.
 */
export function CompanyNgaiPanel() {
  const ngai = useCompanyNgai()
  const { section, sections, sectionHref } = useCompanyPage()
  if (!ngai?.open || section === "ngai") return null
  const close = () => ngai.setOpen(false)
  const canExpand = sections.some((item) => item.key === "ngai")

  return (
    <aside
      aria-label="Ngai"
      className="light-surface fixed inset-0 z-50 flex flex-col bg-card pt-[env(safe-area-inset-top)] animate-in fade-in slide-in-from-right-2 duration-300 ease-out motion-reduce:animate-none md:static md:z-auto md:my-2 md:mr-2 md:w-[24rem] md:shrink-0 md:overflow-hidden md:rounded-xl md:pt-0 lg:w-[26rem] print:hidden"
    >
      <Ngai
        scope={{ kind: "company" }}
        layout="panel"
        className="min-h-0 flex-1"
        onClose={close}
        headerActions={canExpand && (
          <Link href={sectionHref("ngai")} onClick={close} aria-label="Open Ngai full screen" title="Full screen" className={iconButton}>
            <Maximize2 className="size-4" aria-hidden="true" />
          </Link>
        )}
      />
    </aside>
  )
}
