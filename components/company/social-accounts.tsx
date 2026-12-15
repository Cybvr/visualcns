"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useSocialRequest } from "@/lib/social-client"

/** The platform SocialAPI key, set once in Platform settings. Saving it also turns on live alerts. */
export function SocialApiSettings() {
  const request = useSocialRequest()
  const [status, setStatus] = useState<{ configured: boolean; webhook: boolean; callbackUrl: string } | null>(null)
  const [apiKey, setApiKey] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    request<{ configured: boolean; webhook: boolean; callbackUrl: string }>("setup").then(setStatus).catch(() => setStatus(null))
  }, [request])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!apiKey.trim()) return
    setSaving(true)
    try {
      const result = await request<{ webhook: boolean; webhookError?: string }>("setup", { method: "POST", body: { apiKey } })
      if (result.webhook) toast.success("Social accounts are on.")
      else toast.warning(`Key saved, but live alerts aren't on yet${result.webhookError ? `: ${result.webhookError}` : "."}`)
      setApiKey("")
      setStatus((current) => (current ? { ...current, configured: true, webhook: result.webhook } : current))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save the key.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {status?.configured ? "Clients can connect their accounts from Plugins. Paste a new key to replace it." : "Add your SocialAPI key so clients can connect their accounts."}{" "}
        In the SocialAPI dashboard, allow the callback address <code className="break-all text-foreground">{status?.callbackUrl || "/api/social/callback"}</code>.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="social-api-key">SocialAPI key</Label>
        <Input id="social-api-key" type="password" autoComplete="off" placeholder={status?.configured ? "Saved" : "sapi_key_…"} value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
      </div>
      <Button type="submit" size="sm" disabled={saving || !apiKey.trim()}>
        {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        Save key
      </Button>
    </form>
  )
}
