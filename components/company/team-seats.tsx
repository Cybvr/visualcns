"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, UserPlus, X } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { MobileDataCard } from "@/components/dashboard/mobile-data-card"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import type { PlanKey } from "@/lib/subscription"

/**
 * A company's team seats: its people plus outstanding legacy invites, capped by
 * the Visitor Sign-in plan. Staff and agency admins can add and remove people.
 */

export type TeamMember = { id: string; name: string; email: string; role: string; companyRole: "admin" | "member"; roleLocked: boolean }

export type TeamSeatInfo = {
  canEditRoles: boolean
  members: TeamMember[]
  staff: { id: string; name: string; email: string }[]
  pending: { id: string; email: string }[]
  seats: number
  /** null means no limit. */
  limit: number | null
  plan: PlanKey | null
}

export function useTeamSeats(companyId: string, enabled = true) {
  const { user } = useAuth()
  const [info, setInfo] = useState<TeamSeatInfo | null>(null)

  const [loadError, setLoadError] = useState(false)

  const call = useCallback(async (method: "GET" | "POST" | "PATCH" | "DELETE", body?: Record<string, string>) => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(method === "GET" ? `/api/visitors/staff?companyId=${encodeURIComponent(companyId)}` : "/api/visitors/staff", {
      method,
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify({ companyId, ...body }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.")
    return data as Record<string, unknown>
  }, [companyId, user])

  const reload = useCallback(async () => {
    try {
      setLoadError(false)
      setInfo(await call("GET") as unknown as TeamSeatInfo)
    } catch {
      setLoadError(true)
      setInfo(null)
    }
  }, [call])

  useEffect(() => {
    if (enabled && user && companyId) void reload()
  }, [enabled, user, companyId, reload])

  const removePerson = useCallback(async (userId: string) => {
    await call("DELETE", { userId })
    await reload()
  }, [call, reload])

  return { info, loadError, reload, call, removePerson }
}

/** Add team members directly and resolve outstanding invitations. */
export function TeamMembersPanel({ info, call, onChange }: {
  info: TeamSeatInfo
  call: (method: "GET" | "POST" | "PATCH" | "DELETE", body?: Record<string, string>) => Promise<Record<string, unknown>>
  onChange: () => void
}) {
  const [queued, setQueued] = useState<string[]>([])
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const emailInput = useRef<HTMLInputElement>(null)
  const full = info.limit !== null && info.seats >= info.limit

  function collectEmails() {
    const address = email.trim().toLowerCase()
    if (!address) return queued
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !emailInput.current?.checkValidity()) {
      setError("Enter a valid email address.")
      emailInput.current?.focus()
      return null
    }
    const addresses = queued.includes(address) ? queued : [...queued, address]
    setQueued(addresses)
    setEmail("")
    setError("")
    return addresses
  }

  async function addMembers() {
    if (busy) return
    const addresses = collectEmails()
    if (!addresses?.length) return
    setBusy("add")
    setError("")
    const added = new Set<string>()
    const errors: string[] = []
    for (const address of addresses) {
      try {
        await call("POST", { email: address })
        added.add(address)
      } catch (reason) {
        errors.push(`${address}: ${reason instanceof Error ? reason.message : "Could not add this member."}`)
      }
    }
    setQueued(addresses.filter((address) => !added.has(address)))
    setError(errors.join(" "))
    setBusy("")
    if (added.size) {
      toast.success(added.size === 1 ? "Team member added." : `${added.size} team members added.`)
      onChange()
    }
  }

  async function cancel(inviteId: string) {
    setBusy(inviteId)
    try {
      await call("DELETE", { inviteId })
      onChange()
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Couldn't cancel the invite. Try again.")
    } finally {
      setBusy("")
    }
  }

  function preparePending(address: string) {
    setQueued((current) => [...new Set([...current, address.toLowerCase()])])
    emailInput.current?.focus()
  }

  return (
    <div className="mt-3 space-y-3">
      <form onSubmit={(event) => { event.preventDefault(); void addMembers() }} className="flex flex-col gap-2 sm:flex-row">
        <div className="flex min-h-9 flex-1 flex-wrap items-center gap-1.5 border-b border-input py-1 focus-within:border-ring">
          {queued.map((address) => (
            <span key={address} className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs">
              <span className="truncate">{address}</span>
              <button type="button" aria-label={`Remove ${address}`} disabled={Boolean(busy)} onClick={() => {
                setQueued((current) => current.filter((item) => item !== address))
                setError("")
                emailInput.current?.focus()
              }}>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          <input ref={emailInput} type="email" value={email} onChange={(event) => { setEmail(event.target.value); setError("") }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault()
                collectEmails()
              }
            }}
            placeholder="Email address" aria-label="Team member email" disabled={Boolean(busy)} className="min-w-32 flex-1 bg-transparent px-1 text-sm outline-none" />
        </div>
        <Button type="submit" size="sm" className="h-9 shrink-0" disabled={Boolean(busy) || (!queued.length && !email.trim())}>
          {busy === "add" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <UserPlus className="size-4" aria-hidden="true" />}
          Add
        </Button>
      </form>
      {full && !error && <p className="text-xs text-muted-foreground">{info.pending.length ? `You've used all ${info.limit} seats. You can still add someone who already has a pending invite.` : `You've used all ${info.limit} seats. Upgrade your plan to add more people.`}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {info.pending.length > 0 && (
        <div className="space-y-2">
          {info.pending.map((pending) => (
            <MobileDataCard
              key={pending.id}
              surface="muted"
              icon={<UserPlus className="size-5 text-muted-foreground" aria-hidden="true" />}
              title={pending.email}
              subtitle="Pending invite · add directly or cancel"
              trailing={<Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => preparePending(pending.email)}>Add now</Button>}
              menuLabel={`Actions for ${pending.email}`}
              actions={{
                noun: "invite",
                name: pending.email,
                extra: (
                  <DropdownMenuItem disabled={Boolean(busy)} onSelect={() => void cancel(pending.id)}>
                    {busy === pending.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
                    Cancel invite
                  </DropdownMenuItem>
                ),
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
