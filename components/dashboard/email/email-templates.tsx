"use client"

import { ArrowLeft, Eye, FileText, Linkedin, MoreVertical, Save, Send, Trash2, Twitter } from "lucide-react"

import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { BusinessProfile } from "@/lib/business-profile"
import { EmailFolderEmpty, EmailFolderList } from "./email-folder-list"
import { EmailListRow } from "./email-list-row"
import type { EmailTemplate } from "./types"

export type EmailTemplatesProps = {
  templates: EmailTemplate[]
  visibleTemplates: EmailTemplate[]
  selectedTemplateIds: string[]
  onToggleAllTemplates: (checked: boolean) => void
  onToggleTemplate: (id: string, checked: boolean) => void
  onDeleteSelectedTemplates: () => void
  editingTemplateId: string | null
  templateName: string
  setTemplateName: (value: string) => void
  templateSubject: string
  setTemplateSubject: (value: string) => void
  templateBody: string
  setTemplateBody: (value: string) => void
  templateNotice: { tone: "success" | "error"; text: string } | null
  saveTemplate: (event: React.FormEvent<HTMLFormElement>) => void
  useEditingTemplate: () => void
  previewEditingTemplate: () => void
  editTemplate: (template: EmailTemplate) => void
  setMobileTemplateView: (view: "list" | "editor") => void
  mobileTemplateView: "list" | "editor"
  businessProfile: BusinessProfile | null
  isAdmin: boolean
  resetTemplateEditor: () => void
  deleteTemplate: (id: string) => void
  contactInitials: (name: string, email: string) => string
  contactAvatarTone: (value: string) => string
  formatListDate: (value: string) => string
}

