"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { MoreHorizontal } from "lucide-react"
import { CardLabel } from "./credit-card-picker"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { publishableKey } from "./credit-payment"

export type Card = { id: string; brand: string; last4: string; month: number; year: number; preferred: boolean }

export function useCreditCards(companyId: string, enabled = true) {
  const { user } = useAuth()
  const [cards, setCards] = useState<Card[]>([])
  const [busy, setBusy] = useState(false)
  const [secret, setSecret] = useState("")
  const [error, setError] = useState("")
  const [remove, setRemove] = useState("")
  const request = useCallback(async (action: string, id?: string) => {
    if (!user) throw new Error("Please sign in again.")
    const res = await fetch("/api/billing/credit-cards", {
      method: "POST",
      headers: { Authorization: "Bearer " + await user.getIdToken(), "Content-Type": "application/json" },
      body: JSON.stringify({ companyId, action, id }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || "Unable to manage cards.")
    return data
  }, [user, companyId])

  const refresh = useCallback(() => {
    setSecret("")
    setError("")
    setBusy(true)
    void request("list").then(data => setCards(data.cards)).catch(err => setError(err.message)).finally(() => setBusy(false))
  }, [request])
  useEffect(() => { if (enabled && publishableKey && user) refresh() }, [enabled, refresh, user])
  async function change(action: string, id?: string) {
    setError("")
    setBusy(true)
    try {
      const data = await request(action, id)
      setRemove("")
      if (action === "add") { setSecret(data.clientSecret); setBusy(false) }
      else refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.")
      setBusy(false)
    }
  }
  return { user, cards, busy, secret, error, remove, setRemove, change, refresh, setSecret }
}

export function CreditCards({ companyId }: { companyId: string }) {
  const { user, cards, busy, secret, error, remove, setRemove, change, refresh, setSecret } = useCreditCards(companyId)
  if (!publishableKey || !user) return null
  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_18rem] space-y-1">
          <h3 className="surface-title">Payment</h3>
          <p className="surface-caption">Your default card is selected when you buy AI credits in USD. You can choose another card before paying. Subscription payments are managed separately.</p>
        </div>
        {!secret && <Button disabled={busy} onClick={() => void change("add")}>Add payment method</Button>}
      </div>
      {cards.map(card => (
        <div key={card.id} className="flex flex-wrap items-center gap-3">
          <CardLabel card={card} expiry />
          {card.preferred && <span className="surface-caption">Default</span>}
          {remove === card.id ? (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <span>Remove this card?</span>
              <Button disabled={busy} onClick={() => setRemove("")}>Cancel</Button>
              <Button variant="destructive" disabled={busy} onClick={() => void change("remove", card.id)}>Remove</Button>
            </div>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger disabled={busy} aria-label={`Manage card ending in ${card.last4}`} className="ml-auto rounded-md p-2 hover:bg-muted">
                <MoreHorizontal className="size-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!card.preferred && <DropdownMenuItem onSelect={() => void change("default", card.id)}>Set as default</DropdownMenuItem>}
                <DropdownMenuItem onSelect={() => setRemove(card.id)}>Remove card</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      ))}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {secret && <AddCard secret={secret} onSaved={refresh} cancel={() => setSecret("")} />}
    </section>
  )
}

export function AddCard({ secret, onSaved, cancel }: { secret: string; onSaved: (id?: string) => void; cancel: () => void }) {
  const savedCallback = useRef(onSaved)
  useEffect(() => { savedCallback.current = onSaved }, [onSaved])
  const mount = useRef<HTMLDivElement>(null)
  const save = useRef<() => void>(null)
  const [error, setError] = useState("")
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    let destroy: (() => void) | undefined
    async function init() {
      const { loadStripe } = await import("@stripe/stripe-js/pure")
      const stripe = await loadStripe(publishableKey!)
      if (!stripe || !active) throw new Error()
      const elements = stripe.elements({ clientSecret: secret, appearance: { theme: document.documentElement.classList.contains("dark") ? "night" : "stripe" } })
      const payment = elements.create("payment")
      destroy = () => payment.destroy()
      payment.on("ready", () => setReady(true))
      payment.on("loaderror", () => setError("Couldn't load the card form."))
      payment.mount(mount.current!)
      save.current = async () => {
        setBusy(true)
        setError("")
        try {
          const result = await stripe.confirmSetup({
            elements, redirect: "if_required",
            confirmParams: { return_url: window.location.origin + window.location.pathname, payment_method_data: { allow_redisplay: "always" } },
          })
          if (result.error) setError(result.error.message || "Check your card details.")
          else if (active) {
            const method = result.setupIntent.payment_method
            savedCallback.current(typeof method === "string" ? method : method?.id)
          }
        } catch { setError("Couldn't save this card.") }
        finally { setBusy(false) }
      }
    }
    init().catch(reason => {
      if (!active) return
      console.error("Stripe card form failed to load", reason)
      setError("Couldn't load Stripe.")
    })
    return () => { active = false; destroy?.() }
  }, [secret])
  return <div className="space-y-3">
    <div ref={mount} />
    <p className="text-sm text-muted-foreground">Save this card with Stripe for future purchases you approve.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex gap-2">
      <Button disabled={!ready || busy} onClick={() => save.current?.()}>Save card</Button>
      <Button variant="ghost" disabled={busy} onClick={cancel}>Cancel</Button>
    </div>
  </div>
}
