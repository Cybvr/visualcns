"use client"

import { useCallback, useMemo, useState } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { GlobalSearchDialog, SearchTrigger, useSearchHotkey, type SearchResult } from "@/components/search/global-search"

/**
 * The dashboard's own search: jump to a page, or find a task,
 * document, invoice or contract. Everything it searches is already loaded for
 * the company, so opening it costs no extra reads.
 */
export function useCompanySearch({ hotkey = true }: { hotkey?: boolean } = {}) {
  const { company, sections, sectionHref, invoices, contracts, documents } = useCompanyPage()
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
      href: sectionHref("documents", { doc: `document:${document.id}` }),
    }))
    const invoiceResults: SearchResult[] = invoices.map((invoice) => ({
      id: `invoice-${invoice.id}`,
      group: "Invoices",
      label: invoice.invoiceNumber ? `Invoice ${invoice.invoiceNumber}` : "Invoice",
      sublabel: invoice.status,
      href: sectionHref("documents", { doc: `invoice:${invoice.id}` }),
    }))
    const contractResults: SearchResult[] = contracts.map((contract) => ({
      id: `contract-${contract.id}`,
      group: "Contracts",
      label: contract.title || "Contract",
      sublabel: contract.status,
      href: sectionHref("documents", { doc: `contract:${contract.id}` }),
    }))
    return [...pages, ...taskResults, ...documentResults, ...invoiceResults, ...contractResults]
  }, [sections, sectionHref, conversations, documents, invoices, contracts])

  return { open, setOpen, openSearch, results, company }
}

/** The sidebar's search: the trigger plus the palette it opens. */
export function CompanySearch() {
  const { open, setOpen, openSearch, results, company } = useCompanySearch()

  return (
    <>
      <SearchTrigger onOpen={openSearch} />
      <GlobalSearchDialog open={open} onOpenChange={setOpen} results={results} placeholder={`Search ${company.name}…`} />
    </>
  )
}
