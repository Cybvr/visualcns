"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { MY_AI_LOGOS } from "@/components/brand/integration-logos"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { isMyAi, MY_AI_CHANGED, MY_AI_KEYS, MY_AIS, type MyAi, type MyAiStatus } from "@/lib/my-ai"

/** The signed-in person's own AI for their Gaia chats. Unlike the other plugins, it isn't shared with the company. */
export function MyAiPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const [status, setStatus] = useState<MyAiStatus | null>(null)
  const [loadError, setLoadError] = useState("")
  const [adding, setAdding] = useState<MyAi | null>(null)
  const [removing, setRemoving] = useState<MyAi | null>(null)
  const [key, setKey] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  const agent = useOptionalAgent()
  // Gaia's model list sends people here with the AI they picked, to connect it and go back.
  const params = useSearchParams()
  const from = params.get("from")
  const fromGaia = from === "gaia" || from === "gaia-panel"
  const picked = fromGaia ? params.get("plugin") : null
  const opened = useRef("")

  const call = useCallback(async (body?: Record<string, unknown>) => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(`/api/my-ai${body ? "" : `?companyId=${encodeURIComponent(company.id)}`}`, {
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
      setLoadError(caught instanceof Error ? caught.message : "Couldn't check your AI accounts.")
    }
  }, [call])

  useEffect(() => { void load() }, [load])

  function open(ai: MyAi) {
    setKey("")
    setError("")
    setAdding(ai)
  }

  useEffect(() => {
    if (!picked) opened.current = ""
    if (!status || !isMyAi(picked) || opened.current === picked) return
    opened.current = picked
    if (status.allowed && !status.saved[picked]) open(picked)
  }, [picked, status])

  /** Makes a change, says so, and reads the result back. */
  async function change(body: Record<string, unknown>, done: string) {
    setBusy(true)
    try {
      await call(body)
      window.dispatchEvent(new Event(MY_AI_CHANGED))
      toast.success(done)
      setRemoving(null)
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save that.")
    }
    setBusy(false)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!adding || busy) return
    setBusy(true)
    setError("")
    try {
      await call({ action: "save", ai: adding, key })
      toast.success(`Your Gaia chats now run on ${MY_AIS[adding].name}.`)
      window.dispatchEvent(new Event(MY_AI_CHANGED))
      setAdding(null)
      setKey("")
      if (fromGaia && adding === picked) {
        router.back()
        if (from === "gaia-panel") agent?.setOpen(true)
        return
      }
      await load()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save the key.")
    }
    setBusy(false)
  }

  if (loadError) return <PluginError slot="openai" error={loadError} onRetry={() => void load()} />
  if (!status) return <>{MY_AI_KEYS.map((ai) => <PluginLoading key={ai} slot={ai} />)}</>

  return (
    <>
      {MY_AI_KEYS.map((ai) => {
        const Logo = MY_AI_LOGOS[ai]
        const { name } = MY_AIS[ai]
        const ending = status.saved[ai]
        const inUse = status.allowed && status.using === ai
        return (
          <PluginRow
            key={ai}
            slot={ai}
            icon={<Logo className="size-5" />}
            iconClassName="border border-border bg-white"
            name={name}
            detail={!status.allowed ? "Your company has turned this off" : ending ? `Key ending in ${ending}` : `Use your own ${name} account for your Gaia chats`}
            status={ending ? { label: inUse ? "In use" : "Not in use", ok: inUse } : undefined}
            busy={busy}
            action={!status.allowed || inUse ? undefined
              : ending ? <ConnectButton busy={busy} onClick={() => void change({ action: "use", ai }, `Your Gaia chats now run on ${name}.`)}>Use</ConnectButton>
              : <ConnectButton busy={busy} onClick={() => open(ai)} />}
            menu={ending ? <>
              {inUse && <DropdownMenuItem onSelect={() => void change({ action: "use", ai: "" }, "Your Gaia chats are back on VisualCNS's AI.")}>Stop using</DropdownMenuItem>}
              {status.allowed && <DropdownMenuItem onSelect={() => open(ai)}>Change key</DropdownMenuItem>}
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(ai)}>Disconnect</DropdownMenuItem>
            </> : undefined}
          />
        )
      })}

      {status.canManage && (
        <div className="flex items-center justify-between gap-4 rounded-3xl border border-border bg-card px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <Label htmlFor="allow-own-ai">Let your team use their own AI</Label>
            <p id="allow-own-ai-help" className="mt-0.5 surface-caption">When someone does, the company information in their Gaia chats goes to their own OpenAI, Claude, Gemini, DeepSeek or Muse account.</p>
          </div>
          <Switch id="allow-own-ai" aria-describedby="allow-own-ai-help" checked={status.allowed} disabled={busy}
            onCheckedChange={(allowed) => void change({ action: "allow", allowed }, allowed ? "Your team can use their own AI." : "Everyone's Gaia chats now run on VisualCNS's AI.")} />
        </div>
      )}

      <Dialog open={Boolean(adding)} onOpenChange={(next) => { if (!next && !busy) { setAdding(null); setKey("") } }}>
        <DialogContent>
          {adding && (
            <form onSubmit={save} className="grid gap-5">
              <DialogHeader>
                <DialogTitle>Connect {MY_AIS[adding].name}</DialogTitle>
                <DialogDescription>
                  Make a key in your <a href={MY_AIS[adding].keyPage} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{MY_AIS[adding].name} account</a> and paste it here. It only changes your own Gaia chats, and {MY_AIS[adding].name} bills you for them.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="my-ai-key">Key</Label>
                <Input id="my-ai-key" type="password" autoComplete="off" spellCheck={false} required value={key} onChange={(event) => setKey(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? "my-ai-key-error" : undefined} />
                {error && <p id="my-ai-key-error" role="alert" className="text-destructive">{error}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={() => { setAdding(null); setKey("") }}>Cancel</Button>
                <Button type="submit" disabled={busy || !key.trim()}>{busy ? "Checking the key…" : "Connect"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <DisconnectDialog name={removing ? MY_AIS[removing].name : ""} open={Boolean(removing)} busy={busy} onOpenChange={(next) => { if (!next) setRemoving(null) }} onConfirm={() => { if (removing) void change({ action: "remove", ai: removing }, `${MY_AIS[removing].name} disconnected.`) }}>
        The key is deleted from VisualCNS.{removing && status.using === removing ? " Your Gaia chats go back to VisualCNS's AI." : ""}
      </DisconnectDialog>
    </>
  )
}
