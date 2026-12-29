"use client"

import { useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, ChevronRight, Copy, Download, Eye, Loader2, MoreHorizontal, Pencil, Plus, Printer, Trash2, X } from "lucide-react"
import { useAuth } from "@/components/auth-provider"

import {
  EditorCard,
  EditorDeleteCard,
  EditorField,
  EditorHeader,
  EditorToggle,
  EditorToolbar,
  ExpandableTextRow,
  billingShareActions,
} from "@/components/dashboard/billing-editor"
import { GaiaOpenItemContext } from "@/components/agent/open-item-context"
import { InvoiceOpenField, InvoiceRow, InvoiceSection, InvoiceTotal } from "@/components/dashboard/invoice-rows"
import { DuplicateDocumentDialog, type DuplicateSelection } from "@/components/dashboard/duplicate-document-dialog"
import { usePageHeaderBack, usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Combobox, type ComboboxOption } from "@/components/ui/combobox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  INVOICE_ISSUER,
  PAYMENT_TERM_OPTIONS,
  computeTotals,
  createInvoice,
  deleteInvoice,
  dueDateFrom,
  duplicateInvoice,
  formatMoney,
  invoiceNotes,
  invoiceStatusMeta,
  nextInvoiceNumber,
  updateInvoice,
  type Invoice,
  type InvoiceLineItem,
  type InvoiceStatus,
} from "@/lib/billing"
import { getBusinessProfile, type BusinessProfile } from "@/lib/business-profile"
import { getProjects, type Project } from "@/lib/projects"
import { getOrganizations, organizationRef, type Organization } from "@/lib/organizations"
import { getUsers, type AppUser } from "@/lib/users"
import { ShareDialog } from "@/components/dashboard/share-dialog"
import { cn } from "@/lib/utils"
import { InvoiceDocument } from "@/components/dashboard/invoice-document"
import { createInvoicePdfFile, downloadInvoicePdf } from "@/components/dashboard/invoice-pdf"
import { DocumentPreviewFrame } from "@/components/dashboard/document-preview-frame"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { MAX_EMAIL_ATTACHMENT_BYTES, MAX_EMAIL_ATTACHMENT_MEGABYTES } from "@/lib/email-attachments"
import { EmailPillInput } from "@/components/dashboard/email-pill-input"
import { contextualEmailBody, parseEmailList, plainTextToEditorHtml, siteUrl, type EmailComposeContext } from "@/lib/email-composer"
import { emailButtonHtml, withEmailButton } from "@/lib/email-buttons"
import { invoiceEmailContext } from "@/lib/document-emails"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const CURRENCIES = [
  { code: "USD", symbol: "$" },
  { code: "NGN", symbol: "₦" },
  { code: "GBP", symbol: "£" },
] as const

/** The two buttons at the foot of the invoice on phones. */
const PHONE_ACTION = "flex h-13 w-full items-center justify-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"

/** Line items are held as strings while typing so a half-typed number survives. */
type DraftLine = {
  id: string
  title: string
  description: string
  quantity: string
  unitPrice: string
  taxRate: string
}

function makeLine(): DraftLine {
  return {
    id: Math.random().toString(36).slice(2, 10),
    title: "",
    description: "",
    quantity: "1",
    unitPrice: "",
    taxRate: "0",
  }
}

