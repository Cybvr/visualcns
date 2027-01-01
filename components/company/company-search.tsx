"use client"

import { useCallback, useMemo, useState } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { GlobalSearchDialog, useSearchHotkey, type SearchResult } from "@/components/search/global-search"

/**
 * The dashboard's own search: jump to a page, or find a task or
 * document. Everything it searches is already loaded for
 * the company, so opening it costs no extra reads.
 */
export function useCompanySearch({ hotkey = true }: { hotkey?: boolean } = {}) {
  const { company, sections, sectionHref, documentHref, documents } = useCompanyPage()
  const conversations = useCompanyGaia()?.conversations
  const [open, setOpen] = useState(false)
  const openSearch = useCallback(() => setOpen(true), [])
  useSearchHotkey(openSearch, hotkey)

  const results = useMemo<SearchResult[]>(() => {
    const pages: SearchResult[] = sections.map((section) => ({
      id: `page-${section.key}`,
      group: "Pages",
      label: section.label,
      href: sectionHref(section.key),
    }))
    const taskResults: SearchResult[] = (conversations ?? []).filter((chat) => chat.task && chat.messages.length > 0).map((task) => ({
      id: `task-${task.id}`,
      group: "Tasks",
      label: task.title,
      href: sectionHref("projects", { chat: task.id }),
    }))
    const documentResults: SearchResult[] = documents.map((document) => ({
      id: `document-${document.id}`,
      group: "Documents",
      label: document.title,
      sublabel: document.kind || undefined,
      href: documentHref(document.id),
    }))
    return [...pages, ...taskResults, ...documentResults]
  }, [sections, sectionHref, documentHref, conversations, documents])

  return { open, setOpen, openSearch, results, company }
}

/** The sidebar's search: the trigger plus the palette it opens. */
export function CompanySearch() {
  const { open, setOpen, openSearch, results, company } = useCompanySearch()

  return (
    <>
      <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Search" title="Search (Ctrl/Cmd K)" onClick={openSearch}>
        <Search className="size-4" aria-hidden="true" />
      </Button>
      <GlobalSearchDialog open={open} onOpenChange={setOpen} results={results} placeholder={`Search ${company.name}…`} />
    </>
  )
}
