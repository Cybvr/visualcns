"use client"

import type { ReactNode } from "react"
import { ChevronRight } from "lucide-react"

/** A detail on the phone invoice: its label and value, which opens into its field when tapped. */
export function InvoiceRow({ label, htmlFor, value, empty, open, onOpen, children }: {
  label: string
  /** The field's id, for its label. */
  htmlFor?: string
  value?: ReactNode
  /** Shown when there is no value yet, e.g. "Add number". */
  empty?: string
  open: boolean
  onOpen: () => void
  children: ReactNode
}) {
  if (open) {
    return (
      <InvoiceOpenField>
        <label htmlFor={htmlFor} className="invoice-open-label mb-3 block">{label}</label>
        {children}
      </InvoiceOpenField>
    )
  }
  return (
    <button type="button" onClick={onOpen} className="flex min-h-12 w-full items-start gap-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="invoice-label w-21 shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 break-words whitespace-pre-line">
        {value || <span className="text-primary">{empty ?? "Add"}</span>}
      </span>
      <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  )
}

/** The band behind a field while it is being edited, edge to edge. */
export function InvoiceOpenField({ children }: { children: ReactNode }) {
  return <div className="invoice-open -mx-5 bg-background px-5 py-4">{children}</div>
}

export function InvoiceSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="pt-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="invoice-section">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A worked-out amount that can't be edited, e.g. the subtotal. */
export function InvoiceTotal({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? "billing-editor-strong flex justify-between gap-3 py-3" : "flex justify-between gap-3 py-3"}>
      <span className={strong ? undefined : "invoice-label text-muted-foreground"}>{label}</span>
      <span>{value}</span>
    </div>
  )
}
