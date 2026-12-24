"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { ExaLogo, FirecrawlLogo, OpenAILogo, ParallelLogo } from "@/components/brand/integration-logos"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { OWN_TOOL_KEYS, OWN_TOOLS, type OwnKeysStatus, type OwnTool } from "@/lib/own-keys"

const LOGOS = { openai: OpenAILogo, exa: ExaLogo, firecrawl: FirecrawlLogo, parallel: ParallelLogo }

/** The company's own OpenAI, Exa, Firecrawl and Parallel accounts, for Enterprise plans. */
export function OwnKeysPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const [status, setStatus] = useState<OwnKeysStatus | null>(null)
  const [loadError, setLoadError] = useState("")
  const [adding, setAdding] = useState<OwnTool | null>(null)
  const [removing, setRemoving] = useState<OwnTool | null>(null)
  const [key, setKey] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const call = useCallback(async (body?: Record<string, unknown>) => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(`/api/own-keys${body ? "" : `?companyId=${encodeURIComponent(company.id)}`}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify({ ...body, companyId: company.id }) : undefined,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.")
    return data
  }, [company.id, user])

  const load = useCallback(async () => {
    setLoadError("")
    try {
      setStatus(await call())
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "Couldn't check your accounts.")
    }
  }, [call])

  useEffect(() => { void load() }, [load])

  function open(tool: OwnTool) {
    setKey("")
    setError("")
    setAdding(tool)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!adding || busy) return
    setBusy(true)
    setError("")
    try {
      await call({ action: "save", tool: adding, key })
      toast.success(`${OWN_TOOLS[adding].name} connected.`)
      setAdding(null)
      setKey("")
      await load()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save the key.")
    }
    setBusy(false)
  }

  async function remove() {
    if (!removing) return
    setBusy(true)
    try {
      await call({ action: "remove", tool: removing })
      toast.success(`${OWN_TOOLS[removing].name} disconnected.`)
      setRemoving(null)
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't disconnect.")
    }
    setBusy(false)
  }

  if (loadError) return <PluginError slot="openai" error={loadError} onRetry={() => void load()} />
  if (!status) return <>{OWN_TOOL_KEYS.map((tool) => <PluginLoading key={tool} slot={tool} />)}</>

  return (
    <>
      {OWN_TOOL_KEYS.map((tool) => {
        const Logo = LOGOS[tool]
        const { name, detail } = OWN_TOOLS[tool]
        const ending = status.saved[tool]
        return (
          <PluginRow
            key={tool}
            slot={tool}
            icon={<Logo className="size-5" />}
            iconClassName="border border-border bg-white"
            name={name}
            detail={!ending ? detail : status.enterprise ? `Key ending in ${ending}` : "Not in use. It needs an Enterprise plan."}
            status={ending ? { label: status.enterprise ? "On" : "Off", ok: status.enterprise } : undefined}
            busy={busy}
            action={ending ? undefined
              : !status.enterprise ? <Button asChild variant="outline" className="h-10 rounded-full px-5 text-sm font-semibold"><Link href="/enterprise#plans" aria-label={`${name} is on Enterprise plans. See plans`}>Enterprise</Link></Button>
              : status.canManage ? <ConnectButton busy={busy} onClick={() => open(tool)} /> : undefined}
            menu={ending && status.canManage ? <>
              {status.enterprise && <DropdownMenuItem onSelect={() => open(tool)}>Change key</DropdownMenuItem>}
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(tool)}>Disconnect</DropdownMenuItem>
            </> : undefined}
          />
        )
      })}

      <Dialog open={Boolean(adding)} onOpenChange={(next) => { if (!next && !busy) { setAdding(null); setKey("") } }}>
        <DialogContent>
          {adding && (
            <form onSubmit={save} className="grid gap-5">
              <DialogHeader>
                <DialogTitle>Connect {OWN_TOOLS[adding].name}</DialogTitle>
                <DialogDescription>
                  Make a key in your <a href={OWN_TOOLS[adding].keyPage} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{OWN_TOOLS[adding].name} account</a> and paste it here. {OWN_TOOLS[adding].name} bills you for what Gaia uses.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="own-key">Key</Label>
                <Input id="own-key" type="password" autoComplete="off" spellCheck={false} required value={key} onChange={(event) => setKey(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? "own-key-error" : undefined} />
                {error && <p id="own-key-error" role="alert" className="text-sm text-destructive">{error}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={() => { setAdding(null); setKey("") }}>Cancel</Button>
                <Button type="submit" disabled={busy || !key.trim()}>{busy ? "Checking the key…" : "Connect"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <DisconnectDialog name={removing ? OWN_TOOLS[removing].name : ""} open={Boolean(removing)} busy={busy} onOpenChange={(next) => { if (!next) setRemoving(null) }} onConfirm={() => void remove()}>
        The key is deleted from VisualCNS. {removing ? OWN_TOOLS[removing].without : ""}
      </DisconnectDialog>
    </>
  )
}
