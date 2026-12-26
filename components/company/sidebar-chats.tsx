"use client"

import { useEffect, useRef, useState } from "react"
import { MessageCircle, SquarePen } from "lucide-react"

import { useGaiaHistory } from "@/components/agent/ngai"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"

const ROW = "h-8 gap-2 px-2 max-md:h-10 max-md:min-h-10 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"

/** Opens Gaia from the menu, on a new chat or a past one. */
function useOpenGaia() {
  const gaia = useCompanyGaia()
  const history = useGaiaHistory()
  const { setOpenMobile } = useSidebar()
  if (!gaia) return null
  return {
    gaia,
    open() {
      history?.[1](false)
      gaia.setOpen(true)
      setOpenMobile(false)
      // Beside the page the chat may already be open, so the cursor moves there to show where to type.
      if (window.matchMedia("(min-width: 768px)").matches) {
        window.setTimeout(() => document.querySelector<HTMLElement>('aside[aria-label="Gaia"] textarea')?.focus(), 50)
      }
    },
  }
}

export function SidebarNewChat() {
  const chat = useOpenGaia()
  if (!chat) return null
  return (
    <SidebarMenuItem>
      <SidebarMenuButton type="button" tooltip="New conversation" disabled={chat.gaia.sending} className={ROW} onClick={() => { chat.gaia.reset(); chat.open() }}>
        <SquarePen className="h-4 w-4" aria-hidden="true" />
        <span className="sidebar-nav-label">New conversation</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/** How many more chats show each time the end of the list scrolls into view. */
const CHATS_PER_STEP = 20

/** Every Gaia chat, newest first, with more rows added as the menu scrolls. */
export function SidebarRecentChats() {
  const chat = useOpenGaia()
  const [shown, setShown] = useState(CHATS_PER_STEP)
  const endRef = useRef<HTMLLIElement>(null)
  const chats = (chat?.gaia.conversations ?? [])
    .filter((conversation) => conversation.messages.length > 0)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  const hasMore = chats.length > shown
  // Watched afresh after each step, so a tall screen keeps filling until the end is out of view.
  useEffect(() => {
    const end = endRef.current
    if (!hasMore || !end) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setShown((count) => count + CHATS_PER_STEP)
    })
    observer.observe(end)
    return () => observer.disconnect()
  }, [hasMore, shown])
  if (!chat || !chats.length) return null
  return (
    <>
      <SidebarMenuItem className="mt-3 px-2 max-md:px-3 group-data-[collapsible=icon]:hidden">
        <span className="surface-caption">Chats</span>
      </SidebarMenuItem>
      {chats.slice(0, shown).map((conversation) => (
        <SidebarMenuItem key={conversation.id} className="group-data-[collapsible=icon]:hidden">
          <SidebarMenuButton type="button" title={conversation.title} disabled={chat.gaia.sending} className={ROW} onClick={() => { chat.gaia.selectConversation(conversation.id); chat.open() }}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span className="sidebar-nav-label">{conversation.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      {hasMore && <li ref={endRef} aria-hidden="true" className="h-8 shrink-0 list-none group-data-[collapsible=icon]:hidden" />}
    </>
  )
}
