"use client"

import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Columns2, Columns3, Copy, Heading, ImageIcon, MousePointerClick, Minus, Pilcrow, Plus, RectangleHorizontal, Sparkles, Trash2 } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { ImagePickerDialog } from "@/components/dashboard/image-picker-dialog"
import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { EMAIL_BUTTON_CLASS } from "@/lib/email-buttons"
import { cn } from "@/lib/utils"

/**
 * A template is still one piece of HTML. While editing it is split into its
 * top-level pieces (a heading, a paragraph, an image, a button…) so each can be
 * tapped, moved and copied, and joined back together on every change.
 */
type Block = { id: string; html: string }
type BlockKind = "text" | "button" | "image" | "divider" | "html"
type Align = "left" | "center" | "right"

const BLOCK_TAGS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "UL", "OL", "TABLE", "HR", "IMG", "DIV", "FIGURE", "PRE", "SECTION"])
const UNSAFE_TAGS = "script,style,iframe,object,embed,link,meta,base,form"

let blockCount = 0
const newId = () => `block-${Date.now().toString(36)}-${(blockCount += 1)}`

function parseBody(html: string) {
  return new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, "text/html").body
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

function splitBlocks(html: string): Block[] {
  if (typeof window === "undefined" || !html.trim()) return []
  const body = parseBody(html)
  const blocks: Block[] = []
  let loose: Node[] = []
  const flushLoose = () => {
    if (loose.some((node) => node.textContent?.trim() || node.nodeName === "IMG" || node.nodeName === "BR")) {
      const paragraph = body.ownerDocument.createElement("p")
      loose.forEach((node) => paragraph.appendChild(node.cloneNode(true)))
      blocks.push({ id: newId(), html: paragraph.outerHTML })
    }
    loose = []
  }
  Array.from(body.childNodes).forEach((node) => {
    if (node instanceof HTMLElement && BLOCK_TAGS.has(node.tagName)) {
      flushLoose()
      // The editor adds an empty line after headings and callouts; it isn't a block.
      if (node.tagName === "P" && !node.textContent?.trim() && !node.querySelector("img,br")) return
      blocks.push({ id: newId(), html: node.outerHTML })
    } else if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
      loose.push(node)
    }
  })
  flushLoose()
  return blocks
}

const joinBlocks = (blocks: Block[]) => blocks.map((block) => block.html.replace(/(?:<p><\/p>)+$/, "")).join("")

function blockKind(html: string): BlockKind {
  const first = parseBody(html).firstElementChild
  if (!first) return "text"
  if (first.tagName === "HR") return "divider"
  // Layout tables, style blocks and boxes would lose their design in the text editor.
  if (/^(?:TABLE|STYLE|DIV|SECTION)$/.test(first.tagName) || first.querySelector("table")) return "html"
  if (first.tagName === "IMG" || (first.tagName === "P" && first.children.length === 1 && first.firstElementChild?.tagName === "IMG" && !first.textContent?.trim())) return "image"
  if (first.tagName === "P" && first.querySelector(`a.${EMAIL_BUTTON_CLASS}`)) return "button"
  return "text"
}

function alignmentTargets(body: HTMLElement) {
  return Array.from(body.querySelectorAll<HTMLElement>(":scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > blockquote > p"))
}

function blockAlign(html: string): Align {
  const align = alignmentTargets(parseBody(html))[0]?.style.textAlign
  return align === "center" || align === "right" ? align : "left"
}

function withAlign(html: string, align: Align) {
  const body = parseBody(html)
  alignmentTargets(body).forEach((element) => {
    element.style.textAlign = align === "left" ? "" : align
    if (!element.getAttribute("style")) element.removeAttribute("style")
  })
  return body.innerHTML
}

/** For showing a block that isn't being edited: no scripts, handlers or javascript: links. */
function safeHtml(html: string) {
  const body = parseBody(html)
  body.querySelectorAll(UNSAFE_TAGS).forEach((element) => element.remove())
  body.querySelectorAll("*").forEach((element) => {
    Array.from(element.attributes).forEach((attribute) => {
      const name = attribute.name.toLowerCase()
      if (name.startsWith("on") || ((name === "href" || name === "src") && /^\s*javascript:/i.test(attribute.value))) element.removeAttribute(attribute.name)
    })
  })
  return body.innerHTML
}

