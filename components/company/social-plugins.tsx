"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { GoogleBusinessLogo } from "@/components/company/google-business-logo"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { SocialIcon } from "@/components/company/social-icon"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { platformLabel, type GoogleLocationChoice, type SocialAccount } from "@/lib/social"
import { useSocialAccounts, useSocialRequest } from "@/lib/social-client"

/** Always offered, in this order. An account already connected on any other platform still gets a row. */
const PLATFORMS = ["google", "instagram", "facebook", "linkedin", "twitter"]

/** What each one does, shown until it's connected. */
const DESCRIPTIONS: Record<string, string> = {
  google: "Manage your listing and reviews",
  instagram: "Post and track your followers",
  facebook: "Post and see how your page is doing",
  linkedin: "Post and see your page stats",
  twitter: "Post and track your followers",
}

/** What the sign-in sent back, in ?social= on the return address. "choose" shows the choice instead. */
const RETURN_ERRORS: Record<string, string> = {
  cancelled: "Connecting was cancelled.",
  expired: "That sign-in took too long. Try again.",
  error: "Couldn't connect that account. Try again.",
}

/** Connects the company's Google listing (Marketing > Business) and its social accounts (Marketing > Social). */
export function SocialPlugins() {
  const { company, sectionHref } = useCompanyPage()
  const { info, error, loading, reload, request } = useSocialAccounts(company.id)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<SocialAccount | null>(null)
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const result = searchParams.get("social") || ""
  const pending = searchParams.get("connection") || ""

  function clearParams(...keys: string[]) {
    const params = new URLSearchParams(searchParams.toString())
    keys.forEach((key) => params.delete(key))
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  useEffect(() => {
    if (!result) return
    const reason = searchParams.get("social_reason")
    if (result === "connected") toast.success("Account connected.")
    else if (result !== "choose") toast.error(RETURN_ERRORS[result] ?? RETURN_ERRORS.error, reason ? { description: reason } : undefined)
    clearParams("social", "social_reason")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result])

  async function connect(platform: string) {
    setBusy(true)
    try {
      const { url } = await request<{ url: string }>("connect", { method: "POST", body: { companyId: company.id, platform, returnTo: pathname } })
      window.location.assign(url)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
      setBusy(false)
    }
  }

  async function disconnect() {
    if (!removing) return
    setBusy(true)
    try {
      await request("accounts", { method: "DELETE", body: { companyId: company.id, accountId: removing.id } })
      toast.success(`${platformLabel(removing.platform)} disconnected.`)
      setRemoving(null)
      await reload()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't disconnect.")
    } finally {
      setBusy(false)
    }
  }

  if (loading && !info) return <>{PLATFORMS.map((platform) => <PluginLoading key={platform} slot={platform} />)}</>
  if (error) return <PluginError slot="instagram" error={error} onRetry={() => void reload()} />

  const accounts = info?.accounts ?? []
  const platforms = [...new Set([...PLATFORMS, ...accounts.map((account) => account.platform)])]

  // One row per connected account, or a single row offering to connect.
  const rows = platforms.flatMap((platform) => {
    const connected = accounts.filter((account) => account.platform === platform)
    return (connected.length ? connected : [undefined]).map((account, index) => ({ platform, account, first: index === 0 }))
  })

  return (
    <>
      {rows.map(({ platform, account, first }) => {
        const google = platform === "google"
        const active = account?.status === "active"
        const handle = account?.username ? `@${account.username.replace(/^@/, "")}` : ""
        return (
          <PluginRow
            key={account?.id ?? platform}
            slot={platform}
            icon={google ? <GoogleBusinessLogo className="size-6" /> : <SocialIcon platform={platform} className="size-5" />}
            iconClassName="bg-muted"
            name={platformLabel(platform)}
            detail={account
              ? handle || account.name || "Account connected"
              : DESCRIPTIONS[platform] ?? "Post and track your followers"}
            status={account ? { label: active ? "On" : "Needs reconnecting", ok: active } : undefined}
            busy={busy}
            action={!info?.configured
              ? <span className="text-sm text-muted-foreground">Not available yet</span>
              : !active && <ConnectButton busy={busy} onClick={() => void connect(platform)}>{account ? "Reconnect" : "Connect"}</ConnectButton>}
            menu={account && <>
              <DropdownMenuItem asChild><Link href={sectionHref(google ? "business" : "social")}>{google ? "View listing" : "View posts"}</Link></DropdownMenuItem>
              {active && <DropdownMenuItem onSelect={() => void connect(platform)}>{google ? "Reconnect" : "Connect another account"}</DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(account)}>Disconnect</DropdownMenuItem>
            </>}
          >
            {google && first && pending && <ChooseLocation companyId={company.id} connection={pending} onDone={() => { clearParams("connection"); void reload() }} />}
          </PluginRow>
        )
      })}

      <DisconnectDialog name={platformLabel(removing?.platform ?? "")} open={Boolean(removing)} busy={busy} onOpenChange={(open) => { if (!open) setRemoving(null) }} onConfirm={() => void disconnect()}>
        {removing?.platform === "google"
          ? `${company.name}'s listing, reviews and photos stop showing here. Nothing is deleted in Google, and you can connect again anytime.`
          : `You can't post to this account from here until it's connected again. Nothing is deleted on ${platformLabel(removing?.platform ?? "")}.`}
      </DisconnectDialog>
    </>
  )
}

/** The sign-in manages more than one business, so they pick the one for this company. */
function ChooseLocation({ companyId, connection, onDone }: { companyId: string; connection: string; onDone: () => void }) {
  const request = useSocialRequest()
  const [choices, setChoices] = useState<GoogleLocationChoice[] | null>(null)
  const [error, setError] = useState("")
  const [picking, setPicking] = useState("")

  useEffect(() => {
    request<{ choices: GoogleLocationChoice[] }>(`google/pending?companyId=${encodeURIComponent(companyId)}&connection=${encodeURIComponent(connection)}`)
      .then((result) => setChoices(result.choices))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Couldn't load your businesses."))
  }, [companyId, connection, request])

  async function pick(locationId: string) {
    setPicking(locationId)
    try {
      await request("google/pending", { method: "POST", body: { companyId, connection, locationId } })
      toast.success("Google Business connected.")
      onDone()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't connect that business.")
      setPicking("")
    }
  }

  return (
    <div className="flex max-w-md flex-col gap-3">
      <p className="text-sm text-muted-foreground">{error || "Your Google account manages more than one business. Pick the one for this company."}</p>
      <div className="flex flex-col gap-2">
        {!choices && !error && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
        {choices?.map((choice) => (
          <Button key={choice.id} variant="outline" className="h-auto justify-start py-3 text-left" disabled={Boolean(picking)} onClick={() => void pick(choice.id)}>
            {picking === choice.id && <Loader2 className="animate-spin" />}
            <span className="flex min-w-0 flex-col items-start">
              <span className="truncate">{choice.name}</span>
              {choice.description && <span className="truncate text-xs text-muted-foreground">{choice.description}</span>}
            </span>
          </Button>
        ))}
        {error && <Button variant="outline" className="self-start" onClick={onDone}>Close</Button>}
      </div>
    </div>
  )
}
