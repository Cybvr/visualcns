"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUp, SlidersHorizontal } from "lucide-react"

import type { ChatLine } from "@/lib/automation-chat"
import { cn } from "@/lib/utils"

/** An automation's chat: its questions and replies, and the changes made in Settings. */
export function AutomationChat({ lines, loading, onSend }: { lines: ChatLine[]; loading: boolean; onSend?: (text: string) => void }) {
  const [text, setText] = useState("")
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }) }, [lines.length])

  function send(event: { preventDefault: () => void }) {
    event.preventDefault()
    const value = text.trim()
    if (!value || !onSend) return
    onSend(value)
    setText("")
  }

  return (
    <div className="-mx-4 flex min-h-[60svh] flex-col bg-muted/50 sm:mx-0 sm:rounded-xl">
      <div role="log" aria-label="Automation chat" aria-live="polite" className="flex flex-1 flex-col gap-4 px-4 py-5">
        {loading && <div className="h-12 w-2/3 animate-pulse rounded-[1.5rem] bg-card" role="status" aria-label="Loading chat" />}
        {lines.map((item) => item.role === "event" ? (
          <p key={item.id} className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
            {item.text}
          </p>
        ) : (
          <div key={item.id} className={cn("flex", item.role === "user" ? "justify-end" : "justify-start")}>
            <p className={cn(
              "max-w-[85%] whitespace-pre-wrap rounded-[1.5rem] px-5 py-3 text-base md:text-sm",
              item.role === "user" ? "bg-foreground text-background" : "border border-border bg-card text-foreground",
            )}>
              {item.text}
            </p>
          </div>
        ))}
        <div ref={end} />
      </div>
      {onSend && (
        <form onSubmit={send} className="sticky bottom-0 flex items-center gap-3 border-t border-border bg-card px-4 py-3 sm:rounded-b-xl">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Message</span>
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Message"
              className="h-12 w-full rounded-full border border-border bg-muted/40 px-5 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
            />
          </label>
          <button
            type="submit"
            aria-label="Send"
            disabled={!text.trim()}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-foreground text-background outline-none transition-opacity hover:bg-foreground/90 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
          >
            <ArrowUp className="size-5" aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  )
}
