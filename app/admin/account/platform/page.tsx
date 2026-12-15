"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { AccountNav } from "@/components/account/account-nav"
import { SocialApiSettings } from "@/components/company/social-accounts"
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-page-skeleton"
import { ImageDropzone } from "@/components/image-dropzone"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { getPlatformSettings } from "@/lib/platform-settings"
import { PAYMENT_TERM_OPTIONS } from "@/lib/billing"
import { getBusinessProfile, updatePlatformBusinessSettings } from "@/lib/business-profile"

const EMPTY = {
  name: "", logoUrl: "", primaryColor: "", accentColor: "", subdomain: "", senderEmail: "",
  address: "", email: "", phone: "", website: "", taxNumber: "",
  invoicePaymentTermsDays: "14", invoiceNotes: "", invoicePaymentInstructions: "",
  ngaiStyle: "",
}

export default function PlatformSettingsPage() {
  const { isAdmin, loading: authLoading } = useAuth()
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (authLoading || !isAdmin) return
    let active = true
    Promise.all([getPlatformSettings(), getBusinessProfile()])
      .then(([settings, profile]) => {
        if (!active) return
        setForm({
          name: settings?.name || profile.name || "",
          logoUrl: settings?.logoUrl || profile.logoUrl || "",
          primaryColor: settings?.primaryColor || "",
          accentColor: settings?.accentColor || "",
          subdomain: settings?.subdomain || "",
          senderEmail: settings?.senderEmail || "",
          address: profile.address || "",
          email: profile.email || "",
          phone: profile.phone || "",
          website: profile.website || "",
          taxNumber: profile.taxNumber || "",
          invoicePaymentTermsDays: String(profile.invoicePaymentTermsDays ?? 14),
          invoiceNotes: profile.invoiceNotes || "",
          invoicePaymentInstructions: profile.invoicePaymentInstructions || "",
          ngaiStyle: profile.ngaiStyle || "",
        })
      })
      .catch((error) => {
        console.error("Could not load platform settings:", error)
        if (active) setMessage("Could not load platform settings.")
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [authLoading, isAdmin])

  function set(field: keyof typeof EMPTY, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setMessage("")
  }

  async function save() {
    if (saving) return
    if (!form.name.trim()) { setMessage("Enter a platform name."); return }
    setSaving(true)
    setMessage("")
    const subdomain = form.subdomain.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "")
    try {
      await updatePlatformBusinessSettings({
        name: form.name.trim(), logoUrl: form.logoUrl, primaryColor: form.primaryColor,
        accentColor: form.accentColor, subdomain, senderEmail: form.senderEmail.trim(),
      }, {
        name: form.name.trim(), logoUrl: form.logoUrl,
        address: form.address.trim(), email: form.email.trim(), phone: form.phone.trim(),
        website: form.website.trim(), taxNumber: form.taxNumber.trim(),
        invoicePaymentTermsDays: Number(form.invoicePaymentTermsDays),
        invoiceNotes: form.invoiceNotes.trim(),
        invoicePaymentInstructions: form.invoicePaymentInstructions.trim(),
        ngaiStyle: form.ngaiStyle.trim(),
      })
      setForm((current) => ({ ...current, subdomain }))
      setMessage("Platform settings saved.")
    } catch (error) {
      console.error("Could not save platform settings:", error)
      setMessage("Could not save platform settings.")
    } finally {
      setSaving(false)
    }
  }

  if (!authLoading && !isAdmin) return null

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-9 sm:px-6">
      <AccountNav />
      <header className="mt-7"><h1 className="text-lg font-semibold">Platform settings</h1></header>
      {loading ? <DashboardPageSkeleton variant="form" rows={6} /> : (
        <div className="mt-6 space-y-8">
          <section className="space-y-5">
            <ImageDropzone compact label="Platform logo" value={form.logoUrl} onChange={(url) => set("logoUrl", url)} />
            <div className="space-y-1.5"><Label htmlFor="platform-name">Platform name</Label><Input id="platform-name" value={form.name} onChange={(event) => set("name", event.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="platform-sender">Sender email</Label><Input id="platform-sender" type="email" value={form.senderEmail} onChange={(event) => set("senderEmail", event.target.value)} placeholder="hello@example.com" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="platform-primary">Primary color</Label><Input id="platform-primary" value={form.primaryColor} onChange={(event) => set("primaryColor", event.target.value)} placeholder="#111111" /></div>
              <div className="space-y-1.5"><Label htmlFor="platform-accent">Accent color</Label><Input id="platform-accent" value={form.accentColor} onChange={(event) => set("accentColor", event.target.value)} placeholder="#ff5a36" /></div>
            </div>
          </section>

          <section className="space-y-5 border-t border-border pt-6">
            <div><h2 className="font-medium">Business details</h2></div>
            <div className="space-y-1.5"><Label htmlFor="platform-address">Company address</Label><Textarea id="platform-address" rows={2} value={form.address} onChange={(event) => set("address", event.target.value)} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="platform-email">Business email</Label><Input id="platform-email" type="email" value={form.email} onChange={(event) => set("email", event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="platform-phone">Phone</Label><Input id="platform-phone" type="tel" value={form.phone} onChange={(event) => set("phone", event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="platform-website">Website</Label><Input id="platform-website" value={form.website} onChange={(event) => set("website", event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="platform-tax">Tax / registration number</Label><Input id="platform-tax" value={form.taxNumber} onChange={(event) => set("taxNumber", event.target.value)} /></div>
            </div>
          </section>

          <section className="space-y-5 border-t border-border pt-6">
            <div><h2 className="font-medium">Document defaults</h2></div>
            <div className="space-y-1.5">
              <Label htmlFor="platform-invoice-terms">Invoice payment terms</Label>
              <Select value={form.invoicePaymentTermsDays} onValueChange={(value) => set("invoicePaymentTermsDays", value)}>
                <SelectTrigger id="platform-invoice-terms"><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_TERM_OPTIONS.map((option) => <SelectItem key={option.days} value={String(option.days)}>{option.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="platform-invoice-notes">Invoice note</Label><Textarea id="platform-invoice-notes" rows={3} value={form.invoiceNotes} onChange={(event) => set("invoiceNotes", event.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="platform-invoice-payment">Invoice payment instructions</Label><Textarea id="platform-invoice-payment" rows={3} value={form.invoicePaymentInstructions} onChange={(event) => set("invoicePaymentInstructions", event.target.value)} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="platform-ngai-style">How Ngai should write</Label>
              <Textarea id="platform-ngai-style" rows={5} value={form.ngaiStyle} onChange={(event) => set("ngaiStyle", event.target.value)} placeholder={"Warm but direct. British spelling.\nSign off emails with \"Best, the VisualCNS team\".\nKeep documents short, with clear headings."} />
            </div>
          </section>

          <div className="flex items-center gap-3"><Button onClick={() => void save()} disabled={saving}>{saving && <Loader2 className="mr-2 size-4 animate-spin" />}Save</Button>{message && <span className="text-sm text-muted-foreground" role="status">{message}</span>}</div>

          <section className="space-y-5 border-t border-border pt-6">
            <div><h2 className="font-medium">Social accounts</h2><p className="text-sm text-muted-foreground">One key for every client.</p></div>
            <SocialApiSettings />
          </section>
        </div>
      )}
    </main>
  )
}
