"use client"

import { useEffect, useRef, useState } from "react"
import { Ellipsis, MessageCircle } from "lucide-react"
import { toast } from "sonner"

import { UnreadMark } from "@/components/agent/unread-mark"
import { GaiaSidebarMark, NewChatMark } from "@/components/brand/product-marks"
import { useGaiaHistory } from "@/components/agent/ngai"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { ItemActionsMenu } from "@/components/dashboard/item-menu"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { SidebarMenuAction, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"

const ROW = "h-8 gap-2 px-2 max-md:h-10 max-md:min-h-10 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"

/** Opens Gaia from the menu, on a new chat or a past one. */
export function useOpenGaia() {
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

/** The Gaia chat, the first thing in the menu, with a dot when Gaia has written. */
export function SidebarGaiaChat() {
  const chat = useOpenGaia()
  const home = chat?.gaia.home
  if (!chat || !home) return null
  return (
    <SidebarMenuItem>
      <SidebarMenuButton type="button" tooltip="Gaia" disabled={chat.gaia.sending} className={ROW} onClick={() => { chat.gaia.openHome(); chat.open() }}>
        <GaiaSidebarMark className="h-4 w-4" />
        <span className="sidebar-nav-label">Gaia</span>
        <UnreadMark count={home.unread ? home.unreadCount || 1 : 0} className="ml-auto group-data-[collapsible=icon]:hidden" />
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/** Larger screens only: on phones the bar at the foot of the menu has New Chat. */
export function SidebarNewChat() {
  const chat = useOpenGaia()
  if (!chat) return null
  return (
    <SidebarMenuItem className="max-md:hidden">
      <SidebarMenuButton type="button" tooltip="New Chat" disabled={chat.gaia.sending} className={ROW} onClick={() => { chat.gaia.reset(); chat.open() }}>
        <NewChatMark className="h-4 w-4" />
        <span className="sidebar-nav-label">New Chat</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/** Pinning, from the shell's saved pins. Missing where the viewer can't pin. */
type ChatPins = { pins: string[]; onTogglePin?: (key: string) => void }

const chatPin = (id: string) => `chat:${id}`

type OpenGaia = NonNullable<ReturnType<typeof useOpenGaia>>

/** One chat in the menu, with Pin, Rename and Delete under its dots. */
function ChatRow({ chat, conversation, pins, onTogglePin }: ChatPins & { chat: OpenGaia; conversation: OpenGaia["gaia"]["conversations"][number] }) {
  const { id, title } = conversation
  const pinned = pins.includes(chatPin(id))
  return (
    <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
      <SidebarMenuButton type="button" title={title} disabled={chat.gaia.sending} className={`${ROW} pr-8 max-md:pr-11`} onClick={() => { chat.gaia.selectConversation(id); chat.open() }}>
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        <span className="sidebar-nav-label">{title}</span>
      </SidebarMenuButton>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuAction type="button" showOnHover disabled={chat.gaia.sending} aria-label={`Options for ${title}`} title="Options" className="text-muted-foreground focus-visible:opacity-100 max-md:top-2.5! max-md:right-3">
            <Ellipsis aria-hidden="true" />
          </SidebarMenuAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          {onTogglePin && <DropdownMenuItem onSelect={() => onTogglePin(chatPin(id))}>{pinned ? "Unpin" : "Pin"}</DropdownMenuItem>}
          <ItemActionsMenu actions={{
            noun: "chat",
            name: title,
            onRename: (name) => chat.gaia.renameConversation(id, name),
            onDelete: async () => {
              try {
                await chat.gaia.deleteConversations([id])
              } catch (error) {
                toast.error("The chat could not be deleted. Try again.")
                throw error
              }
              if (pinned) onTogglePin?.(chatPin(id))
            },
          }} />
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}

/** The Pinned heading. Pins of chats that are gone, or still loading, don't bring it up on their own. */
export function SidebarPinnedHeading({ pins, hasOthers }: { pins: string[]; hasOthers: boolean }) {
  const gaia = useCompanyGaia()
  if (!hasOthers && !gaia?.conversations.some((conversation) => conversation.messages.length > 0 && pins.includes(chatPin(conversation.id)))) return null
  return (
    <SidebarMenuItem className="mt-3 px-2 max-md:px-3 group-data-[collapsible=icon]:hidden">
      <span className="surface-caption">Pinned</span>
    </SidebarMenuItem>
  )
}

/** A pinned chat's row, from its saved pin. */
export function SidebarPinnedChat({ pin, ...pinning }: ChatPins & { pin: string }) {
  const chat = useOpenGaia()
  const conversation = chat?.gaia.conversations.find((entry) => chatPin(entry.id) === pin && entry.messages.length > 0)
  if (!chat || !conversation) return null
  return <ChatRow chat={chat} conversation={conversation} {...pinning} />
}

/** How many more chats show each time the end of the list scrolls into view. */
const CHATS_PER_STEP = 20

/** How many tasks have a message from Gaia you haven't opened. Shows nothing at none. */
export function SidebarUnreadTasks() {
  const gaia = useCompanyGaia()
  const unread = (gaia?.conversations ?? []).filter((conversation) => conversation.task && conversation.unread).length
  return <UnreadMark count={unread} className="ml-auto group-data-[collapsible=icon]:hidden" />
}

/** Every Gaia chat that isn't pinned or a task, newest first, with more rows added as the menu scrolls. */
export function SidebarRecentChats({ pins, onTogglePin }: ChatPins) {
  const chat = useOpenGaia()
  const [shown, setShown] = useState(CHATS_PER_STEP)
  const endRef = useRef<HTMLLIElement>(null)
  const chats = (chat?.gaia.conversations ?? [])
    .filter((conversation) => conversation.messages.length > 0 && !conversation.task && !pins.includes(chatPin(conversation.id)))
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
        <ChatRow key={conversation.id} chat={chat} conversation={conversation} pins={pins} onTogglePin={onTogglePin} />
      ))}
      {hasMore && <li ref={endRef} aria-hidden="true" className="h-8 shrink-0 list-none group-data-[collapsible=icon]:hidden" />}
    </>
  )
}
