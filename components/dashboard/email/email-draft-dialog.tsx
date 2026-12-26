"use client"

import { useState, type FormEvent } from "react"
import { Info, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type EmailDraftProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  person?: { name?: string; email?: string } | null
  initial?: { to: string; subject: string; body: string }
  submitLabel: string
  onSubmit: (values: Record<string, string>) => Promise<void>
}

export function EmailDraftDialog(props: EmailDraftProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="flex-row items-center justify-between space-y-0 border-b border-border px-5 py-4 pr-12">
          <DialogTitle>{props.title}</DialogTitle>
          <DialogDescription className="sr-only">Edit the draft and preview the email before saving.</DialogDescription>
        </DialogHeader>
        {props.open && <EmailDraftForm {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function EmailDraftForm({ initial, person, onSubmit, onOpenChange, submitLabel }: EmailDraftProps) {
  const [to, setTo] = useState(initial?.to ?? "")
  const [subject, setSubject] = useState(initial?.subject ?? "")
  const [body, setBody] = useState(initial?.body ?? "")
  const [saving, setSaving] = useState(false)
  const recipient = [person?.name, person?.email || to].filter(Boolean).join(" · ")

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving || !subject.trim()) return
    setSaving(true)
    try {
      await onSubmit(person ? { subject, body } : { to, subject, body })
      onOpenChange(false)
    } catch {
      toast.error("Couldn't save the email.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
        <div className="min-w-0 shrink-0 space-y-5 p-5 sm:p-6 lg:min-h-0 lg:flex-1 lg:shrink lg:overflow-y-auto">
          <label className="block space-y-1.5">
            <span className="text-xs text-muted-foreground">To</span>
            <Input type={person ? "text" : "email"} readOnly={!!person} value={person ? recipient : to} onChange={(event) => setTo(event.target.value)} placeholder="Recipient" maxLength={300} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs text-muted-foreground">Subject</span>
            <Input required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" maxLength={300} />
          </label>
          <Textarea aria-label="Email body" placeholder="Write your email" value={body} onChange={(event) => setBody(event.target.value)} className="min-h-48 resize-none border-0 p-0 text-[15px] leading-7 shadow-none focus-visible:ring-0" />
        </div>
        <aside aria-label="Email preview" className="w-full shrink-0 border-t border-border bg-muted/40 p-5 sm:p-6 lg:min-h-0 lg:w-[38%] lg:overflow-y-auto lg:border-l lg:border-t-0">
          <p className="flex items-center gap-2 text-sm font-medium">
            Email preview <Info className="size-4 text-muted-foreground" aria-hidden="true" />
          </p>
          <div className="mt-4 rounded-xl border border-border bg-background text-sm shadow-sm [overflow-wrap:anywhere]">
            <div className="border-b p-4">
              <p className="font-semibold">{subject.trim() || "No subject"}</p>
              <p className="mt-1 text-xs text-muted-foreground">To: {recipient || "Recipient"}</p>
            </div>
            <p className="whitespace-pre-wrap p-4 leading-6">{body || <span className="text-muted-foreground">Your message will appear here.</span>}</p>
          </div>
        </aside>
      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-border bg-background px-5 py-4">
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button type="submit" disabled={!subject.trim() || saving}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
