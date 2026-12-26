import Image from "next/image"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  INVOICE_ISSUER,
  formatDate,
  formatMoney,
  invoiceNotes,
  invoiceStatusMeta,
  type InvoiceParty,
  type Invoice,
} from "@/lib/billing"
import { cn } from "@/lib/utils"

type DocumentIssuer = InvoiceParty & { logoUrl?: string }

/** The printable invoice itself, shared by the signed-in detail page and the public share page. */
export function InvoiceDocument({ invoice, issuer = INVOICE_ISSUER }: { invoice: Invoice; issuer?: DocumentIssuer }) {
  const meta = invoiceStatusMeta[invoice.status] ?? invoiceStatusMeta.draft
  const balance = Math.max(0, invoice.amount - (invoice.amountPaid ?? 0))

  return (
    <article className="mx-auto w-full max-w-4xl overflow-hidden rounded-md border border-border bg-card shadow-sm print:rounded-none print:border-0 print:shadow-none">
      <header className="flex flex-col gap-8 border-b border-border px-3 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-10 sm:py-8">
        <div>
          <div className="flex items-center gap-3">
            <Image src="/visualhqlogo.svg" alt="" width={30} height={30} />
            <p>{INVOICE_ISSUER.name}</p>
          </div>
          <p className="mt-1 whitespace-pre-line text-muted-foreground">{issuer.address}</p>
          <p className="text-muted-foreground">{INVOICE_ISSUER.website}</p>
          {issuer.phone && <p className="text-muted-foreground">{issuer.phone}</p>}
        </div>
        <div className="sm:text-right">
          <p className="text-muted-foreground">Invoice</p>
          <h1 className="mt-1">{invoice.invoiceNumber}</h1>
          <span className={cn("mt-3 inline-flex rounded-full px-2.5 py-1", meta.className)}>{meta.label}</span>
        </div>
      </header>

      <div className="grid gap-8 px-3 py-6 sm:grid-cols-2 sm:px-10 sm:py-8">
        <section>
          <h2 className="text-muted-foreground">Bill to</h2>
          <p className="mt-2">{invoice.client || invoice.billTo?.name || "—"}</p>
          {invoice.billTo?.email && <p className="mt-1 text-muted-foreground">{invoice.billTo.email}</p>}
          {invoice.billTo?.address && <p className="mt-1 whitespace-pre-line text-muted-foreground">{invoice.billTo.address}</p>}
          {invoice.project && <p className="mt-3 text-muted-foreground">Project: {invoice.project}</p>}
        </section>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:justify-self-end sm:text-right">
          <div><dt className="text-muted-foreground">Issued</dt><dd className="mt-1">{formatDate(invoice.issuedOn)}</dd></div>
          {invoice.dueOn && <div><dt className="text-muted-foreground">Due</dt><dd className="mt-1">{formatDate(invoice.dueOn)}</dd></div>}
          {invoice.poReference && <div className="col-span-2"><dt className="text-muted-foreground">PO reference</dt><dd className="mt-1">{invoice.poReference}</dd></div>}
        </dl>
      </div>

      {invoice.title && (
        <section className="px-3 pb-7 sm:px-10 sm:pb-9">
          <h1>{invoice.title}</h1>
          <div className="mt-4 border-t border-border" />
        </section>
      )}

      {invoice.lineItems && invoice.lineItems.length > 0 && (
        <>
        <div className="hidden border-y border-border lg:block">
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
               <TableHead>Item</TableHead>
                <TableHead className="w-20 text-right">Qty</TableHead>
                <TableHead className="w-32 text-right">Rate</TableHead>
                <TableHead className="w-32 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoice.lineItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-normal break-words align-top">
                    {item.title && <p>{item.title}</p>}
                    {item.description && <p className={item.title ? "mt-1 text-muted-foreground" : ""}>{item.description}</p>}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">{item.quantity}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{formatMoney(item.unitPrice, invoice.currency)}</TableCell>
                  <TableCell className="text-right">{formatMoney(Math.round(item.quantity * item.unitPrice), invoice.currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="border-y border-border lg:hidden">
          {invoice.lineItems.map((item) => (
            <div key={item.id} className="space-y-3 border-b border-border px-3 py-4 last:border-b-0">
              <div className="flex items-start justify-between gap-4">
                 <div className="min-w-0 whitespace-normal break-words">
                   {item.title && <p>{item.title}</p>}
                   {item.description && <p className={item.title ? "mt-1 text-muted-foreground" : ""}>{item.description}</p>}
                 </div>
                <p className="shrink-0 text-right">{formatMoney(Math.round(item.quantity * item.unitPrice), invoice.currency)}</p>
              </div>
              <dl className="flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
                <div>
                  <dt>Qty</dt>
                  <dd className="text-foreground">{item.quantity}</dd>
                </div>
                <div>
                  <dt>Rate</dt>
                  <dd className="text-foreground">{formatMoney(item.unitPrice, invoice.currency)}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
        </>
      )}

      <div className="grid gap-8 px-3 py-6 sm:grid-cols-2 sm:px-10 sm:py-8">
        <div className="space-y-5 text-muted-foreground">
          {invoiceNotes(invoice.notes) && <div><h2 className="text-foreground">Note</h2><p className="mt-1 whitespace-pre-line">{invoiceNotes(invoice.notes)}</p></div>}
          {invoice.paymentInstructions && <div><h2 className="text-foreground">Payment instructions</h2><p className="mt-1 whitespace-pre-line">{invoice.paymentInstructions}</p></div>}
        </div>
        <dl className="space-y-3 sm:justify-self-end sm:min-w-64">
          {typeof invoice.subtotal === "number" && <div className="flex justify-between gap-8"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatMoney(invoice.subtotal, invoice.currency)}</dd></div>}
          {(invoice.discountTotal ?? 0) > 0 && <div className="flex justify-between gap-8"><dt className="text-muted-foreground">Discount</dt><dd>−{formatMoney(invoice.discountTotal ?? 0, invoice.currency)}</dd></div>}
          {(invoice.taxTotal ?? 0) > 0 && <div className="flex justify-between gap-8"><dt className="text-muted-foreground">Tax</dt><dd>{formatMoney(invoice.taxTotal ?? 0, invoice.currency)}</dd></div>}
          <div className="flex justify-between gap-8 border-t border-border pt-3"><dt>Total</dt><dd>{formatMoney(invoice.amount, invoice.currency)}</dd></div>
          {(invoice.amountPaid ?? 0) > 0 && <div className="flex justify-between gap-8"><dt className="text-muted-foreground">Paid</dt><dd>−{formatMoney(invoice.amountPaid ?? 0, invoice.currency)}</dd></div>}
          <div className="flex justify-between gap-8 border-t border-border pt-3"><dt>Balance due</dt><dd>{formatMoney(balance, invoice.currency)}</dd></div>
        </dl>
      </div>
    </article>
  )
}
