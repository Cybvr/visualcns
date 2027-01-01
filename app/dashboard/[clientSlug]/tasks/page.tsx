"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import { useSearchParams } from "next/navigation"
import { ArrowUp, Ellipsis } from "lucide-react"
import { toast } from "sonner"

import { shortAgo } from "@/components/agent/ngai"
import { useCompanyPage } from "@/components/company/company-page-context"
import { SectionTabs } from "@/components/company/section-tabs"
import { useOpenGaia } from "@/components/company/sidebar-chats"
import { ItemActionsMenu } from "@/components/dashboard/item-menu"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TASK_TEMPLATES } from "@/lib/task-templates"
import { cn } from "@/lib/utils"

const TABS = [{ value: "tasks", label: "Tasks" }, { value: "templates", label: "Templates" }] as const

/** Gaia's words as one plain line. */
const plainLine = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim()

/**
 * Tasks are Gaia chats with a Task label. This page lists them, starts new ones and
 * opens them in Gaia. Changing or stopping one is said in its chat.
 */
export default function TasksPage() {
  const { updateParams, goToSection } = useCompanyPage()
  const chat = useOpenGaia()
  const gaia = chat?.gaia
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") === "templates" ? "templates" : "tasks"
  const [text, setText] = useState("")
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Posts live on the Social page now: an old shared post link (?view=content&post=) goes there.
  const oldPostLink = searchParams.get("view") === "content" ? searchParams.get("post") : null
  const redirectedPost = useRef<string | null>(null)
  useEffect(() => {
    if (!oldPostLink || redirectedPost.current === oldPostLink) return
    redirectedPost.current = oldPostLink
    goToSection("social", { post: oldPostLink })
  }, [oldPostLink, goToSection])

  const tasks = (gaia?.conversations ?? [])
    .filter((conversation) => conversation.task && conversation.messages.length > 0)
    .sort((a, b) => Number(Boolean(b.unread)) - Number(Boolean(a.unread)) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))

  // ?chat= opens a task, as search does. Links from before (?automation=) carry the same ids.
  const linked = searchParams.get("chat") ?? searchParams.get("automation")
  const latest = useRef({ chat, updateParams })
  latest.current = { chat, updateParams }
  const canOpenLinked = Boolean(linked && !gaia?.sending && tasks.some((task) => task.id === linked))
  useEffect(() => {
    if (!linked || !canOpenLinked) return
    latest.current.chat?.gaia.selectConversation(linked)
    latest.current.chat?.open()
    latest.current.updateParams({ chat: null, automation: null }, true)
  }, [linked, canOpenLinked])

  if (!chat || !gaia) return <p className="mt-5 text-muted-foreground">Tasks are private to each person. Open this company&apos;s own dashboard to see yours.</p>

  function start(prompt: string) {
    if (!prompt.trim() || gaia?.sending) return
    gaia?.startChat(prompt.trim(), { task: true })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim() || gaia?.sending) return
    start(text)
    setText("")
  }

  return (
    <div className="mt-5 space-y-6">
      <h2 className="sr-only">Tasks</h2>
      <SectionTabs tabs={TABS} value={tab} onChange={(value) => updateParams({ tab: value === "templates" ? value : null }, true)} />

      {tab === "tasks" && <form onSubmit={submit} className="flex items-center gap-2 rounded-xl border border-border bg-card py-1.5 pl-4 pr-1.5 focus-within:ring-2 focus-within:ring-ring">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Add a task and Gaia starts on it"
          aria-label="Add a task"
          maxLength={8000}
          className="h-8 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="icon" disabled={!text.trim() || gaia.sending} aria-label="Start" title="Start" className="size-8 shrink-0"><ArrowUp className="size-4" aria-hidden="true" /></Button>
      </form>}

      {tab === "tasks" && (gaia.conversationsLoading ? <p className="text-muted-foreground">Loading tasks…</p> : tasks.length === 0 ? <p className="text-muted-foreground">No tasks yet. Add one above, or pick one from Templates.</p> : (
        <ul aria-label="Your tasks" className="divide-y divide-border">
          {tasks.map((task) => {
            const working = gaia.sending && gaia.activeConversationId === task.id
            const said = task.messages.filter((message) => message.role === "assistant" && !message.note && !message.hidden).at(-1)
            return (
              <li key={task.id} className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={gaia.sending && !working}
                  onClick={() => { if (!working) gaia.selectConversation(task.id); chat.open() }}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2.5 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn("size-2 shrink-0 rounded-full", task.unread && "bg-primary")}>{task.unread && <span className="sr-only">New message: </span>}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-foreground">{task.title}</span>
                    <span className="block truncate surface-caption">{working ? "Working on it…" : plainLine(said?.content.slice(0, 400) ?? "")}</span>
                  </span>
                  {task.updatedAt ? <span className="shrink-0 surface-caption">{shortAgo(task.updatedAt, now)}</span> : null}
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" disabled={gaia.sending} aria-label={`Options for ${task.title}`} title="Options" className="size-8 shrink-0 text-muted-foreground"><Ellipsis className="size-4" aria-hidden="true" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-40">
                    <ItemActionsMenu actions={{
                      noun: "task",
                      name: task.title,
                      onRename: (name) => gaia.renameConversation(task.id, name),
                      onDelete: async () => {
                        try {
                          await gaia.deleteConversations([task.id])
                        } catch (error) {
                          toast.error("The task could not be deleted. Try again.")
                          throw error
                        }
                      },
                    }} />
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            )
          })}
        </ul>
      ))}

      {tab === "templates" && <section aria-label="Templates">
        <ul className="divide-y divide-border">
          {TASK_TEMPLATES.map((template) => (
            <li key={template.key}>
              <button
                type="button"
                disabled={gaia.sending}
                aria-label={`Start ${template.title}`}
                onClick={() => start(template.prompt)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <Image src={template.icon} alt="" width={32} height={32} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-foreground">{template.title}</span>
                  <span className="block truncate surface-caption" title={template.prompt}>{template.prompt}</span>
                </span>
                <Button asChild variant="outline" size="sm"><span>Start</span></Button>
              </button>
            </li>
          ))}
        </ul>
      </section>}
    </div>
  )
}
