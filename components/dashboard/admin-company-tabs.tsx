"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"

import { useCompanyPage, type CompanyPageCompany } from "@/components/company/company-page-context"
import type { CompanyDetailsPatch } from "@/components/company/company-sidebar"
import { CompanyTrial } from "@/components/dashboard/company-trial"
import { ImageDropzone } from "@/components/image-dropzone"
import { SettingsGroup, SettingsRow, settingsInputClass } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { countryOptions } from "@/lib/countries"
import { INDUSTRIES } from "@/lib/industries"
import { COMPANY_SIZES } from "@/lib/organizations"
import type { GoogleBusinessInfo, GoogleHoursPeriod } from "@/lib/social"
import { useSocialRequest } from "@/lib/social-client"
import { timeZoneOptions } from "@/lib/time-zones"

const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
const synced = ["name", "description", "phone", "website"] as const
const fields = [...synced, "logoUrl", "industry", "location", "address", "linkedIn", "companySize", "targetCustomers", "country", "timeZone", "source"] as const
type Field = typeof fields[number]

export function AdminCompanyTabs() {
  const { company, admin } = useCompanyPage()
  if (!admin) return null
  return (
    <Tabs key={company.id} defaultValue="details" className="mx-auto w-full max-w-3xl gap-6 pb-6">
      <TabsList aria-label="Company">
        <TabsTrigger value="details">Details</TabsTrigger>
        <TabsTrigger value="plans">Plans</TabsTrigger>
      </TabsList>
      <TabsContent value="details" forceMount className="data-[state=inactive]:hidden">
        <CompanyDetails company={company} onSave={admin.onUpdateCompany} />
      </TabsContent>
      <TabsContent value="plans">
        <CompanyTrial companyId={company.id} />
      </TabsContent>
    </Tabs>
  )
}

