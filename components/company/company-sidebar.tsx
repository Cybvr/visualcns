"use client"

import type { BrandKit } from "@/lib/organizations"
import { useState, type ReactNode } from "react"
import { X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { INDUSTRIES } from "@/lib/industries"
import { COMPANY_SIZES, type CompanyLink } from "@/lib/organizations"

export interface CompanySidebarPerson {
  id: string
  name: string
  subtitle?: string
  photoUrl?: string
}

export interface CompanySidebarCompany {
  id: string
  name: string
  logoUrl?: string
  industry?: string
  location?: string
  address?: string
  phone?: string
  website?: string
  description?: string
  targetCustomers?: string
  companySize?: string
  timeZone?: string
  country?: string
  source?: string
  linkedIn?: string
  links?: CompanyLink[]
  tags?: string[]
  primaryContactId?: string
  brandKit?: BrandKit
}

export type CompanyDetailsPatch = Partial<
  Pick<
    CompanySidebarCompany,
    "name" | "logoUrl" | "tags" | "description" | "targetCustomers" | "industry" | "location" | "address" | "phone" | "website" | "companySize" | "timeZone" | "country" | "source" | "linkedIn" | "links" | "primaryContactId" | "brandKit"
  >
>

function DetailRow({ label, value, editable }: { label: string; value?: string; editable: boolean }) {
  return (
    <div className="surface-body flex items-center justify-between gap-3 py-2.5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      {value ? (
        <span className="truncate text-right text-foreground">{value}</span>
      ) : (
        <span className="truncate text-right text-muted-foreground/60">
          {editable ? `Add ${label.toLowerCase()}` : "Not set"}
        </span>
      )}
    </div>
  )
}

function DetailsRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="surface-body flex items-center justify-between gap-3 py-1">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/**
 * The company profile panel on the left of the company detail page.
 */
export function CompanySidebar({
  company,
}: {
  company: CompanySidebarCompany
}) {
  if (!company.industry) return null

  return (
    <aside className="min-w-0 space-y-4 print:hidden lg:sticky lg:top-6 lg:self-start">
      <div className="py-2">
        <span className="surface-body inline-flex items-center rounded-full bg-muted px-2.5 py-1">
          {company.industry}
        </span>
      </div>
    </aside>
  )
}

/**
 * The editable company fields (including tags), shown on the About tab.
 * Read-only whenever `onSave` is omitted.
 */