function buttonParts(html: string) {
  const body = parseBody(html)
  const link = body.querySelector("a")
  return { text: link?.textContent || "", url: link?.getAttribute("href") || "", align: blockAlign(html) }
}

function buttonHtml(text: string, url: string, align: Align) {
  const style = align === "left" ? "" : ` style="text-align:${align}"`
  return `<p${style}><a class="${EMAIL_BUTTON_CLASS}" href="${escapeHtml(url)}">${escapeHtml(text)}</a></p>`
}

/**
 * Email-safe columns that stack on phones without media queries: each column is
 * an inline block with a max width, so they sit side by side when there is room
 * (the 600px email, the editor on a computer) and wrap to full width when not.
 */
function columnsHtml(count: number) {
  const maxWidth = count === 1 ? 544 : Math.floor(516 / count)
  const column = (index: number) => `<div style="display:inline-block;width:100%;max-width:${maxWidth}px;vertical-align:top;font-size:15px;line-height:1.65;"><div style="padding:8px 8px 12px;"><h3 style="margin:0 0 6px;font-size:16px;">Column ${index + 1}</h3><p style="margin:0;">Add your text here.</p></div></div>`
  return `<div style="font-size:0;text-align:left;">${Array.from({ length: count }, (_, index) => column(index)).join("")}</div>`
}

/**
 * Designed HTML (layout tables, boxes, columns) edited in place: the text is
 * typed straight into the layout, so its structure and styles stay as they are.
 */
