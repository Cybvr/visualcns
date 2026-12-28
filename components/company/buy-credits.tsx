"use client"

import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { ChevronRight, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { publishableKey } from "@/components/company/credit-payment"
import { useLocalCurrency } from "@/components/use-local-currency"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { SheetContent } from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-mobile"
import { creditPacks } from "@/lib/credit-packs"
import { billingMoney } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The "Buy credits" row and its packs: a dialog, or a bottom drawer on phones. Dollars are paid on the checkout page, Naira on Paystack. */
export function BuyCredits({ companyId }: { companyId: string }) {
  const { user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const phone = useIsMobile()
  // The same currency as the plan prices.
  const currency = useLocalCurrency()
  const packs = creditPacks(currency)
  const price = (item: (typeof packs)[number]) => billingMoney(item.amount, currency)
  const [picked, setPicked] = useState("credits-250")
  const [paying, setPaying] = useState(false)
  const pack = packs.find((item) => item.id === picked) ?? packs[1]

  const [open, setOpen] = useState(false)
  const embedded = currency === "USD" && !!publishableKey

  async function pay() {
    if (!user) return
    setPaying(true)
    try {
      const response = await fetch("/api/billing/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ companyId, packId: pack.id, currency, embedded, returnTo: pathname }),
      })
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string; orderId?: string }
      if (response.ok && body.orderId) {
        router.push(`${pathname}/checkout?order=${body.orderId}`)
        return
      }
      if (!response.ok || !body.url) throw new Error(body.error || "Something went wrong. Please try again.")
      window.location.assign(body.url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Something went wrong. Please try again.")
      setPaying(false)
    }
  }

  const picker = (
    <>
      <DialogHeader className={cn(phone && "pt-4")}>
        <DialogTitle>Buy credits</DialogTitle>
      </DialogHeader>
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
    </>
  )

  return (
    <Dialog open={open} onOpenChange={value => { if (!paying) setOpen(value) }}>
      <DialogTrigger className="flex h-14 w-full items-center justify-between px-4 text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        Buy credits
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </DialogTrigger>
      {phone ? (
        <SheetContent side="bottom" aria-describedby={undefined} className="mx-auto max-h-[92dvh] max-w-md overflow-y-auto overscroll-contain rounded-t-3xl px-4 pb-6">{picker}</SheetContent>
      ) : (
        <DialogContent aria-describedby={undefined} className="max-w-md">{picker}</DialogContent>
      )}
    </Dialog>
  )
}