export function CompanyDetails({
  company,
  onSave,
  hideTags = false,
  hideDescription = false,
  formStyle = false,
}: {
  company: CompanySidebarCompany
  onSave?: (patch: CompanyDetailsPatch) => Promise<void>
  hideTags?: boolean
  hideDescription?: boolean
  formStyle?: boolean
}) {
  const [addingTag, setAddingTag] = useState(false)
  const [tagDraft, setTagDraft] = useState("")

  async function commitTags(next: string[]) {
    if (!onSave) return
    try {
      await onSave({ tags: next })
    } catch (error) {
      console.error("Error saving tags:", error)
    }
  }

  /** Auto-save a single company field, skipping the write when it's unchanged. */
  async function commitField(
    field: "website" | "description" | "industry" | "location" | "address" | "companySize" | "source" | "linkedIn",
    value: string,
  ) {
    if (!onSave) return
    const next = value.trim()
    if ((company[field] ?? "") === next) return
    try {
      await onSave({ [field]: next })
    } catch (error) {
      console.error("Error saving company details:", error)
    }
  }

  function addTag() {
    const value = tagDraft.trim()
    setTagDraft("")
    setAddingTag(false)
    if (!value) return
    if ((company.tags ?? []).includes(value)) return
    void commitTags([...(company.tags ?? []), value])
  }

  function removeTag(tag: string) {
    void commitTags((company.tags ?? []).filter((t) => t !== tag))
  }

  if (onSave && formStyle) {
    const fieldClass = "h-10 rounded-md border border-input bg-background px-3"
    const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3"
    return (
      <div className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor={`company-domain-${company.id}`}>Domain</Label>
          <Input id={`company-domain-${company.id}`} key={company.website ?? ""} defaultValue={company.website ?? ""} onBlur={(event) => void commitField("website", event.target.value)} placeholder="acme.com" className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`company-industry-${company.id}`}>Industry</Label>
          <Select value={company.industry ?? ""} onValueChange={(value) => void commitField("industry", value)}>
            <SelectTrigger id={`company-industry-${company.id}`} className={selectClass}><SelectValue placeholder="Select industry" /></SelectTrigger>
            <SelectContent>{INDUSTRIES.map((industry) => <SelectItem key={industry} value={industry}>{industry}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`company-location-${company.id}`}>Location</Label>
          <Input id={`company-location-${company.id}`} key={company.location ?? ""} defaultValue={company.location ?? ""} onBlur={(event) => void commitField("location", event.target.value)} placeholder="Add location" className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`company-address-${company.id}`}>Address</Label>
          <Textarea id={`company-address-${company.id}`} key={company.address ?? ""} defaultValue={company.address ?? ""} onBlur={(event) => void commitField("address", event.target.value)} placeholder="Add the billing address" rows={3} className="min-h-24 resize-y rounded-md border border-input bg-background px-3 py-2" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`company-size-${company.id}`}>Company size</Label>
          <Select value={company.companySize ?? ""} onValueChange={(value) => void commitField("companySize", value)}>
            <SelectTrigger id={`company-size-${company.id}`} className={selectClass}><SelectValue placeholder="Select company size" /></SelectTrigger>
            <SelectContent>{COMPANY_SIZES.map((size) => <SelectItem key={size} value={size}>{size} employees</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`company-source-${company.id}`}>Source</Label>
          <Input id={`company-source-${company.id}`} key={company.source ?? ""} defaultValue={company.source ?? ""} onBlur={(event) => void commitField("source", event.target.value)} placeholder="Add source" className={fieldClass} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`company-linkedin-${company.id}`}>LinkedIn</Label>
          <Input id={`company-linkedin-${company.id}`} key={company.linkedIn ?? ""} defaultValue={company.linkedIn ?? ""} onBlur={(event) => void commitField("linkedIn", event.target.value)} placeholder="Add LinkedIn" className={fieldClass} />
        </div>
      </div>
    )
  }

  return (
    <div>
      {onSave ? (
          <div>
            {!hideTags && <div className="surface-body flex items-start justify-between gap-3 py-2.5">
              <span className="shrink-0 pt-0.5 text-muted-foreground">Tags</span>
              <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
                {(company.tags ?? []).map((tag) => (
                  <span
                    key={tag}
                    className="surface-body group/tag inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove ${tag} tag`}
                      className="text-muted-foreground opacity-0 outline-none transition-opacity hover:text-foreground group-hover/tag:opacity-100 focus-visible:opacity-100"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                {addingTag ? (
                  <input
                    autoFocus
                    value={tagDraft}
                    onChange={(event) => setTagDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        addTag()
                      }
                      if (event.key === "Escape") {
                        setTagDraft("")
                        setAddingTag(false)
                      }
                    }}
                    onBlur={addTag}
                    placeholder="Tag name"
                    className="surface-body h-6 w-24 rounded-full border border-border bg-transparent px-2.5 outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingTag(true)}
                    className="surface-body text-muted-foreground outline-none transition-colors hover:text-foreground"
                  >
                    {(company.tags?.length ?? 0) > 0 ? "Add tag" : "Add tags"}
                  </button>
                )}
              </div>
            </div>}
            <DetailsRow label="Domain">
              <Input
                key={company.website ?? ""}
                defaultValue={company.website ?? ""}
                onBlur={(event) => void commitField("website", event.target.value)}
                placeholder="acme.com"
                className="surface-body h-7 border-transparent bg-transparent px-2 text-right shadow-none hover:border-input focus-visible:border-ring"
              />
            </DetailsRow>
            {!hideDescription && <DetailsRow label="Description">
              <Input
                key={company.description ?? ""}
                defaultValue={company.description ?? ""}
                onBlur={(event) => void commitField("description", event.target.value)}
                placeholder="Add a description"
                className="surface-body h-7 border-transparent bg-transparent px-2 text-right shadow-none hover:border-input focus-visible:border-ring"
              />
            </DetailsRow>}
            <DetailsRow label="Industry">
              <Select
                value={company.industry ?? ""}
                onValueChange={(value) => void commitField("industry", value)}
              >
                <SelectTrigger className="surface-body ml-auto h-7 w-fit border-transparent bg-muted! shadow-none focus-visible:border-transparent! focus-visible:ring-0!">
                  <SelectValue placeholder="Add industry" />
                </SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((industry) => (
                    <SelectItem key={industry} value={industry}>
                      {industry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DetailsRow>
            <DetailsRow label="Location">
              <Input
                key={company.location ?? ""}
                defaultValue={company.location ?? ""}
                onBlur={(event) => void commitField("location", event.target.value)}
                placeholder="Add location"
                className="surface-body h-7 border-transparent bg-transparent px-2 text-right shadow-none hover:border-input focus-visible:border-ring"
              />
            </DetailsRow>
            <div className="surface-body space-y-1.5 py-2.5">
              <label htmlFor={`company-address-${company.id}`} className="block text-muted-foreground">Address</label>
              <Textarea
                id={`company-address-${company.id}`}
                key={company.address ?? ""}
                defaultValue={company.address ?? ""}
                onBlur={(event) => void commitField("address", event.target.value)}
                placeholder="Add the billing address"
                rows={3}
                className="surface-body min-h-20 resize-y"
              />
            </div>
            <DetailsRow label="Company Size">
              <Select
                value={company.companySize ?? ""}
                onValueChange={(value) => void commitField("companySize", value)}
              >
                <SelectTrigger className="surface-body ml-auto h-7 w-fit border-transparent bg-muted! shadow-none focus-visible:border-transparent! focus-visible:ring-0!">
                  <SelectValue placeholder="Add size" />
                </SelectTrigger>
                <SelectContent>
                  {COMPANY_SIZES.map((size) => (
                    <SelectItem key={size} value={size}>
                      {size} employees
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DetailsRow>
            <DetailsRow label="Source">
              <Input
                key={company.source ?? ""}
                defaultValue={company.source ?? ""}
                onBlur={(event) => void commitField("source", event.target.value)}
                placeholder="Add source"
                className="surface-body h-7 border-transparent bg-transparent px-2 text-right shadow-none hover:border-input focus-visible:border-ring"
              />
            </DetailsRow>
            <DetailsRow label="LinkedIn">
              <Input
                key={company.linkedIn ?? ""}
                defaultValue={company.linkedIn ?? ""}
                onBlur={(event) => void commitField("linkedIn", event.target.value)}
                placeholder="Add LinkedIn"
                className="surface-body h-7 border-transparent bg-transparent px-2 text-right shadow-none hover:border-input focus-visible:border-ring"
              />
            </DetailsRow>
          </div>
        ) : (
          <div>
            {!hideTags && <div className="surface-body flex items-center justify-between gap-3 py-2.5">
              <span className="shrink-0 text-muted-foreground">Tags</span>
              {(company.tags?.length ?? 0) > 0 ? (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {company.tags!.map((tag) => (
                    <span key={tag} className="surface-body rounded-full bg-muted px-2.5 py-1">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-muted-foreground/60">Not set</span>
              )}
            </div>}
            <DetailRow label="Domain" value={company.website} editable={false} />
            {!hideDescription && <DetailRow label="Description" value={company.description} editable={false} />}
            <DetailRow label="Industry" value={company.industry} editable={false} />
            <DetailRow label="Location" value={company.location} editable={false} />
            {company.address && (
              <div className="surface-body space-y-1 py-2.5">
                <span className="text-muted-foreground">Address</span>
                <p className="whitespace-pre-line text-foreground">{company.address}</p>
              </div>
            )}
            <DetailRow
              label="Company Size"
              value={company.companySize ? `${company.companySize} employees` : undefined}
              editable={false}
            />
            <DetailRow label="Source" value={company.source} editable={false} />
            <DetailRow label="LinkedIn" value={company.linkedIn} editable={false} />
          </div>
        )}
    </div>
  )
}
