"use client"

import { useState, type FormEvent } from "react"
import { toast } from "sonner"

import { copy } from "@/components/company/sections/marketing-flow"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { markdownToHtml } from "@/lib/markdown"
import type { Article } from "@/lib/marketing-flow"

/** One article: read it, or edit its title and words. With no article it writes a new one. Give it a key per article. */
export function ArticleDialog({ article, onClose, change }: { article?: Article; onClose: () => void; change: (body: Record<string, unknown>) => Promise<void> }) {
  const [editing, setEditing] = useState(!article)
  const [title, setTitle] = useState(article?.title ?? "")
  const [text, setText] = useState(article?.body ?? "")
  const [busy, setBusy] = useState(false)
  const dirty = editing && (title !== (article?.title ?? "") || text !== (article?.body ?? ""))

  async function save(fields: Record<string, unknown>, done: () => void) {
    if (busy) return
    setBusy(true)
    try {
      await change({ action: "save", ...(article ? { id: article.id } : {}), ...fields })
      done()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save that.")
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (title.trim()) void save({ title, body: text }, () => article ? setEditing(false) : onClose())
  }

  function cancel() {
    if (!article) { onClose(); return }
    setTitle(article.title)
    setText(article.body)
    setEditing(false)
  }

  return (
    // A stray tap outside must not throw away unsaved words; Cancel and the X still close it.
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl" onInteractOutside={(event) => { if (dirty) event.preventDefault() }}>
        <DialogHeader>
          <DialogTitle className="pr-6 text-left">{editing ? (article ? "Edit article" : "New article") : article?.title}</DialogTitle>
          <DialogDescription className={editing ? "sr-only" : "text-left"}>{editing ? "Title and text" : article?.status}</DialogDescription>
        </DialogHeader>
        {editing ? (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-3">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title" aria-label="Title" maxLength={200} />
            <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Write the article" aria-label="Article" className="h-[50dvh] resize-none overflow-y-auto" />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={cancel}>Cancel</Button>
              <Button type="submit" disabled={!title.trim() || busy}>{busy ? "Saving..." : "Save"}</Button>
            </DialogFooter>
          </form>
        ) : article && (
          <>
            {/* markdownToHtml escapes the text first, so only its own tags get through. */}
            <div
              className="min-h-0 flex-1 space-y-3 overflow-y-auto text-sm leading-relaxed [&_a]:underline [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:pt-2 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: markdownToHtml(article.body || "Nothing written yet.") }}
            />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => copy(`${article.title}\n\n${article.body}`)}>Copy</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void save({ status: article.status === "Published" ? "Draft" : "Published" }, () => undefined)}>
                {article.status === "Published" ? "Mark as draft" : "Mark as published"}
              </Button>
              <Button type="button" onClick={() => setEditing(true)}>Edit</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
