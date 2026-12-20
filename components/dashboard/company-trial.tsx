"use client"

import { useId, useState } from "react"
import { CalendarDays, Clock, Layers } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useSubscription } from "@/components/company/company-plan"
import { activeGrowthTier } from "@/components/company/plan-pricing"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { isPlanKey, planAccess, PLANS } from "@/lib/subscription"

export function CompanyTrial({ companyId }: { companyId: string }) {
  const { user } = useAuth()
  const dateId = useId()
  const billing = useSubscription(companyId)
  const [date, setDate] = useState("")
  const [saving, setSaving] = useState(false)
  const trialEnd = billing?.trialEndsAt?.toMillis()
  const endDate = date ? new Date(`${date}T23:59:59.999`).getTime() : NaN
  const canSave = Boolean(user) && !saving && endDate > Date.now()
  const access = planAccess(billing)
  const paid = access.state === "active" || access.state === "grace"
  const planName = activeGrowthTier(billing)?.name ?? (paid && isPlanKey(billing?.plan) ? PLANS[billing.plan].name : "Free")
  const trialLabel = trialEnd ? `${trialEnd <= Date.now() ? "Ended" : "Ends"} ${new Date(trialEnd).toLocaleDateString()}` : "—"

  async function saveEndDate() {
    if (!user || !canSave) return
    setSaving(true)
    try {
      const token = await user.getIdToken()
      const response = await fetch("/api/admin/company-trial", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, endDate }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not save the trial end date.")
      toast.success(`Trial access ends ${new Date(result.trialEndsAt).toLocaleDateString()}.`)
      setDate("")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the trial end date.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-0.5 overflow-hidden rounded-2xl">
      <div className="flex items-center gap-4 bg-muted px-4 py-3.5">
        <Layers className="size-5 shrink-0" aria-hidden="true" />
        <span>Plan</span>
        <span className="ml-auto text-muted-foreground">{billing === undefined ? "—" : planName}</span>
      </div>
      <div className="flex items-center gap-4 bg-muted px-4 py-3.5">
        <Clock className="size-5 shrink-0" aria-hidden="true" />
        <span>Trial</span>
        <span className="ml-auto text-muted-foreground">{trialLabel}</span>
      </div>
      <form className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-muted px-4 py-2" onSubmit={(event) => { event.preventDefault(); void saveEndDate() }}>
        <label htmlFor={dateId} className="flex flex-1 items-center gap-4 whitespace-nowrap">
          <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
          New end date
        </label>
        <Input id={dateId} type="date" className="w-auto bg-background" value={date} onChange={(event) => setDate(event.target.value)} required />
        <Button type="submit" disabled={!canSave}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </form>
    </div>
  )
}
