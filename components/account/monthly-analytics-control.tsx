"use client"

import { useEffect, useState } from "react"
import { arrayRemove, arrayUnion, doc, updateDoc } from "firebase/firestore"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { Switch } from "@/components/ui/switch"
import { SettingsGroup } from "@/components/settings/settings-ui"
import { db } from "@/lib/firebase"

type Company = { id: string; name: string }

/** `card` shows it as a settings card: one row per company with its switch. */
export function MonthlyAnalyticsControl({ company, card = false }: { company?: Company; card?: boolean }) {
  const { user, appUser, isViewingAs } = useAuth()
  const [companies, setCompanies] = useState<Company[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (company || !user || isViewingAs) return
    let active = true
    setCompanies(null)
    setFailed(false)
    user.getIdToken()
      .then(token => fetch("/api/account/organizations", { headers: { Authorization: `Bearer ${token}` } }))
      .then(async response => {
        if (!response.ok) throw new Error()
        const data = await response.json()
        if (active) setCompanies(data.organizations)
      })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [company, user, isViewingAs])

  if (!user || !appUser?.role || user.uid !== appUser.uid || isViewingAs) return null
  const options = company ? [company] : companies
  const uid = user.uid
  async function save(id: string, enabled: boolean) {
    setSaving(true)
    try {
      await updateDoc(doc(db, "users", uid), {
        monthlyAnalyticsCompanyIds: enabled ? arrayUnion(id) : arrayRemove(id),
      })
    } catch {
      toast.error("Could not save notification settings.")
    } finally {
      setSaving(false)
    }
  }

  if (card) return (
    <SettingsGroup title="Email">
      {failed ? <p role="alert" className="px-4 py-4 text-sm max-md:text-[17px]">Could not load companies.</p>
        : !options ? <div className="m-4 h-8 animate-pulse rounded-md bg-muted" />
        : !options.length ? <p className="px-4 py-4 text-sm max-md:text-[17px] text-muted-foreground">No companies</p>
        : options.map(({ id, name }) => {
          const checked = appUser.monthlyAnalyticsCompanyIds?.includes(id) ?? false
          return <label key={id} className="flex min-h-14 items-center justify-between gap-4 px-4 text-sm max-md:text-[17px] text-foreground">
            <span className="min-w-0">
              <span className="block">Monthly analytics report</span>
              {!company && <span className="block truncate text-sm max-md:text-[17px] text-muted-foreground">{name}</span>}
            </span>
            <Switch aria-label={`Monthly analytics report for ${name}`} checked={checked}
              disabled={saving || (!checked && !user.email)} onCheckedChange={enabled => void save(id, enabled)} />
          </label>
        })}
    </SettingsGroup>
  )

  return <section className="border-b border-border py-5">
    <h2 className="text-sm max-md:text-[17px] font-medium">Monthly analytics report</h2>
    {failed ? <p role="alert">Could not load companies.</p>
      : !options ? <div className="mt-3 h-8 animate-pulse rounded-md bg-muted" />
      : !options.length ? <p className="mt-3 text-sm max-md:text-[17px]">No companies</p>
      : options.map(({ id, name }) => {
        const checked = appUser.monthlyAnalyticsCompanyIds?.includes(id) ?? false
        return <label key={id} className="flex min-h-11 items-center justify-between gap-4 text-sm max-md:text-[17px]">
          <span className="truncate">{name}</span>
          <Switch aria-label={`Monthly analytics report for ${name}`} checked={checked}
            disabled={saving || (!checked && !user.email)} onCheckedChange={enabled => void save(id, enabled)} />
        </label>
      })}
  </section>
}