function toNumber(value: string): number {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function clientEmail(client: Organization, people: AppUser[]): string {
  const primary = people.find((person) => person.uid === client.primaryContactId && person.email?.trim())
  const account = people.find((person) => person.companyId === client.id && person.role === "client" && person.email?.trim())
  return primary?.email?.trim() || account?.email?.trim() || client.email?.trim() || ""
}

/**
 * `onSaved` and `onDeleted` are for the invoices split pane: the list updates
 * in place and the pane stays open, instead of navigating back to the list.
 */
export function InvoiceBuilder({ invoice, initialCompanyId, onSaved, onDeleted, headerExtra, hideBack = false, flush = false, autosave = false, trailing }: {
  /** The bar runs edge to edge across its pane, like an open document's toolbar. */
  flush?: boolean
  /** Saves by itself shortly after each change, like a document. Needs a saved invoice. */
  autosave?: boolean
  /** At the end of the bar, e.g. minimize and close. */
  trailing?: ReactNode
  invoice?: Invoice | null
  initialCompanyId?: string
  onSaved?: (invoice: Invoice) => void
  onDeleted?: (id: string) => void
  /** More buttons beside Share and Download, e.g. payment settings. */
  headerExtra?: ReactNode
  /** The page already has a way back, e.g. Gaia's panel. */
  hideBack?: boolean
}) {
  const router = useRouter()
  const { user } = useAuth()
  const isEdit = Boolean(invoice)

  const [invoiceNumber, setInvoiceNumber] = useState(invoice?.invoiceNumber ?? "")
  const [invoiceTitle, setInvoiceTitle] = useState(invoice?.title ?? "")
  const [companyId, setCompanyId] = useState(invoice?.companyId ?? initialCompanyId ?? "")
  const [projectId, setProjectId] = useState(invoice?.projectId ?? "")
  const [status, setStatus] = useState<InvoiceStatus>(invoice?.status ?? "draft")
  const [currency, setCurrency] = useState(invoice?.currency || "USD")

  const [billToEmail, setBillToEmail] = useState(invoice?.billTo?.email ?? "")
  const [billToAddress, setBillToAddress] = useState(invoice?.billTo?.address ?? "")
  const [billToTaxNumber, setBillToTaxNumber] = useState(invoice?.billTo?.taxNumber ?? "")
  const [poReference, setPoReference] = useState(invoice?.poReference ?? "")

  const [lines, setLines] = useState<DraftLine[]>(() => {
    if (invoice?.lineItems?.length) {
      return invoice.lineItems.map((item) => ({
        id: item.id,
        title: item.title ?? item.description,
        description: item.title ? item.description : "",
        quantity: String(item.quantity ?? 1),
        unitPrice: ((item.unitPrice ?? 0) / 100).toFixed(2),
        taxRate: String(item.taxRate ?? 0),
      }))
    }
    // An invoice raised before line items existed carries a single total, so
    // open it as one line rather than losing the amount.
    if (invoice?.amount && !invoice.url) {
      return [
        {
          ...makeLine(),
          description: invoice.project || "Services",
          unitPrice: (invoice.amount / 100).toFixed(2),
        },
      ]
    }
    return [makeLine()]
  })

  const [discountType, setDiscountType] = useState<"amount" | "percent">(
    invoice?.discount?.type ?? "amount",
  )
  const [discountValue, setDiscountValue] = useState(
    invoice?.discount
      ? invoice.discount.type === "percent"
        ? String(invoice.discount.value)
        : (invoice.discount.value / 100).toFixed(2)
      : "",
  )
  const [amountPaid, setAmountPaid] = useState(
    invoice?.amountPaid ? (invoice.amountPaid / 100).toFixed(2) : "",
  )

  // Either the invoice is built here from line items, or it lives somewhere
  // else and this row is just a pointer to it.
  const [mode, setMode] = useState<"build" | "link">(
    invoice && !invoice.lineItems?.length && invoice.url ? "link" : "build",
  )
  const [url, setUrl] = useState(invoice?.url ?? "")
  const [linkedAmount, setLinkedAmount] = useState(
    invoice && !invoice.lineItems?.length && invoice.amount
      ? (invoice.amount / 100).toFixed(2)
      : "",
  )

  const [issuedOn, setIssuedOn] = useState(invoice?.issuedOn || today())
  const [termsDays, setTermsDays] = useState(invoice?.paymentTermsDays ?? 14)
  const [notes, setNotes] = useState(invoiceNotes(invoice?.notes))
  const [paymentInstructions, setPaymentInstructions] = useState(invoice?.paymentInstructions ?? "")

  const [shareEnabled, setShareEnabled] = useState(invoice?.shareEnabled ?? false)
  const [shareSaving, setShareSaving] = useState(false)
  const [autoReminders] = useState(invoice?.autoReminders ?? false)
  // Everyone after the first "Send to" address is copied on the invoice and its reminders.
  const [reminderCc, setReminderCc] = useState<string[]>(invoice?.reminderCc ?? [])

  const [clients, setClients] = useState<Organization[]>([])
  const [people, setPeople] = useState<AppUser[]>([])
  // Email links use the company's slug; a company that no longer exists falls back to its id.
  const companyRefFor = (id: string) => { const organization = clients.find((entry) => entry.id === id); return organization ? organizationRef(organization) : id }
  const [projects, setProjects] = useState<Project[]>([])
  const [issuer, setIssuer] = useState<BusinessProfile | null>(null)
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const savedInvoiceId = useRef(invoice?.id ?? null)
  const [emailDraft, setEmailDraft] = useState<{ context: EmailComposeContext; attachment: File } | null>(null)
  const [pdfDownloading, setPdfDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  // Phones show a saved invoice as rows. Tapping one opens its field, with Cancel and Save at the foot.
  const phone = useIsMobile() && flush
  const { headerSlot } = usePageHeaderOverride()
  const [editing, setEditing] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const openItem = useContext(GaiaOpenItemContext)
  usePageHeaderBack(useMemo(() => phone ? { label: "All invoices", onClick: () => router.push("/admin/artifacts?type=invoice") } : null, [phone, router]))
  const undoEdit = useRef<(() => void) | null>(null)

  // The due date is a plain, editable date. Payment terms are just a shortcut
  // that fills it in; changing the issue date never silently moves it.
  const [dueOn, setDueOn] = useState(invoice?.dueOn ?? dueDateFrom(issuedOn, termsDays))

  useEffect(() => {
    let active = true
    Promise.all([getOrganizations(), getUsers(), getProjects(), getBusinessProfile()])
      .then(([organizationList, userList, projectList, profile]) => {
        if (!active) return
        setClients(organizationList)
        setPeople(userList)
        setProjects(projectList)
        setIssuer(profile)
        if (!isEdit) {
          const days = profile.invoicePaymentTermsDays ?? 14
          setTermsDays(days)
          setDueOn(dueDateFrom(issuedOn, days))
          setNotes(profile.invoiceNotes ?? "")
          setPaymentInstructions(profile.invoicePaymentInstructions ?? "")
        }
      })
      .catch(() => {
        if (active) setError("Couldn't load clients and projects.")
      })
      .finally(() => {
        if (active) setOptionsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (isEdit) return
    let active = true
    nextInvoiceNumber()
      .then((next) => {
        if (active) setInvoiceNumber(next)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [isEdit])

  // New invoices use the selected client's current contact.
  // On existing invoices, replace an accidentally saved sender address but keep other edits.
  useEffect(() => {
    if (!companyId) return
    const client = clients.find((entry) => entry.id === companyId)
    if (!client) return
    const email = clientEmail(client, people)
    const senderEmail = user?.email?.trim().toLowerCase()
    setBillToEmail((current) => {
      if (!isEdit) return email
      if (!current || (email && senderEmail && current.trim().toLowerCase() === senderEmail)) return email || current
      return current
    })
    // The company's billing address, or its location when no billing address is saved.
    // Drafts always pull the company's current address, so an old value like a state name gets replaced.
    const companyAddress = client.address?.trim() || client.location?.trim() || ""
    setBillToAddress((current) => (!isEdit || status === "draft") && companyAddress ? companyAddress : current || companyAddress)
    setBillToTaxNumber((current) => current || client.taxNumber?.trim() || "")
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the client or their details load, not on each status change
  }, [companyId, clients, people, isEdit, user?.email])

  useEffect(() => {
    if (optionsLoading || !projectId) return
    if (!projects.some((project) => project.id === projectId)) setProjectId("")
  }, [optionsLoading, projectId, projects])

  useEffect(() => {
    if (optionsLoading || !companyId || !clients.length) return
    if (!clients.some((client) => client.id === companyId)) setCompanyId("")
  }, [clients, companyId, optionsLoading])

  const lineItems: InvoiceLineItem[] = useMemo(
    () =>
      lines.map((line) => ({
        id: line.id,
        title: line.title.trim(),
        description: line.description.trim(),
        quantity: toNumber(line.quantity),
        unitPrice: Math.round(toNumber(line.unitPrice) * 100),
        taxRate: toNumber(line.taxRate),
      })),
    [lines],
  )

  const discount = useMemo(
    () => ({
      type: discountType,
      value:
        discountType === "percent" ? toNumber(discountValue) : Math.round(toNumber(discountValue) * 100),
    }),
    [discountType, discountValue],
  )

  const computed = useMemo(() => computeTotals(lineItems, discount), [lineItems, discount])
  const totals =
    mode === "link"
      ? {
          subtotal: Math.round(toNumber(linkedAmount) * 100),
          discountTotal: 0,
          taxTotal: 0,
          total: Math.round(toNumber(linkedAmount) * 100),
        }
      : computed
  const paid = Math.round(toNumber(amountPaid) * 100)
  const balance = Math.max(0, totals.total - paid)

  const selectedClient = clients.find((entry) => entry.id === companyId)
  const selectedProject = projects.find((entry) => entry.id === projectId)
  const clientName = selectedClient?.name
    ?? (companyId === invoice?.companyId ? invoice.client : "")
  const contactOptions = useMemo<ComboboxOption[]>(() => {
    if (!companyId) return []

    const organization = clients.find((entry) => entry.id === companyId)
    const contacts = people
      .filter((person) => (person.companyId === companyId || person.companyIds?.includes(companyId)) && person.email?.trim())
      .sort((a, b) => {
        if (a.uid === organization?.primaryContactId) return -1
        if (b.uid === organization?.primaryContactId) return 1
        return (a.displayName || a.email).localeCompare(b.displayName || b.email, undefined, { sensitivity: "base" })
      })
    const options: ComboboxOption[] = []
    const seen = new Set<string>()
    for (const person of contacts) {
      const email = person.email.trim()
      if (seen.has(email.toLowerCase())) continue
      seen.add(email.toLowerCase())
      options.push({ value: email, label: person.displayName?.trim() ? `${person.displayName.trim()} · ${email}` : email })
    }
    const organizationEmail = organization?.email?.trim()
    if (organizationEmail && !seen.has(organizationEmail.toLowerCase())) {
      options.push({ value: organizationEmail, label: `Company email · ${organizationEmail}` })
    }
    return options
  }, [companyId, clients, people])

  function selectClient(value: string) {
    setCompanyId(value)
    const client = clients.find((entry) => entry.id === value)
    setBillToEmail(client ? clientEmail(client, people) : "")
    setBillToAddress(client?.address?.trim() || client?.location?.trim() || "")
    setBillToTaxNumber(client?.taxNumber?.trim() || "")
  }
  const draftInvoice: Invoice = {
    ...(invoice ?? {}),
    id: invoice?.id ?? "preview",
    companyId,
    client: clientName,
    invoiceNumber: invoiceNumber || "Invoice preview",
    title: invoiceTitle,
    projectId: projectId || "",
    project: selectedProject?.title || "",
    status,
    billTo: {
      name: clientName,
      email: billToEmail,
      address: billToAddress,
      taxNumber: billToTaxNumber,
    },
    poReference,
    lineItems: mode === "link" ? [] : lineItems.filter((item) => item.title?.trim() || item.description.trim()),
    discount,
    subtotal: totals.subtotal,
    discountTotal: totals.discountTotal,
    taxTotal: totals.taxTotal,
    amountPaid: paid,
    amount: totals.total,
    currency,
    issuedOn,
    paymentTermsDays: termsDays,
    dueOn,
    notes,
    paymentInstructions,
    url,
    shareEnabled,
    autoReminders,
    reminderCc: parseEmailList(reminderCc.join(", ")).valid,
  }

  function updateLine(id: string, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)))
  }

  function removeLine(id: string) {
    setLines((current) => (current.length === 1 ? current : current.filter((line) => line.id !== id)))
  }

  /** True once the invoice is saved. */
  async function saveInvoice(destination: "list" | "email" | "auto"): Promise<boolean> {
    if (saving) return false
    // Saving by itself never nags: an unfinished invoice just waits for the next change.
    const quiet = destination === "auto"
    const fail = (message: string) => { if (!quiet) setError(message) }

    if (!companyId) {
      fail("Choose which client this invoice is for.")
      return false
    }

    const linked = mode === "link"
    const billable = linked ? [] : lineItems.filter((item) => (item.title || item.description) && item.quantity > 0)

    if (linked && !url.trim()) {
      fail("Paste the link to the invoice.")
      return false
    }
    if (linked && Math.round(toNumber(linkedAmount) * 100) <= 0) {
      fail("Enter what this invoice is for, e.g. 1250.00")
      return false
    }
    if (!linked && billable.length === 0) {
      fail("Add at least one line with a title or description and a quantity.")
      return false
    }

    setSaving(true)
    setError(null)
    try {
      const number = invoiceNumber.trim() || (await nextInvoiceNumber())
      const client = clients.find((entry) => entry.id === companyId)
      const project = projects.find((entry) => entry.id === projectId)
      const finalTotals = linked
        ? {
            subtotal: Math.round(toNumber(linkedAmount) * 100),
            discountTotal: 0,
            taxTotal: 0,
            total: Math.round(toNumber(linkedAmount) * 100),
          }
        : computeTotals(billable, discount)

      const payload = {
        invoiceNumber: number,
        title: invoiceTitle.trim(),
        companyId,
        client: client?.name ?? "",
        projectId: projectId || "",
        project: project?.title || "",
        status,
        billTo: {
          name: client?.name ?? "",
          email: billToEmail.trim(),
          address: billToAddress.trim(),
          taxNumber: billToTaxNumber.trim(),
        },
        poReference: poReference.trim(),
        lineItems: billable,
        discount: linked ? { type: "amount" as const, value: 0 } : discount,
        subtotal: finalTotals.subtotal,
        discountTotal: finalTotals.discountTotal,
        taxTotal: finalTotals.taxTotal,
        amount: finalTotals.total,
        amountPaid: paid,
        currency,
        issuedOn,
        paymentTermsDays: termsDays,
        dueOn,
        notes: notes.trim(),
        paymentInstructions: paymentInstructions.trim(),
        url: url.trim(),
        shareEnabled,
        autoReminders,
        reminderCc: parseEmailList(reminderCc.join(", ")).valid,
      }

      const existingId = invoice?.id ?? savedInvoiceId.current
      const savedId = existingId ?? await createInvoice(payload)
      if (existingId) await updateInvoice(savedId, payload)
      savedInvoiceId.current = savedId
      setInvoiceNumber(number)
      const savedInvoice = { ...invoice, ...payload, id: savedId } as Invoice

      if (destination === "email") {
        let attachment: File
        try {
          attachment = await createInvoicePdfFile({ invoice: savedInvoice, issuer: issuer ?? undefined })
        } catch (pdfError) {
          console.error("Error creating invoice PDF for email:", pdfError)
          setError("Invoice saved, but its PDF couldn't be prepared. Try Send again.")
          setSaving(false)
          return false
        }
        if (!attachment.size || attachment.size > MAX_EMAIL_ATTACHMENT_BYTES) {
          setError(`Invoice saved, but its PDF couldn't be attached. Email attachments must be no larger than ${MAX_EMAIL_ATTACHMENT_MEGABYTES} MB.`)
          setSaving(false)
          return false
        }
        onSaved?.(savedInvoice)
        setEmailDraft({ context: invoiceEmailContext(savedInvoice, companyRefFor(payload.companyId)), attachment })
        setSaving(false)
      } else if (onSaved || quiet) {
        onSaved?.(savedInvoice)
        setSaving(false)
      } else {
        router.push("/admin/artifacts")
      }
      return true
    } catch (err) {
      console.error("Error saving invoice:", err)
      setError("Couldn't save this invoice. Try again.")
      setSaving(false)
      return false
    }
  }

  // Autosave: a second after the last change, save quietly. The first draft (what was
  // loaded) is the baseline, so opening an invoice never writes to it.
  const draftKey = JSON.stringify({ ...draftInvoice, createdAt: undefined, updatedAt: undefined })
  const savedKey = useRef<string | null>(null)
  const saveRef = useRef(saveInvoice)
  saveRef.current = saveInvoice
  useEffect(() => {
    if (!autosave || !isEdit) return
    if (savedKey.current === null) { savedKey.current = draftKey; return }
    if (savedKey.current === draftKey || saving || editing) return
    const timer = window.setTimeout(() => {
      savedKey.current = draftKey
      void saveRef.current("auto")
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [autosave, isEdit, draftKey, saving, editing])
  // Saving by itself shows nothing: the Save button just goes away.
  const autosaveStatus = autosave && isEdit ? "" : undefined

  /** Closes the open field, saving what changed. False when it couldn't be saved. */
  async function finishEdit() {
    if (saving) return false
    if (savedKey.current !== draftKey) {
      if (!(await saveInvoice("list"))) return false
      savedKey.current = draftKey
    }
    setError(null)
    setEditing(null)
    return true
  }

  async function openField(key: string) {
    if (editing && !(await finishEdit())) return false
    undoEdit.current = () => {
      setInvoiceTitle(invoiceTitle)
      setCompanyId(companyId)
      setProjectId(projectId)
      setStatus(status)
      setCurrency(currency)
      setBillToEmail(billToEmail)
      setReminderCc(reminderCc)
      setBillToAddress(billToAddress)
      setBillToTaxNumber(billToTaxNumber)
      setPoReference(poReference)
      setLines(lines)
      setDiscountValue(discountValue)
      setAmountPaid(amountPaid)
      setMode(mode)
      setUrl(url)
      setLinkedAmount(linkedAmount)
      setIssuedOn(issuedOn)
      setDueOn(dueOn)
      setTermsDays(termsDays)
      setNotes(notes)
      setPaymentInstructions(paymentInstructions)
    }
    setEditing(key)
    return true
  }

  function cancelEdit() {
    undoEdit.current?.()
    setError(null)
    setEditing(null)
  }

  // The field you tapped is ready to type in.
  useEffect(() => {
    if (editing) document.querySelector<HTMLElement>(".invoice-open :is(input, textarea)")?.focus()
  }, [editing])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void saveInvoice(autosave && isEdit ? "auto" : "list")
  }

  async function handleDuplicate(selection: DuplicateSelection) {
    if (duplicating) return
    setDuplicating(true)
    setError(null)
    try {
      const id = await duplicateInvoice(draftInvoice, selection)
      setDuplicateOpen(false)
      if (openItem) openItem({ kind: "invoice", id })
      else router.push(`/admin/invoices/${encodeURIComponent(id)}`)
    } catch (duplicateError) {
      console.error("Error duplicating invoice:", duplicateError)
      setDuplicateOpen(false)
      setError("Couldn't duplicate this invoice. Try again.")
    } finally {
      setDuplicating(false)
    }
  }

  async function handleDelete() {
    if (!invoice) return
    await deleteInvoice(invoice.id)
    if (onDeleted) onDeleted(invoice.id)
    else router.push("/admin/artifacts")
  }

  async function changeShareEnabled(enabled: boolean) {
    if (!invoice || shareSaving) return
    setShareSaving(true)
    try {
      await updateInvoice(invoice.id, { shareEnabled: enabled })
      setShareEnabled(enabled)
    } catch (shareError) {
      console.error("Error updating invoice sharing:", shareError)
      setError("Couldn't update invoice sharing. Try again.")
    } finally {
      setShareSaving(false)
    }
  }

  async function handleDownloadPdf() {
    if (pdfDownloading) return
    setPdfDownloading(true)
    setError(null)
    try {
      await downloadInvoicePdf({ invoice: draftInvoice, issuer: issuer ?? undefined })
    } catch (err) {
      console.error("Error creating invoice PDF:", err)
      setError("Couldn't create the PDF. Try again.")
    } finally {
      setPdfDownloading(false)
    }
  }

  const statusMeta = invoiceStatusMeta[status]

  // Each field once, for the cards and for the phone rows.
  const fields = {
    title: (
      <Input
        id="invoice-title"
        value={invoiceTitle}
        onChange={(event) => setInvoiceTitle(event.target.value)}
        placeholder="Invoice title"
      />
    ),
    client: (
      <Select value={companyId} onValueChange={selectClient}>
        <SelectTrigger id="client">
          <SelectValue placeholder={optionsLoading ? "Loading..." : "Choose a client"} />
        </SelectTrigger>
        <SelectContent>
          {[...clients].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((client) => (
            <SelectItem key={client.id} value={client.id}>
              {client.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
    // Pick the client's contacts or type any address. The first gets the invoice; the rest are copied.
    sendTo: (
      <EmailPillInput
        id="bill-email"
        value={[billToEmail, ...reminderCc].map((email) => email.trim()).filter(Boolean)}
        onChange={(emails) => {
          setBillToEmail(emails[0] ?? "")
          setReminderCc(emails.slice(1))
        }}
        suggestions={contactOptions}
        placeholder={companyId ? "Add a contact or type an email" : "Type an email"}
      />
    ),
    address: (
      <Textarea
        id="bill-address"
        value={billToAddress}
        onChange={(event) => setBillToAddress(event.target.value)}
        placeholder="Client billing address"
        rows={3}
      />
    ),
    taxNumber: (
      <Input
        id="tax-number"
        value={billToTaxNumber}
        onChange={(event) => setBillToTaxNumber(event.target.value)}
        placeholder="Optional"
      />
    ),
    project: (
      <Select value={projectId} onValueChange={setProjectId}>
        <SelectTrigger id="project">
          <SelectValue placeholder="Not tied to a project" />
        </SelectTrigger>
        <SelectContent>
          {projects
            .filter((project) => !companyId || project.companyId === companyId)
            .sort((a, b) => (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" }))
            .map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.title}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
    ),
    po: (
      <Input id="po" value={poReference} onChange={(event) => setPoReference(event.target.value)} placeholder="Optional" />
    ),
    issued: (
      <Input id="issued-on" type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} />
    ),
    due: (
      <Input id="due-on" type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} />
    ),
    terms: (
      <Select
        value={String(termsDays)}
        onValueChange={(value) => {
          const days = Number.parseInt(value, 10)
          setTermsDays(days)
          setDueOn(dueDateFrom(issuedOn, days))
        }}
      >
        <SelectTrigger id="terms">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PAYMENT_TERM_OPTIONS.map((option) => (
            <SelectItem key={option.days} value={String(option.days)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
    currency: (
      <Select value={currency} onValueChange={setCurrency}>
        <SelectTrigger id="currency">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CURRENCIES.map((entry) => (
            <SelectItem key={entry.code} value={entry.code}>
              {entry.code} {entry.symbol}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
    status: (
      <Select value={status} onValueChange={(value) => setStatus(value as InvoiceStatus)}>
        <SelectTrigger id="status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(invoiceStatusMeta).map(([value, meta]) => (
            <SelectItem key={value} value={value}>
              {meta.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
    url: (
      <Input id="invoice-url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" />
    ),
    linkedAmount: (
      <Input
        id="linked-amount"
        value={linkedAmount}
        onChange={(event) => setLinkedAmount(event.target.value)}
        inputMode="decimal"
        placeholder="1250.00"
      />
    ),
    discount: (
      <Input
        id="discount"
        value={discountValue}
        onChange={(event) => setDiscountValue(event.target.value)}
        inputMode="decimal"
        placeholder="0"
        className="max-w-40 text-right"
      />
    ),
    paid: (
      <Input
        id="paid"
        value={amountPaid}
        onChange={(event) => setAmountPaid(event.target.value)}
        inputMode="decimal"
        placeholder="0"
        className="max-w-40 text-right"
      />
    ),
  }

  const renderLine = (line: DraftLine) => {
    const lineTotal = Math.round(toNumber(line.quantity) * toNumber(line.unitPrice) * 100)
    return (
      <div key={line.id} className="space-y-2 py-3 first:pt-0">
        <div className="flex items-center gap-2">
          <Input
            value={line.title}
            onChange={(event) => updateLine(line.id, { title: event.target.value })}
            placeholder="Item"
            aria-label="Item title"
            className="billing-editor-row-label flex-1"
          />
          <button
            type="button"
            onClick={() => removeLine(line.id)}
            disabled={lines.length === 1}
            aria-label="Remove line"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <Textarea
          value={line.description}
          onChange={(event) => updateLine(line.id, { description: event.target.value })}
          placeholder="Description (optional)"
          aria-label="Description"
          rows={2}
          className="min-h-16 resize-y"
        />
        <div className="grid grid-cols-[1fr_2fr_1.15fr] gap-2">
          <EditorField label="Qty" htmlFor={`qty-${line.id}`}>
            <Input
              id={`qty-${line.id}`}
              value={line.quantity}
              onChange={(event) => updateLine(line.id, { quantity: event.target.value })}
              inputMode="decimal"
            />
          </EditorField>
          <EditorField label="Price" htmlFor={`price-${line.id}`}>
            <Input
              id={`price-${line.id}`}
              value={line.unitPrice}
              onChange={(event) => updateLine(line.id, { unitPrice: event.target.value })}
              inputMode="decimal"
              placeholder="0.00"
            />
          </EditorField>
          <EditorField label="Tax %" htmlFor={`tax-${line.id}`}>
            <Input
              id={`tax-${line.id}`}
              value={line.taxRate}
              onChange={(event) => updateLine(line.id, { taxRate: event.target.value })}
              inputMode="decimal"
            />
          </EditorField>
        </div>
        <p className="billing-editor-row-label text-right">{formatMoney(lineTotal, currency)}</p>
      </div>
    )
  }

  const shareButton = (className: string) => (
    <ShareDialog
      triggerText="Share"
      triggerLabel="Share invoice"
      triggerClassName={className}
      path={invoice ? `/share/invoices/${encodeURIComponent(invoice.id)}` : ""}
      title={invoice?.title || invoiceTitle || "invoice"}
      access={{ enabled: shareEnabled, onEnabledChange: (enabled) => { void changeShareEnabled(enabled) }, disabled: shareSaving }}
      extraActions={billingShareActions({
        onPrint: () => window.print(),
        onDownload: () => void handleDownloadPdf(),
        downloading: pdfDownloading,
        onEmail: () => void saveInvoice("email"),
        saving,
      })}
    />
  )

  const previewDialog = (
    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
      <DialogContent className="w-[calc(100vw-0.5rem)] max-h-[calc(100vh-0.5rem)] max-w-5xl overflow-hidden p-2 print:hidden sm:p-6">
        <DialogHeader>
          <DialogTitle>Invoice preview</DialogTitle>
          <DialogDescription className="sr-only">Preview the complete invoice with your current edits before saving or downloading.</DialogDescription>
        </DialogHeader>
        <DocumentPreviewFrame>
          <InvoiceDocument invoice={draftInvoice} issuer={issuer ?? undefined} />
        </DocumentPreviewFrame>
        <DialogFooter>
          <Button type="button" onClick={() => void handleDownloadPdf()} disabled={pdfDownloading}>
            {pdfDownloading ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" /> : <Printer className="mr-1.5 size-4" aria-hidden="true" />}
            Download PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  const printAndEmail = (
    <>
    <div className="hidden print:block print:bg-white print:p-0">
      <InvoiceDocument invoice={draftInvoice} issuer={issuer ?? undefined} />
    </div>
    {emailDraft && (
      <QuickEmailComposer
        key={emailDraft.context.documentId}
        open
        onOpenChange={(open) => { if (!open) setEmailDraft(null) }}
        email={emailDraft.context.recipientEmail || ""}
        name={emailDraft.context.recipientName}
        companyName={emailDraft.context.companyName}
        initialSubject={emailDraft.context.subject || ""}
        // The pay button sits inside the message, where it can be seen and edited.
        initialBody={emailDraft.context.ctaUrl
          ? withEmailButton(plainTextToEditorHtml(contextualEmailBody({ ...emailDraft.context, ctaUrl: undefined })), emailButtonHtml(emailDraft.context.ctaText || "View invoice", siteUrl(emailDraft.context.ctaUrl)))
          : contextualEmailBody(emailDraft.context)}
        initialAttachments={[emailDraft.attachment]}
        context={{ ...emailDraft.context, ctaText: undefined, ctaUrl: undefined }}
        onSent={(message) => {
          if (message.status === "sent") {
            setStatus((current) => current === "draft" ? "sent" : current)
          }
        }}
      />
    )}
    </>
  )

  if (phone) {
    const row = (key: string) => ({ open: editing === key, onOpen: () => void openField(key) })
    const longDate = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""
    return (
      <>
      {headerSlot && createPortal(
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="More" className="-mr-2 grid size-10 place-items-center rounded-full text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <MoreHorizontal className="size-5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onCloseAutoFocus={(event) => event.preventDefault()}>
            {invoice && <DropdownMenuItem onSelect={() => setDuplicateOpen(true)}><Copy aria-hidden="true" />Duplicate</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => void handleDownloadPdf()} disabled={pdfDownloading}><Download aria-hidden="true" />Download</DropdownMenuItem>
            {invoice && <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}><Trash2 aria-hidden="true" />Delete</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>,
        headerSlot,
      )}
      <form onSubmit={(event) => { event.preventDefault(); void finishEdit() }} className="billing-editor flex min-h-full flex-col bg-card print:hidden">
        <div className="flex-1 px-5 pt-3 pb-8">
          <div className="border-b border-border pt-3 pb-5">
            {editing === "title" ? (
              <InvoiceOpenField>
                <label htmlFor="invoice-title" className="invoice-open-label mb-3 block">Title</label>
                {fields.title}
              </InvoiceOpenField>
            ) : (
              <div className="flex items-start justify-between gap-3">
                <h1 className="invoice-title min-w-0 break-words">{invoiceTitle || "Untitled invoice"}</h1>
                <button type="button" onClick={() => void openField("title")} aria-label="Edit title" className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <Pencil className="size-5" aria-hidden="true" />
                </button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="invoice-number text-muted-foreground">{invoiceNumber || "—"}</span>
              <span className={cn("invoice-label inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-0.5", statusMeta.className)}>
                {status === "paid" && <Check className="size-4" aria-hidden="true" />}{statusMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 border-b border-border py-5">
            <Image src="/visualhqlogo.svg" alt="" width={36} height={36} className="size-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate">{INVOICE_ISSUER.name}</p>
              <p className="truncate text-muted-foreground"><span className="invoice-label">{INVOICE_ISSUER.website}</span></p>
            </div>
            <span className="invoice-label text-muted-foreground">From</span>
          </div>

          <InvoiceSection title="Bill to">
            <InvoiceRow label="Client" htmlFor="client" value={clientName} empty="Choose a client" {...row("client")}>{fields.client}</InvoiceRow>
            <InvoiceRow label="Send to" htmlFor="bill-email" value={[billToEmail, ...reminderCc].filter(Boolean).join("\n")} empty="Add email" {...row("sendTo")}>{fields.sendTo}</InvoiceRow>
            <InvoiceRow label="Address" htmlFor="bill-address" value={billToAddress} empty="Add address" {...row("address")}>{fields.address}</InvoiceRow>
            <InvoiceRow label="Tax / VAT" htmlFor="tax-number" value={billToTaxNumber} empty="Add number" {...row("taxNumber")}>{fields.taxNumber}</InvoiceRow>
          </InvoiceSection>

          <InvoiceSection title="Details">
            <InvoiceRow label="Status" htmlFor="status" value={statusMeta.label} {...row("status")}>{fields.status}</InvoiceRow>
            <InvoiceRow label="Issued" htmlFor="issued-on" value={longDate(issuedOn)} empty="Add date" {...row("issued")}>{fields.issued}</InvoiceRow>
            <InvoiceRow label="Due date" htmlFor="due-on" value={longDate(dueOn)} empty="Add date" {...row("due")}>{fields.due}</InvoiceRow>
            <InvoiceRow label="Terms" htmlFor="terms" value={PAYMENT_TERM_OPTIONS.find((option) => option.days === termsDays)?.label} {...row("terms")}>{fields.terms}</InvoiceRow>
            <InvoiceRow label="Currency" htmlFor="currency" value={currency} {...row("currency")}>{fields.currency}</InvoiceRow>
            <InvoiceRow label="Project" htmlFor="project" value={selectedProject?.title} empty="Choose a project" {...row("project")}>{fields.project}</InvoiceRow>
            <InvoiceRow label="PO ref" htmlFor="po" value={poReference} empty="Add reference" {...row("po")}>{fields.po}</InvoiceRow>
          </InvoiceSection>

          <InvoiceSection
            title="Items"
            action={
              <EditorToggle
                value={mode}
                onChange={(next) => { if (next !== mode) void openField(next === "link" ? "url" : "mode").then((opened) => { if (opened) setMode(next) }) }}
                options={[
                  { value: "build", label: "Internal" },
                  { value: "link", label: "Link" },
                ] as const}
              />
            }
          >
            {mode === "link" ? (
              <>
                <InvoiceRow label="Link" htmlFor="invoice-url" value={url} empty="Add link" {...row("url")}>{fields.url}</InvoiceRow>
                <InvoiceRow label="Amount" htmlFor="linked-amount" value={linkedAmount && formatMoney(totals.total, currency)} empty="Add amount" {...row("linkedAmount")}>{fields.linkedAmount}</InvoiceRow>
              </>
            ) : (
              <>
                {lines.map((line) => editing === `line-${line.id}` ? (
                  <InvoiceOpenField key={line.id}>{renderLine(line)}</InvoiceOpenField>
                ) : (
                  <button key={line.id} type="button" onClick={() => void openField(`line-${line.id}`)} className="flex min-h-12 w-full items-start gap-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1 break-words">
                      <span className="block">{line.title || line.description || "Untitled item"}</span>
                      <span className="invoice-label block text-muted-foreground">{toNumber(line.quantity)} × {formatMoney(Math.round(toNumber(line.unitPrice) * 100), currency)}</span>
                    </span>
                    <span>{formatMoney(Math.round(toNumber(line.quantity) * toNumber(line.unitPrice) * 100), currency)}</span>
                    <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const line = makeLine()
                    void openField(`line-${line.id}`).then((opened) => { if (opened) setLines((current) => [...current, line]) })
                  }}
                  className="flex min-h-11 items-center gap-1 text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="size-4" aria-hidden="true" />Add item
                </button>
              </>
            )}
            <div className="mt-3 border-t border-border pt-2">
              {mode === "build" && (
                <>
                  <InvoiceTotal label="Subtotal" value={formatMoney(totals.subtotal, currency)} />
                  <InvoiceRow label="Discount" htmlFor="discount" value={totals.discountTotal > 0 && `-${formatMoney(totals.discountTotal, currency)}`} empty="Add discount" {...row("discount")}>{fields.discount}</InvoiceRow>
                  <InvoiceTotal label="Tax" value={formatMoney(totals.taxTotal, currency)} />
                </>
              )}
              <InvoiceTotal strong label="Total" value={formatMoney(totals.total, currency)} />
              <InvoiceRow label="Paid" htmlFor="paid" value={paid > 0 && formatMoney(paid, currency)} empty="Add amount" {...row("paid")}>{fields.paid}</InvoiceRow>
              <InvoiceTotal strong label="Balance due" value={formatMoney(balance, currency)} />
            </div>
          </InvoiceSection>

          {mode === "build" && (
            <InvoiceSection title="Notes">
              <InvoiceRow label="To client" htmlFor="notes" value={notes} empty="Add note" {...row("notes")}>
                <Textarea id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={5} />
              </InvoiceRow>
              <InvoiceRow label="Payment" htmlFor="payment" value={paymentInstructions} empty="Add instructions" {...row("payment")}>
                <Textarea id="payment" value={paymentInstructions} onChange={(event) => setPaymentInstructions(event.target.value)} rows={5} />
              </InvoiceRow>
            </InvoiceSection>
          )}
        </div>

        <div className="sticky bottom-0 z-20 border-t border-border bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {error && <p role="alert" className="pb-3 text-destructive">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            {editing ? (
              <>
                <button type="button" onClick={cancelEdit} disabled={saving} className={cn(PHONE_ACTION, "border border-border")}>Cancel</button>
                <button type="submit" disabled={saving} className={cn(PHONE_ACTION, "bg-primary text-primary-foreground")}>
                  {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Save
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setPreviewOpen(true)} className={cn(PHONE_ACTION, "border border-border")}>
                  <Eye className="size-5" aria-hidden="true" />Preview
                </button>
                {shareButton(cn(PHONE_ACTION, "bg-foreground text-background hover:bg-foreground/90"))}
              </>
            )}
          </div>
        </div>
      </form>
      {previewDialog}
      {invoice && (
        <DuplicateDocumentDialog
          open={duplicateOpen}
          onOpenChange={(open) => { if (!duplicating) setDuplicateOpen(open) }}
          title="Duplicate invoice"
          defaultCompanyId={companyId}
          defaultProjectId={projectId}
          submitting={duplicating}
          onConfirm={(selection) => void handleDuplicate(selection)}
        />
      )}
      {invoice && (
        <EditorDeleteCard
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          label="invoice"
          confirmTitle="Delete this invoice?"
          confirmDescription={`${invoice.invoiceNumber} will be removed for good. This cannot be undone.`}
          onDelete={handleDelete}
        />
      )}
      {printAndEmail}
      </>
    )
  }

  return (
    <>
    <form onSubmit={submit} className={cn("billing-editor print:hidden", flush ? "flex min-h-full flex-col" : "mx-auto max-w-2xl space-y-3 bg-card px-2 pt-2 sm:rounded-2xl sm:px-4 sm:pt-3")}>
      <EditorToolbar
        flush={flush}
        leading={
          <button
            type="button"
            // Back to wherever they came from; straight to the list when the page was opened directly.
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/admin/artifacts"))}
            aria-label="Back"
            className={cn("-ml-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", hideBack && "lg:hidden")}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
        }
        status={statusMeta}
        tools={headerExtra}
        shareAction={shareButton("billing-editor-action")}
        deleteAction={isEdit && invoice ? (
          // Beside Gaia on desktop, Delete is in the title menu instead.
          <span className={cn("contents", flush && "lg:hidden")}>
            <EditorDeleteCard
              label="invoice"
              confirmTitle="Delete this invoice?"
              confirmDescription={`${invoice.invoiceNumber} will be removed for good. This cannot be undone.`}
              onDelete={handleDelete}
            />
          </span>
        ) : undefined}
        onPreview={() => setPreviewOpen(true)}
        saving={saving}
        saveLabel="Save"
        autosaveStatus={autosaveStatus}
        trailing={trailing}
      />

      {/* Flush: the bar spans the pane and the cards sit centred below it, like an open document. */}
      <div className={cn("space-y-3", flush && "mx-auto w-full max-w-2xl px-2 py-4 sm:px-4")}>
      <EditorHeader issuer={issuer} visualCnsBrand kind="Invoice" number={invoiceNumber} />

      <EditorCard>
        <EditorField label="Title" htmlFor="invoice-title">
          {fields.title}
        </EditorField>
      </EditorCard>

      <EditorCard title="Bill to">
        <div className="space-y-3">
          <EditorField label="Client" htmlFor="client">
            {fields.client}
          </EditorField>
          <EditorField label="Send to" htmlFor="bill-email">
            {fields.sendTo}
          </EditorField>
          <EditorField label="Address" htmlFor="bill-address">
            {fields.address}
          </EditorField>
          <EditorField label="Tax / VAT number" htmlFor="tax-number">
            {fields.taxNumber}
          </EditorField>
        </div>
      </EditorCard>

      <EditorCard title="Details">
        <div className="space-y-3">
          <EditorField label="Project" htmlFor="project">
            {fields.project}
          </EditorField>
          <EditorField label="PO reference" htmlFor="po">
            {fields.po}
          </EditorField>
          <div className="grid grid-cols-2 gap-3">
            <EditorField label="Issued" htmlFor="issued-on">
              {fields.issued}
            </EditorField>
            <EditorField label="Due date" htmlFor="due-on">
              {fields.due}
            </EditorField>
            <EditorField label="Payment terms" htmlFor="terms">
              {fields.terms}
            </EditorField>
            <EditorField label="Currency" htmlFor="currency">
              {fields.currency}
            </EditorField>
            <EditorField label="Status" htmlFor="status">
              {fields.status}
            </EditorField>
          </div>
          {!dueOn && <p className="text-muted-foreground">No due date — this invoice won&apos;t go overdue.</p>}
        </div>
      </EditorCard>

      <EditorCard
        title="Items"
        action={
          <EditorToggle
            value={mode}
            onChange={setMode}
            options={[
              { value: "build", label: "Internal" },
              { value: "link", label: "Link" },
            ] as const}
          />
        }
      >
        {mode === "link" ? (
          <div className="space-y-3">
            <EditorField label="Invoice link" htmlFor="invoice-url">
              {fields.url}
            </EditorField>
            <EditorField label="Amount" htmlFor="linked-amount">
              {fields.linkedAmount}
            </EditorField>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {lines.map(renderLine)}
            <div className="py-3">
              <button
                type="button"
                onClick={() => setLines((current) => [...current, makeLine()])}
                className="billing-editor-row-label inline-flex items-center gap-1 text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add line
              </button>
            </div>
          </div>
        )}

        <div className="mt-1 space-y-3 border-t border-border pt-4">
          {mode === "build" && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatMoney(totals.subtotal, currency)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="discount" className="billing-editor-total-label">Discount</Label>
                {fields.discount}
              </div>
              {totals.discountTotal > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Discount applied</span>
                  <span>-{formatMoney(totals.discountTotal, currency)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Tax</span>
                <span>{formatMoney(totals.taxTotal, currency)}</span>
              </div>
            </>
          )}
          <div className="billing-editor-strong flex items-center justify-between">
            <span>Total</span>
            <span>{formatMoney(totals.total, currency)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="paid" className="billing-editor-total-label">Amount paid</Label>
            {fields.paid}
          </div>
          <div className="billing-editor-strong flex items-center justify-between border-t border-border pt-3">
            <span>Balance due</span>
            <span>{formatMoney(balance, currency)}</span>
          </div>
        </div>
      </EditorCard>

      {mode === "build" && (
        <EditorCard>
          <ExpandableTextRow id="notes" label="Note to client" value={notes} onChange={setNotes} />
          <ExpandableTextRow
            id="payment"
            label="Payment instructions"
            value={paymentInstructions}
            onChange={setPaymentInstructions}
            placeholder="Add payment instructions"
          />
        </EditorCard>
      )}

      {error && <p className="px-1 text-destructive">{error}</p>}


      {previewDialog}

      </div>
    </form>

    {printAndEmail}
    </>
  )
}
