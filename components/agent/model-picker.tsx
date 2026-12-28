"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Check, ChevronDown, ChevronRight } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { useAuth } from "@/components/auth-provider"
import { MY_AI_LOGOS } from "@/components/brand/integration-logos"
import { useCompanyPage } from "@/components/company/company-page-context"
import { BottomSheet } from "@/components/ui/bottom-sheet"
import { MY_AI_CHANGED, MY_AI_KEYS, MY_AIS, type MyAi, type MyAiStatus } from "@/lib/my-ai"
import { cn } from "@/lib/utils"

const ROW = "flex min-h-16 w-full items-center gap-3.5 border-t border-border px-1 py-2.5 text-left outline-none first:border-t-0 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
const LOGO = "grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-white text-black"

/** The button in Gaia's message box that shows the AI this person's chats run on, and the list to change it. */
export function ModelPicker({ disabled }: { disabled?: boolean }) {
  const { company, sectionHref } = useCompanyPage()
  const agent = useOptionalAgent()
  const { user } = useAuth()
  const [status, setStatus] = useState<MyAiStatus | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const request = useCallback(async (body?: Record<string, unknown>) => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(`/api/my-ai${body ? "" : `?companyId=${encodeURIComponent(company.id)}`}`, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify({ ...body, companyId: company.id }) : undefined,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.")
    return data
  }, [company.id, user])

  const load = useCallback(async () => {
    setFailed(false)
    try {
      setStatus(await request())
    } catch {
      setFailed(true)
    }
  }, [request])

  useEffect(() => {
    if (!user) return
    void load()
    // Plugins, or another Gaia on the page, can change it too.
    const changed = () => void load()
    window.addEventListener(MY_AI_CHANGED, changed)
    return () => window.removeEventListener(MY_AI_CHANGED, changed)
  }, [load, user])

  async function choose(ai: MyAi | "") {
    if (ai !== status?.using) {
      setBusy(true)
      try {
        await request({ action: "use", ai })
        setStatus((current) => current && { ...current, using: ai })
        window.dispatchEvent(new Event(MY_AI_CHANGED))
      } catch (caught) {
        toast.error(caught instanceof Error ? caught.message : "Couldn't change the model.")
        setBusy(false)
        return
      }
      setBusy(false)
    }
    setOpen(false)
  }

  const using = status?.allowed ? status.using : ""
  const label = !status ? "Model" : using ? status.models[using] : "Gaia"
  const UsingLogo = using ? MY_AI_LOGOS[using] : GaiaMark

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={status ? `Model: ${label}. Change` : "Select a model"}
        onClick={() => { setOpen(true); if (!status) void load() }}
        className="flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-muted px-2.5 text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 max-md:h-9 max-md:px-3"
      >
        <UsingLogo className={cn("size-4 shrink-0", using === "openai" && "dark:invert")} />
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      <BottomSheet open={open} onOpenChange={setOpen} title="Select a model">
        {failed ? (
          <p role="alert" className="px-1 pb-2">Couldn&apos;t load the models. <button type="button" className="underline underline-offset-4" onClick={() => void load()}>Try again</button></p>
        ) : !status ? (
          <p className="px-1 pb-2 text-muted-foreground">Loading…</p>
        ) : (
          <div>
            <button type="button" className={ROW} disabled={busy} aria-current={!using || undefined} onClick={() => void choose("")}>
              <span className={LOGO}><GaiaMark className="size-5" /></span>
              <Words name="Gaia" detail="Included in your plan" />
              {!using && <Check className="size-5 shrink-0" aria-hidden="true" />}
            </button>
            {status.allowed ? MY_AI_KEYS.map((ai) => {
              const Logo = MY_AI_LOGOS[ai]
              const logo = <span className={LOGO}><Logo className="size-5" /></span>
              return status.saved[ai] ? (
                <button key={ai} type="button" className={ROW} disabled={busy} aria-current={using === ai || undefined} onClick={() => void choose(ai)}>
                  {logo}
                  <Words name={MY_AIS[ai].name} detail={status.models[ai]} />
                  {using === ai && <Check className="size-5 shrink-0" aria-hidden="true" />}
                </button>
              ) : (
                // Plugins opens its key box, then brings the person back to this chat.
                <Link key={ai} className={ROW} href={sectionHref("plugins", { plugin: ai, from: agent?.open ? "gaia-panel" : "gaia" })} onNavigate={() => { setOpen(false); agent?.setOpen(false) }}>
                  {logo}
                  <Words name={MY_AIS[ai].name} detail="Not connected" />
                  <span className="flex shrink-0 items-center gap-1 text-muted-foreground">Connect <ChevronRight className="size-4" aria-hidden="true" /></span>
                </Link>
              )
            }) : <p className="border-t border-border px-1 pt-3 text-muted-foreground">Your company has turned off using your own AI.</p>}
          </div>
        )}
      </BottomSheet>
    </>
  )
}

function Words({ name, detail }: { name: string; detail: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-foreground">{name}</span>
      <span className="block truncate surface-caption text-muted-foreground">{detail}</span>
    </span>
  )
}
