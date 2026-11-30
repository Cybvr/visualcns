"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, FileText, Monitor, MoreVertical, Send, Smartphone, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { EmailFolderEmpty, EmailFolderList } from "./email-folder-list"
import { EmailListRow } from "./email-list-row"
import { TemplateBlockBuilder } from "./template-block-builder"
import { openEmailLinksInNewTab } from "./email-content-frame"
import { formatEmailHtml, HtmlCodeEditor } from "./html-code-editor"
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
  /** Sends the current template to one address; resolves to an error message, or null when sent. */
  sendTemplateTest: (to: string) => Promise<string | null>
  /** Offered as a one-tap recipient in the test dialog. */
  testEmailSuggestion: string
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

const PREVIEW_DEVICES = [
  { key: "mobile", label: "Mobile", width: 375, icon: Smartphone },
  { key: "desktop", label: "Desktop", width: 600, icon: Monitor },
] as const

type PreviewDevice = (typeof PREVIEW_DEVICES)[number]["key"]

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
  sendTemplateTest,
  testEmailSuggestion,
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
  const [device, setDevice] = useState<PreviewDevice>("mobile")
  const [testOpen, setTestOpen] = useState(false)
  const [testTo, setTestTo] = useState("")
  const [testSending, setTestSending] = useState(false)
  const [testNotice, setTestNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null)
  const previewWidth = PREVIEW_DEVICES.find((item) => item.key === device)?.width ?? 375
  // The preview frame is drawn at the real email width and shrunk to fit the screen,
  // so Desktop on a phone shows the whole 600px email the way a computer shows it.
  const previewBox = useRef<HTMLDivElement>(null)
  const [previewBoxSize, setPreviewBoxSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const box = previewBox.current
    if (!box) return
    const observer = new ResizeObserver(([entry]) => setPreviewBoxSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(box)
    return () => observer.disconnect()
  }, [view])
  const previewScale = previewBoxSize.width ? Math.min(1, previewBoxSize.width / previewWidth) : 1
  function openTest() {
    setTestNotice(null)
    setTestTo((current) => current || testEmailSuggestion)
    setTestOpen(true)
  }
  async function sendTest() {
    const to = testTo.trim()
    if (!EMAIL_PATTERN.test(to)) {
      setTestNotice({ tone: "error", text: "Enter a valid email address." })
      return
    }
    setTestSending(true)
    setTestNotice(null)
    const error = await sendTemplateTest(to)
    setTestSending(false)
    setTestNotice(error ? { tone: "error", text: error } : { tone: "success", text: `Test sent to ${to}.` })
  }
  // Each template opens on the editor, not on whichever tab the last one was left on.
  useEffect(() => { setView("visual") }, [editingTemplateId, mobileTemplateView])
  function openView(next: TemplateView) {
    // The editor saves HTML on one line; laid out a block per line it reads like code.
    if (next === "html" && !templateBody.includes("\n")) setTemplateBody(formatEmailHtml(templateBody))
    setView(next)
  }
  return (
    <section className="flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-4 lg:gap-6 lg:overflow-hidden" role="tabpanel">
      {mobileTemplateView === "editor" && (
        /* Same full-page surface as the draft composer: back arrow, actions top right, borderless fields, editor fills the rest. */
        <form onSubmit={saveTemplate} className="fixed inset-0 z-40 flex h-full w-full flex-col overflow-hidden bg-background">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 py-2.5 text-foreground">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" onClick={closeTemplate} aria-label="Back to templates" className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded outline-none transition-colors hover:bg-muted"><ArrowLeft className="size-5" aria-hidden="true" /></button>
              <p className="truncate text-base font-semibold">{templateName.trim() || (editingTemplateId ? "Edit template" : "New template")}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="button" variant="ghost" onClick={openTest} className="gap-1.5 px-3 text-muted-foreground hover:text-foreground"><Send className="size-4" aria-hidden="true" /><span className="max-sm:sr-only">Test</span></Button>
              <Button type="button" variant="ghost" onClick={useEditingTemplate} disabled={!editingTemplateId} className="px-3 text-muted-foreground hover:text-foreground">Use template</Button>
              <Button type="submit" className="rounded-xl px-5">Save</Button>
              {editingTemplateId && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label="More template actions" title="More template actions"><MoreVertical className="size-5" aria-hidden="true" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem variant="destructive" onSelect={() => deleteTemplate(editingTemplateId)}><Trash2 aria-hidden="true" />Delete template</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-1.5"><span className="shrink-0 text-xs font-medium text-muted-foreground">Name</span><Input id="template-name" aria-label="Template name" autoComplete="off" value={templateName} onChange={(event) => setTemplateName(event.target.value)} maxLength={80} placeholder="Template name" className="h-8 border-0 px-0 shadow-none focus-visible:ring-0" required /></div>
          <div className="shrink-0 border-b border-border px-4 py-1.5"><Input id="template-subject" aria-label="Subject" autoComplete="off" value={templateSubject} onChange={(event) => setTemplateSubject(event.target.value)} maxLength={200} placeholder="Subject" className="h-8 border-0 px-0 shadow-none focus-visible:ring-0" required /></div>
          <div className="shrink-0 border-b border-border px-3 py-2">
            <div role="tablist" aria-label="Template view" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              {TEMPLATE_VIEWS.map((item) => (
                <button key={item.key} type="button" role="tab" aria-selected={view === item.key} onClick={() => openView(item.key)} className={cn("h-9 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", view === item.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{item.label}</button>
              ))}
            </div>
          </div>
          {view === "visual" && (
            <div className="light-surface min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6">
              <TemplateBlockBuilder value={templateBody} onChange={setTemplateBody} />
            </div>
          )}
          {view === "html" && (
            <HtmlCodeEditor value={templateBody} onChange={setTemplateBody} ariaLabel="Template HTML" />
          )}
          {view === "preview" && (
            <div className="flex min-h-0 flex-1 flex-col bg-[#f3f4f7]">
              <div className="flex shrink-0 justify-center px-3 pt-3">
                <div role="radiogroup" aria-label="Preview width" className="inline-flex gap-1 rounded-xl border border-border bg-background p-1">
                  {PREVIEW_DEVICES.map((item) => (
                    <button key={item.key} type="button" role="radio" aria-checked={device === item.key} onClick={() => setDevice(item.key)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", device === item.key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
                      <item.icon className="size-4" aria-hidden="true" />{item.label} <span className="hidden sm:inline">({item.width}px)</span>
                    </button>
                  ))}
                </div>
              </div>
              <div ref={previewBox} className="relative min-h-0 flex-1 overflow-hidden">
                <iframe title="Template preview" srcDoc={templatePreviewHtml()} sandbox="allow-same-origin" onLoad={(event) => openEmailLinksInNewTab(event.currentTarget)} style={{ width: previewWidth, height: previewBoxSize.height ? previewBoxSize.height / previewScale : "100%", transform: `scale(${previewScale})`, left: Math.max(0, (previewBoxSize.width - previewWidth * previewScale) / 2) }} className="absolute top-0 block max-w-none origin-top-left border-0 bg-[#f3f4f7]" />
              </div>
            </div>
          )}
          {templateNotice && <div aria-live="polite" className={cn("shrink-0 border-t border-border px-4 py-2 text-sm", templateNotice.tone === "success" ? "text-emerald-700 dark:text-emerald-300" : "text-destructive")}>{templateNotice.text}</div>}
          <Sheet open={testOpen} onOpenChange={setTestOpen}>
            <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Send test email</SheetTitle>
                <SheetDescription className="truncate">Subject: {templateSubject.trim() || "(No subject)"}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-2 px-4">
                <label htmlFor="template-test-to" className="text-sm font-medium">Recipient email address</label>
                <Input id="template-test-to" type="email" inputMode="email" autoComplete="email" value={testTo} onChange={(event) => setTestTo(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void sendTest() } }} placeholder="name@company.com" />
                {testEmailSuggestion && testTo.trim() !== testEmailSuggestion && (
                  <div className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Quick fill:</span><button type="button" onClick={() => setTestTo(testEmailSuggestion)} className="rounded-full bg-muted px-3 py-1 hover:bg-muted/70">{testEmailSuggestion}</button></div>
                )}
                {testNotice && <p aria-live="polite" className={cn("text-sm", testNotice.tone === "success" ? "text-emerald-700 dark:text-emerald-300" : "text-destructive")}>{testNotice.text}</p>}
              </div>
              <SheetFooter className="flex-row justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setTestOpen(false)}>Cancel</Button>
                <Button type="button" onClick={() => void sendTest()} disabled={testSending} className="gap-1.5"><Send className="size-4" aria-hidden="true" />{testSending ? "Sending..." : "Send test"}</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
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
