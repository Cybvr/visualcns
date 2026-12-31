"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronRight } from "lucide-react"

import { EmailNotificationControl } from "@/components/account/email-notification-control"
import { useAuth } from "@/components/auth-provider"
import { HomeHeading } from "@/components/company/home-overview"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { getOrganizations, type Organization } from "@/lib/organizations"
import { useCachedState } from "@/lib/page-cache"
import { tsToMillis } from "@/lib/timestamps"

type Usage = { total: number; totalTokens: number; activeUsers: number }

function modified(company: Organization) {
  return Math.max(tsToMillis(company.updatedAt), tsToMillis(company.createdAt))
}

function recentClients(companies: Organization[]) {
  const clients: Organization[] = []
  const seen = new Set<string>()
  for (const company of companies.filter((row) => !row.isOwner).sort((a, b) => modified(b) - modified(a))) {
    const key = company.name?.trim().toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    clients.push(company)
    if (clients.length === 4) break
  }
  return clients
}

const card = "min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6"

function CardTitle({ title, href, label }: { title: string; href: string; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2>{title}</h2>
      <Link href={href} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
        <span className="surface-caption">{label}</span><ArrowUpRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  )
}

function Clients() {
  const [companies, setCompanies, cached] = useCachedState<Organization[]>("organizations", [])
  const [loading, setLoading] = useState(!cached)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    getOrganizations()
      .then((rows) => { if (active) setCompanies(rows) })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [setCompanies])

  const clients = recentClients(companies)
  return (
    <section className={card}>
      <CardTitle title="Recent clients" href="/admin/companies" label="View all" />
      <div className="mt-3 divide-y divide-border">
        {loading && [1, 2, 3, 4].map((n) => <div key={n} className="py-4"><Skeleton className="h-11 w-full" /></div>)}
        {clients.map((client) => (
          <Link key={client.id} href={`/admin/companies/${encodeURIComponent(client.slug || client.id)}`} className="group flex min-w-0 items-center gap-3 py-4">
            <Avatar className="size-11 rounded-xl">
              <AvatarImage src={client.logoUrl} alt="" className="object-contain" />
              <AvatarFallback className="rounded-xl">{client.name.trim()[0].toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate group-hover:underline">{client.name}</div>
              <div className="truncate surface-caption text-muted-foreground">{client.industry || client.location || client.website}</div>
            </div>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground group-hover:text-foreground" />
          </Link>
        ))}
      </div>
      {failed && <p role="status" className="mt-4 text-muted-foreground">Couldn’t refresh clients.</p>}
      {!loading && !failed && !clients.length && <p className="mt-4 text-muted-foreground">No clients yet.</p>}
    </section>
  )
}

function AiUsage() {
  const { user } = useAuth()
  const [usage, setUsage] = useState<Usage | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    user.getIdToken()
      .then((token) => fetch("/api/admin/agent-insights", {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      }))
      .then(async (response) => {
        if (!response.ok) throw new Error("Usage unavailable")
        const { runs } = await response.json()
        if (!controller.signal.aborted) setUsage(runs)
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [user])

  return (
    <section className={card}>
      <CardTitle title="AI usage" href="/admin/gaia#usage" label="Details" />
      {failed ? <p className="mt-4 text-muted-foreground" role="status">Couldn’t load AI usage.</p> : !usage ? (
        <Skeleton className="mt-5 h-24 w-full" />
      ) : (
        <dl className="mt-5 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <dt className="surface-caption text-muted-foreground">Tokens used</dt>
            <dd className="text-3xl tracking-tight tabular-nums">{usage.totalTokens.toLocaleString()}</dd>
          </div>
          <div><dt className="surface-caption text-muted-foreground">Recorded runs</dt><dd>{usage.total.toLocaleString()}{usage.total === 500 && " (sample)"}</dd></div>
          <div><dt className="surface-caption text-muted-foreground">Active users</dt><dd>{usage.activeUsers.toLocaleString()}</dd></div>
        </dl>
      )}
    </section>
  )
}

export default function AdminOverview() {
  const { user, appUser, isAdmin } = useAuth()
  if (!user || !isAdmin) return null

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pt-9">
      <HomeHeading />
      <div className="grid gap-5 md:grid-cols-2">
        <Clients />
        <div className="grid min-w-0 gap-5">
          <AiUsage key={user.uid} />
          <section className={card}>
            <CardTitle title="Quick alerts" href="/admin/notifications" label="Adjust" />
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <span>New email</span>
              <EmailNotificationControl workspaceId={appUser?.companyId || user.uid} />
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
