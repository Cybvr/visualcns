"use client"

import Link from "next/link"
import { Plus, Settings, X } from "lucide-react"

import { useSidebar } from "@/components/ui/sidebar"
import { useOpenGaia } from "@/components/company/sidebar-chats"

export function MobileMenuBar({ settingsHref }: { settingsHref: string }) {
  const chat = useOpenGaia()
  const { setOpenMobile, isMobile } = useSidebar()
  if (!isMobile) return null
  const close = () => setOpenMobile(false)
  const circle = "flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <div className="flex shrink-0 items-center justify-center gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      <Link href={settingsHref} onClick={close} aria-label={settingsHref === "/admin/account" ? "My Account" : "Settings"} className={circle}>
        <Settings className="size-6" aria-hidden="true" />
      </Link>
      {chat && (
        <button
          type="button"
          disabled={chat.gaia.sending}
          onClick={() => { chat.gaia.reset(); chat.open() }}
          className="flex h-14 items-center gap-2 whitespace-nowrap rounded-full bg-[linear-gradient(120deg,#1e3fd0,#14209a)] px-3 text-white outline-none shadow-[0_8px_24px_rgba(30,63,208,0.35)] focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 min-[360px]:px-5"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-white text-[#1e3fd0]"><Plus className="size-4" strokeWidth={3} aria-hidden="true" /></span>
          New Chat
        </button>
      )}
      <button type="button" onClick={close} aria-label="Close menu" className={circle}>
        <X className="size-6" aria-hidden="true" />
      </button>
    </div>
  )
}