function CompanyDetails({ company, onSave }: { company: CompanyPageCompany; onSave: (patch: CompanyDetailsPatch) => Promise<void> }) {
  const request = useSocialRequest()
  const [listing, setListing] = useState<GoogleBusinessInfo | null>()
  const [draft, setDraft] = useState<CompanyDetailsPatch>({})
  const [services, setServices] = useState<string>()
  const [editedHours, setEditedHours] = useState<GoogleHoursPeriod[]>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const countries = useMemo(countryOptions, [])
  const zones = useMemo(() => timeZoneOptions([Intl.DateTimeFormat().resolvedOptions().timeZone]), [])

  useEffect(() => {
    let active = true
    request<GoogleBusinessInfo>(`google?companyId=${encodeURIComponent(company.id)}`)
      .then((info) => { if (active) setListing(info) })
      .catch(() => { if (active) setListing(null) })
    return () => { active = false }
  }, [company.id, request])

  const profile = listing?.profile
  const canSync = Boolean(profile && listing?.canEdit)
  const fallback = { description: profile?.description, address: profile?.address, phone: profile?.phone, website: profile?.website }
  function initial(key: Field) {
    return company[key] || (key in fallback ? fallback[key as keyof typeof fallback] : "") || ""
  }
  const value = (key: Field) => draft[key] ?? initial(key)
  const change = (key: Field) => (next: string) => setDraft((prev) => ({ ...prev, [key]: next }))
  const links = draft.links ?? company.links ?? []
  const hours = editedHours ?? profile?.hours ?? []
  const dirty = fields.some((key) => value(key) !== initial(key)) || draft.links !== undefined || services !== undefined || editedHours !== undefined

  function cancel() {
    setDraft({})
    setServices(undefined)
    setEditedHours(undefined)
    setError("")
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!dirty || saving) return
    if (!value("name").trim()) return setError("Enter a company name.")
    const patch: CompanyDetailsPatch = {}
    for (const key of fields) {
      if (draft[key] !== undefined && value(key).trim() !== initial(key)) patch[key] = value(key).trim()
    }
    if (services !== undefined) patch.tags = [...new Set(services.split(",").map((tag) => tag.trim()).filter(Boolean))]
    if (draft.links) {
      patch.links = links.map((link) => ({ ...link, label: link.label.trim(), url: link.url.trim() }))
      if (patch.links.some((link) => !link.label || !link.url)) return setError("Enter a label and address for each link.")
    }
    const changes: Record<string, unknown> = {}
    if (canSync) {
      for (const key of synced) {
        if (patch[key] !== undefined && (key !== "phone" || patch.phone)) changes[key] = patch[key]
      }
      if (editedHours) changes.hours = editedHours
    }
    setSaving(true)
    setError("")
    try {
      if (Object.keys(patch).length) await onSave(patch)
      if (Object.keys(changes).length) {
        try {
          await request("google", { method: "PUT", body: { companyId: company.id, changes } })
          setListing((info) => info?.profile ? { ...info, profile: { ...info.profile, ...changes } } : info)
        } catch {
          setDraft({})
          setServices(undefined)
          setError(Object.keys(patch).length ? "Company saved. Google couldn’t update the listing." : "Google couldn’t update the opening hours. Try again.")
          return
        }
      }
      cancel()
      toast.success(Object.keys(changes).length ? "Saved and sent to Google for review." : "Company saved.")
    } catch {
      setError("Couldn’t save the company. Your edits are still here.")
    } finally {
      setSaving(false)
    }
  }

  function row(key: Field, label: string, placeholder: string, multiline = false) {
    const id = `company-${company.id}-${key}`
    const props = { id, placeholder, value: value(key), className: settingsInputClass }
    return (
      <SettingsRow htmlFor={id} label={label} align={multiline ? "start" : "center"}>
        {multiline ? (
          <textarea {...props} className={settingsInputClass + " h-auto resize-y py-2"} rows={3} maxLength={key === "description" && canSync ? 750 : undefined} onChange={(e) => change(key)(e.target.value)} />
        ) : (
          <input {...props} required={key === "name"} type={key === "phone" ? "tel" : "text"} list={key === "industry" ? "company-industries" : undefined} onChange={(e) => change(key)(e.target.value)} />
        )}
      </SettingsRow>
    )
  }

  return (
    <form onSubmit={save}>
      <fieldset disabled={saving} className="min-w-0 space-y-6">
        <ImageDropzone compact label="Company logo" value={value("logoUrl")} onChange={change("logoUrl")} />
        <SettingsGroup title="About">
          {row("name", "Name", "Company name")}
          {row("description", "Description", "What the company does", true)}
          {row("industry", "Industry", "Choose or type an industry")}
          <datalist id="company-industries">{INDUSTRIES.map((industry) => <option key={industry} value={industry} />)}</datalist>
          <SettingsRow label="Size" htmlFor="company-size">
            <select id="company-size" className={settingsInputClass} value={value("companySize")} onChange={(e) => change("companySize")(e.target.value)}>
              <option value="">Choose size</option>
              {COMPANY_SIZES.map((size) => <option key={size} value={size}>{size} employees</option>)}
            </select>
          </SettingsRow>
          <SettingsRow label="Services" htmlFor="company-services">
            <input id="company-services" className={settingsInputClass} value={services ?? company.tags?.join(", ") ?? ""} placeholder="Separate services with commas" onChange={(e) => setServices(e.target.value)} />
          </SettingsRow>
          {row("targetCustomers", "Customers", "Who the company serves", true)}
          {row("source", "Source", "How they found us")}
        </SettingsGroup>
        <SettingsGroup title="Contact and location">
          {row("phone", "Phone", "Phone number")}
          {row("website", "Website", "example.com")}
          {row("linkedIn", "LinkedIn", "LinkedIn URL")}
          {row("address", "Address", "Street address")}
          {row("location", "Location", "City or region")}
          <SettingsRow label="Country" htmlFor="company-country">
            <Combobox id="company-country" options={countries} value={value("country")} onChange={change("country")} placeholder="Choose country" className={settingsInputClass} />
          </SettingsRow>
          <SettingsRow label="Time zone" htmlFor="company-zone">
            <Combobox id="company-zone" options={zones} value={value("timeZone")} onChange={change("timeZone")} placeholder="Choose time zone" className={settingsInputClass} />
          </SettingsRow>
        </SettingsGroup>
        <SettingsGroup title="Links">
          {links.map((link, index) => (
            <div key={link.id} className="grid grid-cols-[1fr_auto] gap-2 border-b p-3 sm:grid-cols-[1fr_2fr_auto]">
              {(["label", "url"] as const).map((key) => (
                <Input key={key} required aria-label={`Link ${index + 1} ${key}`} placeholder={key === "label" ? "Label" : "Website address"} value={link[key]}
                  className="max-sm:col-start-1" onChange={(e) => setDraft({ ...draft, links: links.map((item) => item === link ? { ...item, [key]: e.target.value } : item) })} />
              ))}
              <Button type="button" variant="ghost" size="icon" className="max-sm:col-start-2 max-sm:row-start-1" aria-label={`Remove link ${index + 1}`} onClick={() => setDraft({ ...draft, links: links.filter((item) => item !== link) })}><X /></Button>
            </div>
          ))}
          <Button type="button" variant="ghost" className="m-2" onClick={() => setDraft({ ...draft, links: [...links, { id: crypto.randomUUID(), label: "", url: "" }] })}><Plus />Add link</Button>
        </SettingsGroup>
        {profile && (canSync || hours.length > 0) && (
          <SettingsGroup title="Opening hours" note={canSync ? "Changes to hours, name, description, phone and website are also sent to Google." : undefined}>
            <OpeningHours hours={hours} onChange={canSync ? setEditedHours : undefined} />
          </SettingsGroup>
        )}
      </fieldset>
      {listing === null && <p className="mt-3 text-muted-foreground">Google Business is unavailable. Changes will only save here.</p>}
      {(dirty || error) && (
        <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center justify-end gap-2 border-t bg-card py-3">
          {error && <p role="alert" className="mr-auto text-destructive">{error}</p>}
          <Button type="button" variant="outline" disabled={saving} onClick={cancel}>Cancel</Button>
          <Button type="submit" disabled={saving || !dirty || listing === undefined}>{saving ? "Saving…" : "Save changes"}</Button>
        </div>
      )}
    </form>
  )
}

