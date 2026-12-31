"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { X } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { CompanyLinks } from "@/components/company/company-links"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanyDetails, type CompanyDetailsPatch } from "@/components/company/company-sidebar"
import { SectionBody, SectionCards, SectionHeader } from "@/components/dashboard/section-header"
import { Combobox } from "@/components/ui/combobox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { COMPANY_SIZES } from "@/lib/organizations"
import { countryName, countryOptions } from "@/lib/countries"
import { timeZoneLabel, timeZoneOptions } from "@/lib/time-zones"
import { cn } from "@/lib/utils"
import { uploadToCloudinary } from "@/components/image-dropzone"
import { OrganisationLinks, OrganisationTags } from "@/components/settings/organisation-extras"
import { SettingsGroup as SettingsCardGroup, SettingsPicture, SettingsRow, SettingsSaveButton, SettingsValue, settingsInputClass } from "@/components/settings/settings-ui"

/** A titled block on the dashboard Account tab. */
export function SettingsGroup({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 space-y-6">
      <SectionHeader id={`${id}-title`} title={title} />
      {children}
    </section>
  )
}

function ProfileCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-2">
      <SectionHeader title={title} />
      <SectionBody className="mt-5">{children}</SectionBody>
    </section>
  )
}

const FORM_FIELDS = ["description", "website", "industry", "address", "companySize", "timeZone", "country", "source", "linkedIn"] as const
/** A searchable picker that sits in a row like the inputs around it. */
const rowPickerClass = "h-10 w-full border-0 bg-transparent px-0 !text-muted-foreground shadow-none hover:bg-transparent focus-visible:ring-0 has-[>svg]:px-0"
type FormField = (typeof FORM_FIELDS)[number]
type FormValues = Record<FormField, string>

