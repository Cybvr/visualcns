"use client"

import { CreditPayment, publishableKey } from "./credit-payment"
import { useCallback, useEffect, useState } from "react"
import { ChevronRight, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useLocalCurrency } from "@/components/use-local-currency"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { creditPacks } from "@/lib/credit-packs"
import { billingMoney } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The "Buy credits" row and its payment drawer. */
export function BuyCredits({ companyId }: { companyId: string }) {
  const { user } = useAuth()
  // The same currency as the plan prices.
  const currency = useLocalCurrency()
  const packs = creditPacks(currency)
  const price = (item: (typeof packs)[number]) => billingMoney(item.amount, currency)
  const [picked, setPicked] = useState("credits-250")
  const [paying, setPaying] = useState(false)
  const pack = packs.find((item) => item.id === picked) ?? packs[1]

  const [open, setOpen] = useState(false)
  const [session, setSession] = useState<{ clientSecret: string; orderId: string; email: string; total: string; label: string }>()
  const [status, setStatus] = useState<"form" | "confirming" | "pending" | "paid">("form")
  const complete = useCallback(() => setStatus("confirming"), [])
  const embedded = currency === "USD" && !!publishableKey

  useEffect(() => {
    if (!user || !session || status !== "confirming") return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function check(attempt: number) {
      try {
        const response = await fetch("/api/billing/credits", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user!.getIdToken() },
          body: JSON.stringify({ companyId, orderId: session!.orderId }),
        })
        if (response.ok && (await response.json()).paid && !stopped) {
          setStatus("paid")
          window.dispatchEvent(new Event("payment-received"))
          return
        }
      } catch { /* A webhook or network retry can take a few seconds. */ }
      if (stopped) return
      if (attempt >= 8) setStatus("pending")
      else timer = setTimeout(() => void check(attempt + 1), 2000)
    }
    void check(0)
    return () => { stopped = true; clearTimeout(timer) }
  }, [user, companyId, session, status])

  async function pay() {
    if (!user) return
    setPaying(true)
    try {
      const response = await fetch("/api/billing/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ companyId, packId: pack.id, currency, embedded, returnTo: window.location.pathname }),
      })
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string; clientSecret?: string; orderId?: string; email?: string }
      if (response.ok && body.clientSecret && body.orderId && body.email) {
        setSession({ clientSecret: body.clientSecret, orderId: body.orderId, email: body.email, total: "$" + pack.amount.toFixed(2), label: pack.credits.toLocaleString("en") + " AI credits" })
        setPaying(false)
        return
      }
      if (!response.ok || !body.url) throw new Error(body.error || "Something went wrong. Please try again.")
      window.location.assign(body.url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setPaying(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={value => {
      if (paying) return
      setOpen(value)
      if (!value) { setSession(undefined); setStatus("form") }
    }}>
      <SheetTrigger className="flex h-14 w-full items-center justify-between px-4 text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        Buy credits
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="bottom" aria-describedby={undefined} className="mx-auto max-h-[92dvh] max-w-md overflow-y-auto overscroll-contain rounded-t-3xl px-4 pb-6">
        <SheetHeader className="px-0">
          <SheetTitle>Buy credits</SheetTitle>
        </SheetHeader>
        {session ? status === "form" ? (
          <CreditPayment {...session} back={() => setSession(undefined)} complete={complete} busy={setPaying} />
        ) : (
          <div role="status" className="space-y-3 rounded-2xl bg-muted p-5 text-center">
            {status === "paid" ? <p>{session.label} added to your balance.</p> : status === "confirming" ? (
              <p>Checking your payment…</p>
            ) : (
              <>
                <p>Payment not yet confirmed. Check your balance before paying again.</p>
                <button type="button" className="underline" onClick={complete}>Check again</button>
              </>
            )}
          </div>
        ) : <>
        <div className="grid grid-cols-2 gap-2">
          {packs.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={paying}
              aria-pressed={item.id === pack.id}
              onClick={() => setPicked(item.id)}
              className={cn("rounded-2xl border border-border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring", item.id === pack.id && "border-primary ring-1 ring-primary")}
            >
              <span className="block text-foreground">{item.credits.toLocaleString("en")} credits</span>
              <span className="block text-muted-foreground">{price(item)}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void pay()} disabled={paying} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-background disabled:opacity-60">
          {paying && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {embedded ? "Continue · " : "Pay "}{price(pack)}
        </button>
        </>}
      </SheetContent>
    </Sheet>
  )
}