function DesignedBlockEditor({ html, onChange }: { html: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  // Style blocks can't be shown in the editor, so they're held aside and put back on every change.
  const styles = useRef("")
  const [pickingFor, setPickingFor] = useState<HTMLImageElement | null>(null)
  // Written once per block; after that the browser owns the content so the caret doesn't jump.
  useEffect(() => {
    const body = parseBody(html)
    styles.current = Array.from(body.querySelectorAll("style")).map((element) => element.outerHTML).join("")
    if (ref.current) ref.current.innerHTML = safeHtml(html)
    ref.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const emit = () => { if (ref.current) onChange(styles.current + ref.current.innerHTML) }
  return (
    <>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Block content"
        onInput={emit}
        onClickCapture={(event) => {
          const target = event.target as HTMLElement
          if (target.closest("a")) event.preventDefault()
          // Tapping a picture swaps it; its size and styling stay the same.
          if (target instanceof HTMLImageElement) {
            event.preventDefault()
            setPickingFor(target)
          }
        }}
        className={cn(CONTENT_CLASS, DESIGNED_CLASS, "px-3 py-2 outline-none [&_td]:outline-dashed [&_td]:outline-1 [&_td]:outline-neutral-300 [&_img]:cursor-pointer [&_img]:outline [&_img]:outline-2 [&_img]:outline-offset-2 [&_img]:outline-primary/60")}
      />
      {pickingFor && (
        <ImagePickerDialog
          open
          onOpenChange={(open) => { if (!open) setPickingFor(null) }}
          onSelect={(image) => {
            pickingFor.src = image.src
            pickingFor.alt = image.alt
            pickingFor.removeAttribute("srcset")
            setPickingFor(null)
            emit()
          }}
        />
      )}
    </>
  )
}

/**
 * Designed blocks shown as they look in the email: on a white page, and with
 * side-by-side table cells stacked on a phone so there's room to edit them.
 */
const DESIGNED_CLASS = "rounded-lg bg-white text-neutral-900 max-sm:[&_table]:!block max-sm:[&_table]:!w-full max-sm:[&_tbody]:!block max-sm:[&_tr]:!block max-sm:[&_td]:!block max-sm:[&_td]:!w-full"

const CONTENT_CLASS = "email-block-content break-words text-sm leading-7 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:leading-8 [&_h3]:text-base [&_h3]:font-semibold [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_img]:mx-auto [&_img]:max-w-full [&_img]:rounded-lg [&_hr]:my-3 [&_hr]:border-border [&_blockquote]:my-2 [&_blockquote]:rounded-xl [&_blockquote]:border-l-4 [&_blockquote]:border-amber-400 [&_blockquote]:bg-amber-50 [&_blockquote]:px-4 [&_blockquote]:py-1 [&_blockquote]:text-neutral-800 dark:[&_blockquote]:bg-amber-400/10 dark:[&_blockquote]:text-foreground"

const BLOCK_CHOICES = [
  { kind: "heading", label: "Heading", hint: "Title & subtitle", icon: Heading, tone: "bg-indigo-50 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300" },
  { kind: "paragraph", label: "Paragraph", hint: "Body copy text", icon: Pilcrow, tone: "bg-sky-50 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300" },
  { kind: "image", label: "Image", hint: "Picture from your files", icon: ImageIcon, tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300" },
  { kind: "button", label: "Button", hint: "Action link", icon: MousePointerClick, tone: "bg-violet-50 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300" },
  { kind: "callout", label: "Callout box", hint: "Highlight a tip", icon: Sparkles, tone: "bg-amber-50 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300" },
  { kind: "divider", label: "Divider", hint: "Section break", icon: Minus, tone: "bg-muted text-muted-foreground" },
  { kind: "column1", label: "One column", hint: "Full-width section", icon: RectangleHorizontal, tone: "bg-rose-50 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300" },
  { kind: "column2", label: "Two columns", hint: "Side by side", icon: Columns2, tone: "bg-teal-50 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300" },
  { kind: "column3", label: "Three columns", hint: "Three across", icon: Columns3, tone: "bg-orange-50 text-orange-600 dark:bg-orange-400/15 dark:text-orange-300" },
] as const

type ChoiceKind = (typeof BLOCK_CHOICES)[number]["kind"]

const STARTER_HTML: Record<Exclude<ChoiceKind, "image">, string[]> = {
  heading: ["<h2>Your heading</h2>", "<p>A short line that sets up the email.</p>"],
  paragraph: ["<p>Write your message here.</p>"],
  button: [buttonHtml("Get started", "https://", "left")],
  callout: ["<blockquote><p>A tip or key point you want readers to notice.</p></blockquote>"],
  divider: ["<hr>"],
  column1: [columnsHtml(1)],
  column2: [columnsHtml(2)],
  column3: [columnsHtml(3)],
}

export function TemplateBlockBuilder({ value, onChange, header, footer }: { value: string; onChange: (html: string) => void; header?: ReactNode; footer?: ReactNode }) {
  const [blocks, setBlocks] = useState<Block[]>(() => splitBlocks(value))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [imageTarget, setImageTarget] = useState<{ replaceId: string | null } | null>(null)
  const emitted = useRef(value)

  // A different template loaded from outside: start over from its HTML.
  useEffect(() => {
    if (value === emitted.current) return
    emitted.current = value
    setBlocks(splitBlocks(value))
    setSelectedId(null)
  }, [value])

  function commit(next: Block[]) {
    setBlocks(next)
    const html = joinBlocks(next)
    emitted.current = html
    onChange(html)
  }

  function updateBlock(id: string, html: string) {
    commit(blocks.map((block) => (block.id === id ? { ...block, html } : block)))
  }

  /** Leaving a text block that grew extra paragraphs splits it into separate blocks. */
  function select(id: string | null) {
    if (id === selectedId) return
    if (selectedId) {
      const index = blocks.findIndex((block) => block.id === selectedId)
      if (index !== -1) {
        const pieces = splitBlocks(blocks[index].html)
        if (pieces.length !== 1) {
          if (pieces.length) pieces[0].id = blocks[index].id
          commit([...blocks.slice(0, index), ...pieces, ...blocks.slice(index + 1)])
        }
      }
    }
    setSelectedId(id)
  }

  function insert(htmls: string[]) {
    const added = htmls.map((html) => ({ id: newId(), html }))
    const at = selectedId ? blocks.findIndex((block) => block.id === selectedId) + 1 : blocks.length
    commit([...blocks.slice(0, at), ...added, ...blocks.slice(at)])
    setSelectedId(added[0]?.id ?? null)
    requestAnimationFrame(() => document.getElementById(added[0]?.id ?? "")?.scrollIntoView({ block: "center", behavior: "smooth" }))
  }

  function addChoice(kind: ChoiceKind) {
    setAddOpen(false)
    if (kind === "image") setImageTarget({ replaceId: null })
    else insert(STARTER_HTML[kind])
  }

  function move(id: string, step: -1 | 1) {
    const index = blocks.findIndex((block) => block.id === id)
    const target = index + step
    if (index === -1 || target < 0 || target >= blocks.length) return
    const next = [...blocks]
    ;[next[index], next[target]] = [next[target], next[index]]
    commit(next)
  }

  function duplicate(id: string) {
    const index = blocks.findIndex((block) => block.id === id)
    if (index === -1) return
    const copy = { id: newId(), html: blocks[index].html }
    commit([...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)])
    setSelectedId(copy.id)
  }

  function remove(id: string) {
    commit(blocks.filter((block) => block.id !== id))
    setSelectedId(null)
  }

  function chooseImage(image: { src: string; alt: string }) {
    const html = `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}">`
    if (imageTarget?.replaceId) updateBlock(imageTarget.replaceId, html)
    else insert([html])
    setImageTarget(null)
  }

  const toolButton = "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-white/80 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-40"

  return (
    <>
      <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {header}
        <div className="flex flex-col gap-1 px-2 py-3 sm:px-4">
          {blocks.length === 0 && (
            <button type="button" onClick={() => setAddOpen(true)} className="m-2 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-sm text-muted-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
              <Plus className="size-5" aria-hidden="true" />
              Add your first block
            </button>
          )}
          {blocks.map((block, index) => {
            const selected = block.id === selectedId
            const kind = blockKind(block.html)
            // Style-only blocks have nothing to see; they stay in the HTML untouched.
            if (kind === "html" && !safeHtml(block.html).trim()) return null
            const align = blockAlign(block.html)
            return (
              <div key={block.id} id={block.id} className="relative scroll-mt-20">
                {selected && (
                  <div className="mb-1 flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-neutral-900 p-1 shadow-lg [scrollbar-width:none] dark:bg-neutral-800" role="toolbar" aria-label="Block tools">
                    {(kind === "text" || kind === "button") && (
                      <>
                        {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([value, Icon]) => (
                          <button key={value} type="button" onClick={() => updateBlock(block.id, withAlign(block.html, value))} aria-label={`Align ${value}`} aria-pressed={align === value} className={cn(toolButton, align === value && "bg-white/15 text-white")}><Icon className="size-4" aria-hidden="true" /></button>
                        ))}
                        <span className="mx-1 h-5 w-px shrink-0 bg-white/20" aria-hidden="true" />
                      </>
                    )}
                    <button type="button" onClick={() => move(block.id, -1)} disabled={index === 0} aria-label="Move up" className={toolButton}><ArrowUp className="size-4" aria-hidden="true" /></button>
                    <button type="button" onClick={() => move(block.id, 1)} disabled={index === blocks.length - 1} aria-label="Move down" className={toolButton}><ArrowDown className="size-4" aria-hidden="true" /></button>
                    <button type="button" onClick={() => duplicate(block.id)} aria-label="Duplicate block" className={toolButton}><Copy className="size-4" aria-hidden="true" /></button>
                    <button type="button" onClick={() => remove(block.id)} aria-label="Delete block" className={cn(toolButton, "hover:text-red-300")}><Trash2 className="size-4" aria-hidden="true" /></button>
                  </div>
                )}
                <div
                  role={selected ? undefined : "button"}
                  tabIndex={selected ? undefined : 0}
                  aria-label={selected ? undefined : `Edit block ${index + 1}`}
                  onClick={() => select(block.id)}
                  onClickCapture={(event) => { if (!selected && (event.target as HTMLElement).closest("a")) event.preventDefault() }}
                  onKeyDown={(event) => { if (!selected && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); select(block.id) } }}
                  className={cn(
                    "rounded-xl border-2 outline-none transition-colors",
                    selected ? "border-primary/60 bg-background" : "cursor-pointer border-transparent hover:border-border focus-visible:border-primary/40",
                  )}
                >
                  {selected && kind === "text" ? (
                    <RichTextEditor key={block.id} value={block.html} onChange={(html) => updateBlock(block.id, html)} borderless fitContent autoFocus allowHtml ariaLabel="Block text" className={cn("rounded-xl bg-transparent", CONTENT_CLASS)} />
                  ) : selected && kind === "button" ? (
                    <ButtonFields html={block.html} onChange={(html) => updateBlock(block.id, html)} />
                  ) : selected && kind === "html" && safeHtml(block.html).trim() && !parseBody(block.html).querySelector(UNSAFE_TAGS.replace("style,", "")) ? (
                    <DesignedBlockEditor key={block.id} html={block.html} onChange={(html) => updateBlock(block.id, html)} />
                  ) : selected && kind === "image" ? (
                    <div className="flex flex-col items-center gap-3 px-3 py-3">
                      <div className={CONTENT_CLASS} dangerouslySetInnerHTML={{ __html: safeHtml(block.html) }} />
                      <button type="button" onClick={() => setImageTarget({ replaceId: block.id })} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><ImageIcon className="size-4" aria-hidden="true" />Replace image</button>
                    </div>
                  ) : (
                    <div className={cn(CONTENT_CLASS, "px-3 py-1", kind === "html" && DESIGNED_CLASS)} dangerouslySetInnerHTML={{ __html: safeHtml(block.html) }} />
                  )}
                </div>
              </div>
            )
          })}
        </div>
        {footer}
      </div>

      <div className="pointer-events-none sticky bottom-4 z-10 mt-4 flex justify-center">
        <button type="button" onClick={() => setAddOpen(true)} className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-neutral-900 px-6 text-sm font-semibold text-white shadow-lg outline-none transition-colors hover:bg-neutral-800 focus-visible:ring-2 focus-visible:ring-ring dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200">
          <Plus className="size-4" aria-hidden="true" />Add block
        </button>
      </div>

      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[85svh] w-full max-w-2xl overflow-y-auto rounded-t-3xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <SheetHeader className="px-5 pt-6">
            <SheetTitle className="text-xl">Add content block</SheetTitle>
            <SheetDescription className="sr-only">Choose a block to add</SheetDescription>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-3 px-5">
            {BLOCK_CHOICES.map((choice) => (
              <button key={choice.kind} type="button" onClick={() => addChoice(choice.kind)} className="flex flex-col items-start gap-3 rounded-2xl border border-border p-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
                <span className={cn("flex size-10 items-center justify-center rounded-xl", choice.tone)}><choice.icon className="size-5" aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{choice.label}</span>
                  <span className="block text-sm text-muted-foreground">{choice.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {imageTarget && <ImagePickerDialog open onOpenChange={(open) => { if (!open) setImageTarget(null) }} onSelect={chooseImage} />}
    </>
  )
}

function ButtonFields({ html, onChange }: { html: string; onChange: (html: string) => void }) {
  const { text, url, align } = buttonParts(html)
  return (
    <div className="flex flex-col gap-3 px-3 py-3">
      <div className={CONTENT_CLASS} dangerouslySetInnerHTML={{ __html: safeHtml(html) }} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Input aria-label="Button text" value={text} onChange={(event) => onChange(buttonHtml(event.target.value, url, align))} placeholder="Button text" autoFocus />
        <Input aria-label="Button link" type="url" inputMode="url" value={url} onChange={(event) => onChange(buttonHtml(text, event.target.value, align))} placeholder="https://" />
      </div>
    </div>
  )
}