/** The Organisation settings page: the logo in the middle, then the details in rounded cards with labels on the left. Read-only without edit rights. */
function OrganisationSettings({ company, onSave, extras }: { company: Partial<FormValues> & { id: string; name?: string; logoUrl?: string }; onSave?: (patch: CompanyDetailsPatch) => Promise<void>; extras?: ReactNode }) {
  const initial = Object.fromEntries(FORM_FIELDS.map((field) => [field, company[field] ?? ""])) as FormValues
  const [values, setValues] = useState(initial)
  const [logoUrl, setLogoUrl] = useState(company.logoUrl ?? "")
  const [name, setName] = useState(company.name ?? "")
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const logoInput = useRef<HTMLInputElement>(null)
  const initialKey = JSON.stringify({ initial, logo: company.logoUrl ?? "", name: company.name ?? "" })
  const dirty = FORM_FIELDS.some((field) => values[field].trim() !== initial[field]) || logoUrl !== (company.logoUrl ?? "") || name.trim() !== (company.name ?? "")
  const editable = Boolean(onSave)
  const countries = useMemo(countryOptions, [])
  // The person's own zone comes first, as it's usually the company's too.
  const timeZones = useMemo(() => timeZoneOptions([Intl.DateTimeFormat().resolvedOptions().timeZone]), [])

  // Takes in changes saved elsewhere, as long as nothing is being typed here.
  useEffect(() => {
    if (dirty) return
    setValues(initial)
    setLogoUrl(company.logoUrl ?? "")
    setName(company.name ?? "")
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey])

  const set = (field: FormField) => (value: string) => setValues((current) => ({ ...current, [field]: value }))
  const id = (name: string) => `company-${name}-${company.id}`
  const row = (name: FormField, label: string, placeholder: string) => (
    <SettingsRow label={label} htmlFor={editable ? id(name) : undefined}>
      {editable
        ? <input id={id(name)} value={values[name]} onChange={(event) => set(name)(event.target.value)} placeholder={placeholder} className={settingsInputClass} />
        : <SettingsValue>{values[name]}</SettingsValue>}
    </SettingsRow>
  )

  async function chooseLogo(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      setLogoUrl(await uploadToCloudinary(file))
    } catch {
      toast.error("Couldn't upload that logo. Try another.")
    } finally {
      setUploading(false)
      if (logoInput.current) logoInput.current.value = ""
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!onSave) return
    const patch: CompanyDetailsPatch = {}
    for (const name of FORM_FIELDS) {
      const next = values[name].trim()
      if (next !== initial[name]) patch[name] = next
    }
    if (logoUrl !== (company.logoUrl ?? "")) patch.logoUrl = logoUrl
    if (name.trim() && name.trim() !== (company.name ?? "")) patch.name = name.trim()
    setSaving(true)
    try {
      await onSave(patch)
      toast.success("Saved")
    } catch {
      toast.error("Couldn't save the company details.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={(event) => void chooseLogo(event.target.files?.[0])} />
      <SettingsPicture
        square
        image={logoUrl}
        fallback={company.name || "C"}
        buttonLabel={editable ? (logoUrl ? "Edit logo" : "Add logo") : undefined}
        onPick={editable ? () => logoInput.current?.click() : undefined}
        busy={uploading}
      />

      <SettingsCardGroup id="company-settings-about" title="About">
        <SettingsRow label="Name" htmlFor={editable ? id("name") : undefined}>
          {editable
            ? <input id={id("name")} value={name} onChange={(event) => setName(event.target.value)} placeholder="Company name" className={settingsInputClass} />
            : <SettingsValue>{name}</SettingsValue>}
        </SettingsRow>
        <SettingsRow label="Description" htmlFor={editable ? id("description") : undefined} align="start">
          {editable
            ? <textarea id={id("description")} value={values.description} onChange={(event) => set("description")(event.target.value)} placeholder="What the company does" rows={3} className={cn(settingsInputClass, "h-auto resize-none py-2")} />
            : <p className="whitespace-pre-wrap py-2 text-foreground">{values.description || <span className="text-muted-foreground">Not set</span>}</p>}
        </SettingsRow>
      </SettingsCardGroup>

      <SettingsCardGroup id="company-settings-details" title="Details">
        {row("website", "Domain", "example.com")}
        {row("industry", "Industry", "Add industry")}
        <SettingsRow label="Country" htmlFor={editable ? id("country") : undefined}>
          {editable
            ? <Combobox id={id("country")} options={countries} value={values.country} onChange={set("country")} placeholder="Choose country" searchPlaceholder="Search countries" className={rowPickerClass} />
            : <SettingsValue>{countryName(values.country)}</SettingsValue>}
        </SettingsRow>
        {row("address", "Address", "Billing address")}
        <SettingsRow label="Size" htmlFor={editable ? id("companySize") : undefined}>
          {editable ? (
            <Select value={values.companySize} onValueChange={set("companySize")}>
              <SelectTrigger id={id("companySize")} className="h-10 w-full border-0 px-0 shadow-none focus-visible:ring-0"><SelectValue placeholder="Choose size" /></SelectTrigger>
              <SelectContent>{COMPANY_SIZES.map((size) => <SelectItem key={size} value={size}>{size} employees</SelectItem>)}</SelectContent>
            </Select>
          ) : <SettingsValue>{values.companySize ? `${values.companySize} employees` : ""}</SettingsValue>}
        </SettingsRow>
        <SettingsRow label="Time zone" htmlFor={editable ? id("timeZone") : undefined}>
          {editable
            ? <Combobox id={id("timeZone")} options={timeZones} value={values.timeZone} onChange={set("timeZone")} placeholder="Choose time zone" searchPlaceholder="Search time zones" className={rowPickerClass} />
            : <SettingsValue>{values.timeZone && timeZoneLabel(values.timeZone)}</SettingsValue>}
        </SettingsRow>
        {row("source", "Source", "Add source")}
        {row("linkedIn", "LinkedIn", "linkedin.com/company/")}
      </SettingsCardGroup>

      {extras}

      {editable && <SettingsSaveButton saving={saving || uploading} disabled={!dirty} />}
    </form>
  )
}

function CompanyAboutCard({ description, onSave }: { description?: string; onSave?: (patch: CompanyDetailsPatch) => Promise<void> }) {
  const [draft, setDraft] = useState(description ?? "")

  useEffect(() => setDraft(description ?? ""), [description])

  return (
    <ProfileCard title="About">
      {onSave ? (
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            const next = draft.trim()
            if (next !== (description ?? "")) void onSave({ description: next })
          }}
          placeholder="Add a description"
          className="min-h-28 resize-y rounded-md border border-input bg-background px-3 py-2 shadow-none focus-visible:ring-2"
          aria-label="Company description"
        />
      ) : (
        <p className="whitespace-pre-wrap text-foreground">
          {description || "No description yet."}
        </p>
      )}
    </ProfileCard>
  )
}