export function EmailTemplates({
  templates,
  visibleTemplates,
  selectedTemplateIds,
  onToggleAllTemplates,
  onToggleTemplate,
  onDeleteSelectedTemplates,
  editingTemplateId,
  templateName,
  setTemplateName,
  templateSubject,
  setTemplateSubject,
  templateBody,
  setTemplateBody,
  templateNotice,
  saveTemplate,
  useEditingTemplate,
  previewEditingTemplate,
  editTemplate,
  setMobileTemplateView,
  mobileTemplateView,
  businessProfile,
  isAdmin,
  resetTemplateEditor,
  deleteTemplate,
  contactInitials,
  contactAvatarTone,
  formatListDate,
}: EmailTemplatesProps) {
  return (
    <section className="flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-4 lg:gap-6 lg:overflow-hidden" role="tabpanel">
      {mobileTemplateView === "editor" && (
        /* Same full-page surface as the draft composer: back arrow, actions top right, borderless fields, editor fills the rest. */
        <form onSubmit={saveTemplate} className="fixed inset-0 z-40 flex h-full w-full flex-col overflow-hidden bg-background">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 py-2.5 text-foreground">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" onClick={() => setMobileTemplateView("list")} aria-label="Back to templates" className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded outline-none transition-colors hover:bg-muted"><ArrowLeft className="size-5" aria-hidden="true" /></button>
              <p className="truncate text-sm font-semibold">{editingTemplateId ? "Edit template" : "New template"}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="submit" size="icon" variant="ghost" aria-label="Save template" title="Save template"><Save className="size-4" aria-hidden="true" /></Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="More template actions" title="More template actions"><MoreVertical className="size-5" aria-hidden="true" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem disabled={!templateBody.trim()} onSelect={previewEditingTemplate}><Eye aria-hidden="true" />Preview</DropdownMenuItem>
                  <DropdownMenuItem disabled={!editingTemplateId} onSelect={useEditingTemplate}><Send aria-hidden="true" />Use template</DropdownMenuItem>
                  {editingTemplateId && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => deleteTemplate(editingTemplateId)}><Trash2 aria-hidden="true" />Delete template</DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-1.5"><span className="shrink-0 text-xs font-medium text-muted-foreground">Name</span><Input id="template-name" aria-label="Template name" autoComplete="off" value={templateName} onChange={(event) => setTemplateName(event.target.value)} maxLength={80} placeholder="Template name" className="h-8 border-0 px-0 shadow-none focus-visible:ring-0" required /></div>
          <div className="shrink-0 border-b border-border px-4 py-1.5"><Input id="template-subject" aria-label="Subject" autoComplete="off" value={templateSubject} onChange={(event) => setTemplateSubject(event.target.value)} maxLength={200} placeholder="Subject" className="h-8 border-0 px-0 shadow-none focus-visible:ring-0" required /></div>
          <div className="min-h-0 flex-1 overflow-hidden px-2 py-2">
            <RichTextEditor value={templateBody} onChange={setTemplateBody} placeholder="Write the reusable message" scrollable compact flat allowHtml className="h-full min-h-0" contentHeader={(
              <div className="bg-white px-4 py-5 sm:px-6"><img src="/visualcns-email-logo.png" alt={businessProfile?.name || "VisualCNS"} className="h-auto w-56 max-w-full object-contain object-left" /></div>
            )} contentFooter={(
              <div className="flex items-start justify-between gap-4 border-t border-border bg-neutral-50 px-4 py-4 text-xs leading-5 text-neutral-500 sm:px-6">
                <div className="min-w-0 text-left"><p className="font-semibold text-neutral-700">{businessProfile?.name || "VisualCNS"}</p><p>{businessProfile?.address || "Lagos, Nigeria"}</p><a href={businessProfile?.website?.startsWith("http") ? businessProfile.website : `https://${businessProfile?.website || "visualcns.com"}`} target="_blank" rel="noreferrer" className="underline underline-offset-2">{businessProfile?.website || "visualcns.com"}</a></div>
                <div className="flex shrink-0 items-center gap-3 pt-0.5"><a href="https://x.com/visualcns" target="_blank" rel="noreferrer" aria-label="VisualCNS on X" className="text-neutral-700 hover:text-neutral-950"><Twitter className="size-3.5" aria-hidden="true" /></a><a href="https://www.linkedin.com/company/visualng" target="_blank" rel="noreferrer" aria-label="VisualCNS on LinkedIn" className="text-neutral-700 hover:text-neutral-950"><Linkedin className="size-3.5" aria-hidden="true" /></a></div>
              </div>
            )} />
          </div>
          {templateNotice && <div aria-live="polite" className={cn("shrink-0 border-t border-border px-4 py-2 text-sm", templateNotice.tone === "success" ? "text-emerald-700 dark:text-emerald-300" : "text-destructive")}>{templateNotice.text}</div>}
        </form>
      )}
      <div className={cn("min-h-0 w-full min-w-0 max-w-full max-lg:shrink-0 lg:flex-1 lg:overflow-y-auto", mobileTemplateView === "list" ? "block" : "hidden")}>
        <EmailFolderList
          label={`${templates.length} ${templates.length === 1 ? "template" : "templates"}`}
          selectedCount={selectedTemplateIds.length}
          allChecked={visibleTemplates.length > 0 && visibleTemplates.every((template) => selectedTemplateIds.includes(template.id))}
          onToggleAll={onToggleAllTemplates}
          selectAllLabel="Select all visible templates"
          actions={<Button type="button" variant="ghost" size="icon" className="size-8" onClick={onDeleteSelectedTemplates} disabled={selectedTemplateIds.length === 0} aria-label="Delete selected templates" title="Delete selected templates"><Trash2 className="size-4" aria-hidden="true" /></Button>}
          empty={templates.length === 0
            ? <EmailFolderEmpty icon={<FileText className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />} title="No templates yet" />
            : visibleTemplates.length === 0 ? <EmailFolderEmpty title="No templates match your search." /> : undefined}
        >
          {visibleTemplates.map((template) => (
            <EmailListRow
              key={template.id}
              title={template.name}
              subject={template.subject}
              date={template.updatedAt}
              formattedDate={formatListDate(template.updatedAt)}
              avatarInitials={contactInitials(template.name, template.subject)}
              avatarTone={contactAvatarTone(template.name)}
              selected={editingTemplateId === template.id}
              onOpen={() => {
                editTemplate(template)
                setMobileTemplateView("editor")
              }}
              onDelete={() => deleteTemplate(template.id)}
              selectable
              selectionMode={selectedTemplateIds.length > 0}
              checked={selectedTemplateIds.includes(template.id)}
              onCheckedChange={(checked) => onToggleTemplate(template.id, checked)}
              deleteLabel={`Delete ${template.name}`}
              ariaLabel={`Edit template ${template.name}`}
            />
          ))}
        </EmailFolderList>
      </div>
    </section>
  )
}
