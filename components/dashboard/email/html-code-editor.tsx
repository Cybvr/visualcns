"use client"

import { useMemo } from "react"

/**
 * A small HTML code editor: line numbers and coloured tags, attributes and
 * values. A transparent textarea sits over the coloured copy, so typing,
 * selecting and pasting behave like any text box.
 */

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

function highlightTag(tag: string) {
  const match = /^(<\/?)([\w:-]+)([\s\S]*?)(\/?>)$/.exec(tag)
  if (!match) return `<span class="text-sky-300">${escapeHtml(tag)}</span>`
  const [, open, name, attributes, close] = match
  const attributeHtml = attributes.replace(/([^\s=]+)(\s*=\s*)?("[^"]*"|'[^']*'|[^\s"'>]+)?|(\s+)/g, (_all, attrName?: string, equals?: string, value?: string, space?: string) => {
    if (space) return space
    let html = `<span class="text-violet-300">${escapeHtml(attrName || "")}</span>`
    if (equals) html += `<span class="text-neutral-400">${escapeHtml(equals)}</span>`
    if (value) html += `<span class="text-amber-200">${escapeHtml(value)}</span>`
    return html
  })
  return `<span class="text-neutral-400">${escapeHtml(open)}</span><span class="text-sky-300">${escapeHtml(name)}</span>${attributeHtml}<span class="text-neutral-400">${escapeHtml(close)}</span>`
}

export function highlightHtml(code: string) {
  return code.replace(/(<!--[\s\S]*?-->)|(<!?\/?[\w:-][^<>]*>)|([^<]+|<)/g, (_all, comment?: string, tag?: string, text?: string) => {
    if (comment) return `<span class="text-neutral-500">${escapeHtml(comment)}</span>`
    if (tag) return tag.startsWith("<!") ? `<span class="text-neutral-500">${escapeHtml(tag)}</span>` : highlightTag(tag)
    return escapeHtml(text || "")
  })
}

const CONTAINER_TAGS = new Set(["UL", "OL", "BLOCKQUOTE"])

/** One top-level block per line, list items and callout text indented under their parent. Only spacing between blocks changes. */
export function formatEmailHtml(html: string) {
  if (typeof window === "undefined" || !html.trim()) return html
  const body = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, "text/html").body
  const lines: string[] = []
  Array.from(body.childNodes).forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent?.trim()) lines.push(escapeHtml(node.textContent.trim()))
      return
    }
    if (!(node instanceof HTMLElement)) return
    if (CONTAINER_TAGS.has(node.tagName) && node.children.length) {
      const tag = node.tagName.toLowerCase()
      const attributes = Array.from(node.attributes).map((attribute) => ` ${attribute.name}="${attribute.value.replace(/"/g, "&quot;")}"`).join("")
      lines.push(`<${tag}${attributes}>`)
      Array.from(node.children).forEach((child) => lines.push(`  ${child.outerHTML}`))
      lines.push(`</${tag}>`)
    } else {
      lines.push(node.outerHTML)
    }
  })
  return lines.join("\n")
}

export function HtmlCodeEditor({ value, onChange, ariaLabel }: { value: string; onChange: (value: string) => void; ariaLabel: string }) {
  const lines = value.split("\n")
  const longest = lines.reduce((max, line) => Math.max(max, line.length), 0)
  const highlighted = useMemo(() => highlightHtml(value), [value])

  return (
    <div className="min-h-0 flex-1 overflow-auto bg-[#0f172a] font-mono text-[13px] leading-6 text-neutral-100 [scrollbar-width:thin]">
      <div className="flex min-h-full w-max min-w-full">
        <div aria-hidden="true" className="sticky left-0 z-10 shrink-0 select-none border-r border-white/10 bg-[#0f172a] py-4 pl-3 pr-3 text-right text-neutral-500">
          {lines.map((_, index) => <div key={index}>{index + 1}</div>)}
        </div>
        <div className="relative flex-1 py-4">
          <pre aria-hidden="true" className="m-0 whitespace-pre px-4 font-mono" dangerouslySetInnerHTML={{ __html: `${highlighted}\n` }} />
          <textarea
            aria-label={ariaLabel}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            rows={lines.length}
            style={{ width: `calc(${longest + 2}ch + 2rem)` }}
            className="absolute inset-y-4 left-0 min-w-full resize-none overflow-hidden whitespace-pre bg-transparent px-4 font-mono text-transparent caret-white outline-none selection:bg-sky-400/30"
          />
        </div>
      </div>
    </div>
  )
}