function CompanyTagsCard({ tags = [], onSave }: { tags?: string[]; onSave?: (patch: CompanyDetailsPatch) => Promise<void> }) {
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState("")

  function addTag() {
    const next = draft.trim()
    setDraft("")
    setAdding(false)
    if (!next || tags.includes(next) || !onSave) return
    void onSave({ tags: [...tags, next] })
  }

  return (
    <ProfileCard title="Tags">
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-foreground">
            {tag}
            {onSave && (
              <button
                type="button"
                onClick={() => void onSave({ tags: tags.filter((item) => item !== tag) })}
                aria-label={`Remove ${tag} tag`}
                className="text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        {onSave && (adding ? (
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                addTag()
              }
              if (event.key === "Escape") {
                setDraft("")
                setAdding(false)
              }
            }}
            onBlur={addTag}
            placeholder="Tag name"
            className="h-9 w-28 rounded-full bg-muted px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="New tag"
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="rounded-full bg-muted px-3 py-1.5 text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            + Add tag
          </button>
        ))}
        {!tags.length && !onSave && <span className="text-muted-foreground">No tags yet.</span>}
      </div>
    </ProfileCard>
  )
}

export function AboutSection({ singleColumn = false, formStyle = false }: { singleColumn?: boolean; formStyle?: boolean } = {}) {
  const { company, admin } = useCompanyPage()
  const { user } = useAuth()

  const profile = {
    id: company.id,
    name: company.name,
    logoUrl: company.logoUrl,
    industry: company.industry,
    location: company.location,
    address: company.address,
    website: company.website,
    description: company.description,
    companySize: company.companySize,
    timeZone: company.timeZone,
    country: company.country,
    source: company.source,
    linkedIn: company.linkedIn,
    tags: company.tags,
    primaryContactId: company.primaryContactId,
  }

  const about = <CompanyAboutCard description={company.description} onSave={admin?.onUpdateCompany} />
  const details = (
    <ProfileCard title="Details">
      <CompanyDetails company={profile} onSave={admin?.onUpdateCompany} hideTags hideDescription formStyle={singleColumn} />
    </ProfileCard>
  )
  const tags = <CompanyTagsCard tags={company.tags} onSave={admin?.onUpdateCompany} />
  const links = <CompanyLinks links={company.links} onSave={admin ? (next) => admin.onUpdateCompany({ links: next }) : undefined} />

  if (formStyle) {
    return (
      <div className="mt-5 w-full max-w-xl space-y-6 pb-10">
        <OrganisationSettings
          company={{ ...profile, name: company.name, logoUrl: company.logoUrl }}
          onSave={admin?.onUpdateCompany}
          extras={<>
            <div id="company-settings-tags"><OrganisationTags tags={company.tags} onSave={admin ? (next) => admin.onUpdateCompany({ tags: next }) : undefined} /></div>
            <div id="company-settings-links"><OrganisationLinks links={company.links} onSave={admin ? (next) => admin.onUpdateCompany({ links: next }) : undefined} /></div>
          </>}
        />
      </div>
    )
  }

  if (singleColumn) {
    return (
      <div className="mt-5 min-w-0 space-y-10">
        {admin?.profileSettings ? (
          // The client Home: the account card, then every other section as its own card.
          <>
            <div id="company-settings-account">
              {admin.profileSettings(
                // Everything else about the company sits in the Profile section, one card each.
                <SectionCards inner>
                  <div id="company-settings-details" className="rounded-3xl bg-muted/50 px-5 py-3">{details}</div>
                  <div id="company-settings-tags" className="rounded-3xl bg-muted/50 px-5 py-3">{tags}</div>
                  <div id="company-settings-links" className="rounded-3xl bg-muted/50 px-5 py-3">{links}</div>
                </SectionCards>,
              )}
            </div>
          </>
        ) : (
          <>
            <SettingsGroup id="company-settings-profile" title="Profile">
              <div id="company-settings-about">{about}</div>
              <div id="company-settings-details">{details}</div>
              <div id="company-settings-tags">{tags}</div>
              <div id="company-settings-links">{links}</div>
            </SettingsGroup>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="mt-5">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)]">
        <div className="min-w-0 space-y-6">{about}{tags}</div>
        {details}
      </div>
      <div className="mt-6">{links}</div>
    </div>
  )
}
