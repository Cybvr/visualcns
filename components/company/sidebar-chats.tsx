"use client"

import { MessageCircle, SquarePen } from "lucide-react"

import { useGaiaHistory } from "@/components/agent/ngai"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"

const ROW = "h-8 gap-2 px-2 max-md:h-10 max-md:min-h-10 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"

/** Opens Gaia from the menu, on a new chat, a past one, or the list of them all. */
function useOpenGaia() {
  const gaia = useCompanyGaia()
  const history = useGaiaHistory()
  const { setOpenMobile } = useSidebar()
  if (!gaia) return null
  return {
    gaia,
    open(list = false) {
      history?.[1](list)
      gaia.setOpen(true)
      setOpenMobile(false)
      // Beside the page the chat may already be open, so the cursor moves there to show where to type.
      if (!list && window.matchMedia("(min-width: 768px)").matches) {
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

/** The last few Gaia chats, and the way to the rest. */
export function SidebarRecentChats() {
  const chat = useOpenGaia()
  const recent = (chat?.gaia.conversations ?? [])
    .filter((conversation) => conversation.messages.length > 0)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, 3)
  if (!chat || !recent.length) return null
  return (
    <>
      <SidebarMenuItem className="mt-3 px-2 max-md:px-3 group-data-[collapsible=icon]:hidden">
        <span className="surface-caption">Recent chats</span>
      </SidebarMenuItem>
      {recent.map((conversation) => (
        <SidebarMenuItem key={conversation.id} className="group-data-[collapsible=icon]:hidden">
          <SidebarMenuButton type="button" title={conversation.title} disabled={chat.gaia.sending} className={ROW} onClick={() => { chat.gaia.selectConversation(conversation.id); chat.open() }}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span className="sidebar-nav-label">{conversation.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
        <SidebarMenuButton type="button" className={`${ROW} text-muted-foreground`} onClick={() => chat.open(true)}>
          <span className="sidebar-nav-label">View all</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </>
  )
}
