"use client"

import { useState } from "react"
import { ChevronRight, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useLocalCurrency } from "@/components/use-local-currency"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { CREDIT_PACKS } from "@/lib/credit-packs"
import { billingMoney } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The "Buy credits" row and its payment drawer. */
export function BuyCredits({ companyId }: { companyId: string }) {
  const { user } = useAuth()
  // The same currency as the plan prices.
  const currency = useLocalCurrency()
  const price = (item: (typeof CREDIT_PACKS)[number]) => billingMoney(currency === "USD" ? item.usd : item.naira, currency)
  const [picked, setPicked] = useState(CREDIT_PACKS[1].id)
  const [paying, setPaying] = useState(false)
  const pack = CREDIT_PACKS.find((item) => item.id === picked) ?? CREDIT_PACKS[1]

  async function pay() {
    if (!user) return
    setPaying(true)
    try {
      const response = await fetch("/api/billing/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ companyId, packId: pack.id, currency, returnTo: window.location.pathname }),
      })
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!response.ok || !body.url) throw new Error(body.error || "Something went wrong. Please try again.")
      window.location.assign(body.url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setPaying(false)
    }
  }

  return (
    <Sheet>
      <SheetTrigger className="flex h-14 w-full items-center justify-between px-4 text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        Buy credits
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="bottom" aria-describedby={undefined} className="mx-auto max-w-md rounded-t-3xl px-4 pb-6">
        <SheetHeader className="px-0">
          <SheetTitle>Buy credits</SheetTitle>
        </SheetHeader>
        <div className="grid grid-cols-2 gap-2">
          {CREDIT_PACKS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === picked}
              onClick={() => setPicked(item.id)}
              className={cn("rounded-2xl border border-border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring", item.id === picked && "border-primary ring-1 ring-primary")}
            >
              <span className="block text-foreground">{item.credits.toLocaleString("en")} credits</span>
              <span className="block text-muted-foreground">{price(item)}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void pay()} disabled={paying} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-background disabled:opacity-60">
          {paying && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Pay {price(pack)}
        </button>
      </SheetContent>
    </Sheet>
  )
}
