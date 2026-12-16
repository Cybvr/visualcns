"use client"

import { useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AUTOMATION_JOBS, type AutomationJob } from "@/lib/automations"
import { createProject, getProject, type Project } from "@/lib/projects"

/** What the dialog opens with, from a template or a typed request. */
export type AutomationDraft = { job?: AutomationJob; request?: string }

/** Says what an automation will do and turns it on. Nothing runs until it is confirmed here. */
export function AutomationSetup({ draft, company, onClose, onSaved }: {
  draft: AutomationDraft
  company: { id: string; name: string }
  onClose: () => void
  onSaved: (project: Project) => void | Promise<void>
}) {
  const [jobKey, setJobKey] = useState<string>(draft.job ?? "")
  const job = AUTOMATION_JOBS.find((item) => item.key === jobKey)
  const [title, setTitle] = useState("")
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!job || saving) return
    setSaving(true)
    try {
      const fields = {
        title: title.trim() || job.title,
        automation: { job: job.key, ...(user ? { notifyUid: user.uid } : {}) },
        // A job we can't run yet is saved switched off, never shown as on.
        status: job.live ? "in-progress" as const : "on-hold" as const,
      }
      const id = await createProject({
        ...fields,
        companyId: company.id,
        client: company.name,
        service: "",
        description: draft.request ?? "",
        progress: 0,
        dueDate: "",
      })
      const saved = await getProject(id)
      if (saved) await onSaved(saved)
      toast.success(job.live ? "Automation turned on" : "Automation saved")
    } catch (error) {
      console.error("Error saving automation:", error)
      toast.error("The automation could not be saved.")
      setSaving(false)
    }
  }

  return (
    <section className="max-w-xl space-y-5">
      <h2 className="text-xl font-semibold">New automation</h2>
        <form onSubmit={save} className="space-y-4">
          {draft.request && <p className="text-sm text-muted-foreground">You asked for: {draft.request}</p>}
          <div className="space-y-1.5">
            <Label htmlFor="automation-job">What should it do?</Label>
            <Select value={jobKey} onValueChange={setJobKey}>
              <SelectTrigger id="automation-job" className="w-full"><SelectValue placeholder="Choose a job" /></SelectTrigger>
              <SelectContent>
                {AUTOMATION_JOBS.map((item) => <SelectItem key={item.key} value={item.key}>{item.title}{item.live ? "" : " (coming soon)"}</SelectItem>)}
              </SelectContent>
            </Select>
            {job && (
              <p className="text-sm text-muted-foreground">
                {job.sentence}.{job.live ? ` Reminders go to the billing email on ${company.name}'s invoices.` : " This can't run yet, so it will be saved but not turned on."}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="automation-name">Name</Label>
            <Input id="automation-name" value={title} placeholder={job?.title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || !job}>
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {job && !job.live ? "Save" : "Turn on"}
            </Button>
          </div>
        </form>
    </section>
  )
}