function OpeningHours({ hours, onChange }: { hours: GoogleHoursPeriod[]; onChange?: (next: GoogleHoursPeriod[]) => void }) {
  return days.map((day, index) => {
    const label = day[0] + day.slice(1).toLowerCase()
    const periods = hours.filter((period) => period.open_day === day)
    return (
      <div key={day} className="flex flex-wrap items-center gap-2 border-b px-4 py-3 last:border-0">
        <span className="w-28 text-muted-foreground">{label}</span>
        <div className="min-w-0 flex-1 space-y-2">
          {!periods.length && <span>Closed</span>}
          {periods.map((period, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              {(["open_time", "close_time"] as const).map((key) => (
                <Input key={key} type="time" required disabled={!onChange} className="w-auto" aria-label={`${label} ${i + 1} ${key === "open_time" ? "opens" : "closes"}`}
                  value={period[key] === "24:00" ? "00:00" : period[key]} onChange={(e) => {
                    const next = { ...period, [key]: e.target.value }
                    next.close_day = next.close_time <= next.open_time ? days[(index + 1) % 7] : day
                    onChange?.(hours.map((item) => item === period ? next : item))
                  }} />
              ))}
              {onChange && <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${label} hours ${i + 1}`} onClick={() => onChange(hours.filter((item) => item !== period))}><X /></Button>}
            </div>
          ))}
        </div>
        {onChange && <Button type="button" size="icon" variant="ghost" aria-label={`Add ${label} hours`} onClick={() => onChange([...hours, { open_day: day, close_day: day, open_time: "09:00", close_time: "17:00" }])}><Plus /></Button>}
      </div>
    )
  })
}
