"use client"

import { useState } from "react"
import { toast } from "sonner"
import { useAgent, type ArchivedChat } from "./agent-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function ChatArchive() {
  const { historyWorkspace, loadArchive, assignChat } = useAgent()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState<ArchivedChat[]>([])
  const [selected, setSelected] = useState<ArchivedChat | null>(null)
  if (!historyWorkspace) return null

  async function show() {
    setBusy(true)
    try {
      setRows(await loadArchive())
      setSelected(null)
      setOpen(true)
    } catch { toast.error("Couldn't load your private archive.") }
    finally { setBusy(false) }
  }

  async function move(chat: ArchivedChat) {
    setBusy(true)
    try {
      await assignChat(chat)
      setOpen(false)
      setRows([])
      setSelected(null)
      toast.success(`Moved to your private chats in ${historyWorkspace}.`)
    } catch { toast.error("Couldn't move this chat. Reopen the archive to review its latest version.") }
    finally { setBusy(false) }
  }

  return (
    <div className="flex items-center justify-between gap-2 px-1 py-2 text-sm text-muted-foreground">
      <span className="truncate">{historyWorkspace}</span>
      <button type="button" className="shrink-0 underline underline-offset-4" disabled={busy} onClick={show}>
        {busy && !open ? "Loading…" : "Private archive"}
      </button>
      <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value) }}>
        <DialogContent className="z-[120] max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.title || "Private archive"}</DialogTitle>
            <DialogDescription>
              {selected ? `Move this conversation and its attachments only if they belong in ${historyWorkspace}. It will stay private to you.` : "These older conversations have no workspace. Review a chat before moving it."}
            </DialogDescription>
          </DialogHeader>
          {selected ? <>
            <div className="max-h-[42dvh] space-y-4 overflow-y-auto text-sm">
              {selected.messages.map((message, index) => (
                <div key={index} className="whitespace-pre-wrap break-words">
                  <strong className="block">{message.role === "user" ? "You" : "Gaia"}</strong>
                  {message.content}
                  {message.files?.map(file => <div key={file.url}>{file.name}</div>)}
                  {!!message.images?.length && <div>Images attached ({message.images.length})</div>}
                </div>
              ))}
            </div>
            <Button disabled={busy} className="h-auto whitespace-normal" onClick={() => move(selected)}>Move to {historyWorkspace}</Button>
            <Button disabled={busy} variant="outline" onClick={() => setSelected(null)}>Back to archive</Button>
          </> : rows.length ? rows.map(chat => (
            <button type="button" key={String(chat.root) + chat.id} className="rounded-md p-2 text-left hover:bg-muted" onClick={() => setSelected(chat)}>
              {chat.title}
              {!!chat.updatedAt && <span className="block text-xs text-muted-foreground">{new Date(chat.updatedAt).toLocaleString()}</span>}
            </button>
          )) : <p>No unassigned conversations.</p>}
        </DialogContent>
      </Dialog>
    </div>
  )
}
