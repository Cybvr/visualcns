"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CreditCard, Plus } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { publishableKey } from "./credit-payment"

type Card = { id: string; brand: string; last4: string; month: number; year: number; preferred: boolean }

export function CreditCards({ companyId }: { companyId: string }) {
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
  useEffect(() => { if (publishableKey && user) refresh() }, [refresh, user])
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
  if (!publishableKey || !user) return null
  return (
    <section className="mt-4 space-y-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h3 className="font-semibold">Your saved cards</h3>
        <p className="text-sm text-muted-foreground">For your USD credit purchases at this company. Subscription billing is managed separately.</p>
      </div>
      {cards.map(card => (
        <div key={card.id} className="space-y-3 border-t pt-4">
          <div className="flex items-center gap-3">
            <CreditCard className="size-5" />
            <div>
              <p className="font-medium capitalize">{card.brand} •••• {card.last4}</p>
              <p className="text-sm text-muted-foreground">Expires {String(card.month).padStart(2, "0")}/{card.year}</p>
            </div>
            {card.preferred && <span className="ml-auto text-xs">Default</span>}
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            {remove === card.id ? <>
              <span>Remove this card?</span>
              <button disabled={busy} onClick={() => setRemove("")}>Cancel</button>
              <button disabled={busy} className="text-destructive" onClick={() => void change("remove", card.id)}>Confirm removal</button>
            </> : <>
              {!card.preferred && <button disabled={busy} onClick={() => void change("default", card.id)}>Set as default</button>}
              <button disabled={busy} className="text-destructive" onClick={() => setRemove(card.id)}>Remove</button>
            </>}
          </div>
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {secret ? <AddCard secret={secret} onSaved={refresh} cancel={() => setSecret("")} /> :
        <Button variant="outline" disabled={busy} onClick={() => void change("add")}><Plus className="size-4" />Add card</Button>}
    </section>
  )
}

function AddCard({ secret, onSaved, cancel }: { secret: string; onSaved: () => void; cancel: () => void }) {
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
          else if (active) onSaved()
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
  }, [secret, onSaved])
  return <div className="space-y-3">
    <div ref={mount} />
    <p className="text-sm text-muted-foreground">Save this card with Stripe for future purchases you approve.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button disabled={!ready || busy} onClick={() => save.current?.()}>Save card</Button>
    <Button variant="ghost" disabled={busy} onClick={cancel}>Cancel</Button>
  </div>
}
