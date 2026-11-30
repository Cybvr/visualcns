"use client"

import { useEffect, useState } from "react"
import { ArrowLeft, FileText, MoreVertical, Save, Send, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { EmailFolderEmpty, EmailFolderList } from "./email-folder-list"
import { EmailListRow } from "./email-list-row"
import { TemplateBlockBuilder } from "./template-block-builder"
import { openEmailLinksInNewTab } from "./email-content-frame"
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
  /** The template as the finished email, header and footer included. */
  templatePreviewHtml: () => string
  openTemplate: (template: EmailTemplate) => void
  closeTemplate: () => void
  mobileTemplateView: "list" | "editor"
  isAdmin: boolean
  resetTemplateEditor: () => void
  deleteTemplate: (id: string) => void
  contactInitials: (name: string, email: string) => string
  contactAvatarTone: (value: string) => string
  formatListDate: (value: string) => string
}

const TEMPLATE_VIEWS = [
  { key: "visual", label: "Visual" },
  { key: "html", label: "HTML" },
  { key: "preview", label: "Preview" },
] as const

type TemplateView = (typeof TEMPLATE_VIEWS)[number]["key"]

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
  templatePreviewHtml,
  openTemplate,
  closeTemplate,
  mobileTemplateView,
  isAdmin,
  resetTemplateEditor,
  deleteTemplate,
  contactInitials,
  contactAvatarTone,
  formatListDate,
}: EmailTemplatesProps) {
  const [view, setView] = useState<TemplateView>("visual")
  // Each template opens on the editor, not on whichever tab the last one was left on.
  useEffect(() => { setView("visual") }, [editingTemplateId, mobileTemplateView])
  return (
    <section className="flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-4 lg:gap-6 lg:overflow-hidden" role="tabpanel">
      {mobileTemplateView === "editor" && (
        /* Same full-page surface as the draft composer: back arrow, actions top right, borderless fields, editor fills the rest. */
        <form onSubmit={saveTemplate} className="fixed inset-0 z-40 flex h-full w-full flex-col overflow-hidden bg-background">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 py-2.5 text-foreground">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" onClick={closeTemplate} aria-label="Back to templates" className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded outline-none transition-colors hover:bg-muted"><ArrowLeft className="size-5" aria-hidden="true" /></button>
              <p className="truncate text-sm font-semibold">{editingTemplateId ? "Edit template" : "New template"}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="submit" size="icon" variant="ghost" aria-label="Save template" title="Save template"><Save className="size-4" aria-hidden="true" /></Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="More template actions" title="More template actions"><MoreVertical className="size-5" aria-hidden="true" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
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
          <div className="shrink-0 border-b border-border px-3 py-2">
            <div role="tablist" aria-label="Template view" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              {TEMPLATE_VIEWS.map((item) => (
                <button key={item.key} type="button" role="tab" aria-selected={view === item.key} onClick={() => setView(item.key)} className={cn("h-9 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", view === item.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{item.label}</button>
              ))}
            </div>
          </div>
          {view === "visual" && (
            <div className="min-h-0 flex-1 overflow-y-auto bg-muted/40 px-3 py-4 sm:px-6">
              <TemplateBlockBuilder value={templateBody} onChange={setTemplateBody} />
            </div>
          )}
          {view === "html" && (
            <textarea aria-label="Template HTML" value={templateBody} onChange={(event) => setTemplateBody(event.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="min-h-0 flex-1 resize-none bg-neutral-950 px-4 py-4 font-mono text-[13px] leading-6 text-neutral-100 outline-none" />
          )}
          {view === "preview" && (
            <iframe title="Template preview" srcDoc={templatePreviewHtml()} sandbox="allow-same-origin" onLoad={(event) => openEmailLinksInNewTab(event.currentTarget)} className="min-h-0 w-full flex-1 border-0 bg-[#f3f4f7]" />
          )}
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
                openTemplate(template)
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
