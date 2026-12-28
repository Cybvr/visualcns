"use client"

import { CardLabel } from "./credit-card-picker"
import type { Card } from "./credit-cards"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ChevronLeft, Loader2, LockKeyhole } from "lucide-react"
import type { StripeExpressCheckoutElementConfirmEvent } from "@stripe/stripe-js"

export const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim()

type Props = {
  orderId: string
  clientSecret: string
  total: string
  label: string
  backHref: string
  complete: () => void
}

export function CreditPayment({ orderId, clientSecret, total, label, backHref, complete }: Props) {
  const [saved, setSaved] = useState<Card>()
  const [chooseAnother, setChooseAnother] = useState(false)
  const wallet = useRef<HTMLDivElement>(null)
  const payment = useRef<HTMLDivElement>(null)
  const address = useRef<HTMLDivElement>(null)
  const submit = useRef<(() => void) | null>(null)
  const [ready, setReady] = useState(false)
  const [addressReady, setAddressReady] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState("")
  const [wallets, setWallets] = useState(false)

  useEffect(() => {
    let active = true
    let locked = false
    const mounted: { destroy(): void }[] = []
    async function start() {
      const { loadStripe } = await import("@stripe/stripe-js/pure")
      const stripe = await loadStripe(publishableKey!)
      if (!active) return
      if (!stripe) throw new Error("Stripe.js did not load")
      const dark = document.documentElement.classList.contains("dark")
      const checkout = stripe.initCheckoutElementsSdk({
        clientSecret,
        elementsOptions: {
          appearance: {
            disableAnimations: true,
            theme: dark ? "night" : "stripe",
            variables: { borderRadius: "12px", colorPrimary: dark ? "#90adff" : "#2448ee", fontFamily: "system-ui, sans-serif" },
          },
        },
      })
      const result = await checkout.loadActions()
      if (!active) return
      if (result.type === "error") throw new Error(result.error.message)
      const { actions } = result
      let requested: string | null = null
      try { requested = sessionStorage.getItem("credit-card:" + orderId) } catch { /* Storage disabled */ }
      // Only accept a card returned by Stripe for this customer and checkout.
      const method = chooseAnother ? undefined : actions.getSession().savedPaymentMethods?.find(item => item.id === requested)
      if (method) {
        const { brand, last4, expMonth, expYear } = method.card
        setSaved({ id: method.id, brand, last4, month: expMonth, year: expYear, preferred: false })
      }
      async function confirm(expressCheckoutConfirmEvent?: StripeExpressCheckoutElementConfirmEvent) {
        if (locked || !active) return
        locked = true
        setWorking(true)
        setError("")
        try {
          const response = await actions.confirm({ redirect: "if_required", paymentMethod: method?.id, expressCheckoutConfirmEvent })
          if (!active) return
          if (response.type === "success") {
            complete()
            return
          }
          setError(response.error.message || "Check your payment details and try again.")
          locked = false
        } catch {
          // A lost response may still mean payment succeeded. Avoid submitting again.
          if (active) complete()
        } finally {
          if (active) setWorking(false)
        }
      }
      const billing = checkout.createBillingAddressElement()
      mounted.push(billing)
      billing.on("ready", () => { if (active) setAddressReady(true) })
      billing.on("loaderror", () => {
        if (!active) return
        setAddressReady(false)
        setError("Billing address could not load. Refresh the page to try again.")
      })
      billing.mount(address.current!)
      if (method) {
        submit.current = () => void confirm()
        setReady(true)
        return
      }
      const express = checkout.createExpressCheckoutElement()
      const card = checkout.createPaymentElement({ layout: "tabs" })
      mounted.push(express, card)
      express.on("ready", event => setWallets(!!event.availablePaymentMethods))
      express.on("confirm", event => void confirm(event))
      card.on("ready", () => setReady(true))
      card.on("loaderror", event => {
        console.error("Stripe payment form failed to load", event.error)
        setError("Payment form unavailable. Refresh the page to try again.")
      })
      express.mount(wallet.current!)
      card.mount(payment.current!)
      submit.current = () => void confirm()
    }
    start().catch(reason => {
      if (!active) return
      console.error("Stripe checkout failed to load", reason)
      setError("Couldn't load Stripe. Refresh the page to try again.")
    })
    return () => {
      active = false
      submit.current = null
      for (const element of mounted) element.destroy()
    }
  }, [clientSecret, complete, orderId, chooseAnother])

  return (
    <form className="min-w-0 w-full space-y-4" onSubmit={event => { event.preventDefault(); submit.current?.() }}>
      {/* Phones have the page header's back arrow. */}
      {!working && (
        <Link href={backHref} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground max-md:hidden">
          <ChevronLeft className="size-4" /> Change pack
        </Link>
      )}
      <div className="flex items-center justify-between rounded-2xl bg-muted px-4 py-3">
        <div><p className="font-medium">{label}</p><p className="text-sm text-muted-foreground">One-time purchase</p></div>
        <strong className="text-xl">{total}</strong>
      </div>
      <h3 className="font-semibold">Pay with</h3>
      {saved && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3">
          <CardLabel card={saved} expiry />
          <button type="button" disabled={working} className="underline" onClick={() => {
            setSaved(undefined)
            setReady(false)
            setAddressReady(false)
            setError("")
            setChooseAnother(true)
          }}>Change</button>
        </div>
      )}
      <div ref={wallet} hidden={!!saved} />
      {wallets && <div className="flex items-center gap-3 text-xs text-muted-foreground"><hr className="flex-1" />OR<hr className="flex-1" /></div>}
      {!ready && !error && <p role="status" className="text-sm text-muted-foreground">Loading secure payment options…</p>}
      <div ref={payment} hidden={!!saved} />
      <h3 className="font-semibold">Billing address</h3>
      <div ref={address} className="flow-root w-full min-w-0 shrink-0 overflow-visible" aria-busy={!addressReady} />
      <p className="surface-caption">
        By confirming payment, you authorize VisualCNS to charge your selected payment method {total} once.
        Your company’s AI credits never expire and are used only after your plan’s included credits run out.{" "}
        <Link href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
          Terms of Service
        </Link>
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={!ready || !addressReady || working} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground font-medium text-background disabled:opacity-60">
        {working ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />}
        {working ? "Processing…" : "Pay " + total + " now"}
      </button>
    </form>
  )
}
