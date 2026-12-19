"use client"

import { useState, type ReactNode } from "react"
import { ArrowRight, Loader2, LogOut, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TabsList, TabsTrigger } from "@/components/ui/tabs"

/** Company greeting beside the visitor form. */
export function KioskHero({ companyName, logoUrl }: { companyName: string; logoUrl?: string }) {
  return (
    <header className="py-4">
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" className="mb-4 size-12 rounded-xl object-cover" />
        )}
        <p className="text-sm text-muted-foreground">Welcome to</p>
        <h1 className="text-3xl tracking-tight">{companyName}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Please sign in as a visitor</p>
    </header>
  )
}

export function KioskField({ icon, label, htmlFor, children }: { icon: ReactNode; label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}><span className="text-muted-foreground [&_svg]:size-4" aria-hidden="true">{icon}</span>{label}</Label>
      {children}
    </div>
  )
}

export function KioskSubmit({ busy = false, disabled = false }: { busy?: boolean; disabled?: boolean }) {
  return (
    <Button type="submit" size="lg" disabled={busy || disabled} className="mt-4 w-full">
      <span>Sign In</span>
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
    </Button>
  )
}

export type KioskTab = "sign-in" | "sign-out"

/** Sign In / Sign Out switch under the welcome block. The count is who's in now. */
export function KioskTabs({ count }: { count: number }) {
  return (
    <TabsList aria-label="Sign in or sign out">
      <TabsTrigger value="sign-in">Sign In</TabsTrigger>
      <TabsTrigger value="sign-out">Sign Out{count > 0 && <span className="text-xs text-muted-foreground">{count}</span>}</TabsTrigger>
    </TabsList>
  )
}

type OnSiteVisitor = { id: string; name: string; at?: number }

function timeIn(at?: number) {
  return at ? `In since ${new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "Signed in"
}

/**
 * Everyone signed in right now, like the gate book: find your name, tap it,
 * confirm. The confirm step stops people signing out the wrong person.
 */
export function KioskNameList({ visitors, onSignOut, busy = false }: { visitors: OnSiteVisitor[]; onSignOut: (id: string) => void; busy?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const words = search.trim().toLowerCase()
  const shown = words ? visitors.filter((visitor) => visitor.name.toLowerCase().includes(words)) : visitors

  if (!visitors.length) {
    return <p className="py-4 text-sm text-muted-foreground">Nobody is signed in right now.</p>
  }

  return (
    <div>
      <p className="text-sm text-muted-foreground">Find your name and tap it to sign out.</p>
      {visitors.length > 6 && (
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your name" aria-label="Search your name" className="pl-9" />
        </div>
      )}
      <ul className="mt-3 space-y-2.5">
        {shown.map((visitor) => (
          <li key={visitor.id}>
            {picked === visitor.id ? (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">Sign out {visitor.name}?</p>
                  <p className="text-xs text-muted-foreground">{timeIn(visitor.at)}</p>
                </div>
                <Button type="button" variant="ghost" onClick={() => setPicked(null)}>Cancel</Button>
                <Button type="button" onClick={() => onSignOut(visitor.id)} disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : "Yes"}
                </Button>
              </div>
            ) : (
              <Button type="button" variant="outline" onClick={() => setPicked(visitor.id)} className="h-auto w-full gap-3 rounded-lg px-3 py-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-background" aria-hidden="true">{visitor.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate">{visitor.name}</span>
                  <span className="block text-xs text-muted-foreground">{timeIn(visitor.at)}</span>
                </span>
                <LogOut className="text-muted-foreground" aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
        {!shown.length && <li className="py-4 text-sm text-muted-foreground">No one by that name. Check the spelling.</li>}
      </ul>
    </div>
  )
}
